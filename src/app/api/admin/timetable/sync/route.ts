/* eslint-disable @typescript-eslint/no-explicit-any */
// src/app/api/admin/timetable/sync/route.ts — إصلاح البيانات القديمة (آمن تشغّله أكتر من مرة)
import { route, ok } from "@/lib/route";
import { TeacherAssignment, Timetable } from "@/models";
import { audit } from "@/lib/audit";
import { DAYS, applyTeacher, padTime } from "@/lib/schedule";

const keyOf = (x: any) => `${x.schoolClass}:${x.subject}`;

export const POST = route(["admin"], async (req, { user }) => {
  const [entries, assignments] = await Promise.all([
    Timetable.find().lean(),
    TeacherAssignment.find().sort({ createdAt: -1 }).lean(),
  ]);

  // 1) التوزيع الموجود هو الأساس (الأحدث لو فيه تكرار)
  const assigned = new Map<string, any>();
  const repeated = new Set<string>();
  for (const a of assignments as any[]) {
    if (assigned.has(keyOf(a))) repeated.add(keyOf(a));
    else assigned.set(keyOf(a), a);
  }

  // 2) مادة في الجدول من غير توزيع: المدرس الأكثر تكرارًا في حصصها
  const votes = new Map<string, { entry: any; count: Map<string, number> }>();
  for (const e of entries as any[]) {
    if (!e.teacher || assigned.has(keyOf(e))) continue;
    const vote = votes.get(keyOf(e)) ?? { entry: e, count: new Map<string, number>() };
    vote.count.set(String(e.teacher), (vote.count.get(String(e.teacher)) ?? 0) + 1);
    votes.set(keyOf(e), vote);
  }
  for (const [key, { entry, count }] of votes) {
    const [teacher] = [...count].sort((a, b) => b[1] - a[1])[0];
    const created = await TeacherAssignment.create({ teacher, schoolClass: entry.schoolClass, subject: entry.subject });
    assigned.set(key, created);
  }

  // 3) طبّق التوزيع على الجدول
  for (const a of assigned.values()) await applyTeacher(a.schoolClass, a.subject, a.teacher);

  // 4) توحيد صيغة الوقت
  for (const e of entries as any[]) {
    const startTime = padTime(e.startTime);
    const endTime = padTime(e.endTime);
    if (startTime !== e.startTime || endTime !== e.endTime) {
      await Timetable.updateOne({ _id: e._id }, { $set: { startTime, endTime } });
    }
  }

  // 5) تقرير بالتعارضات اللي محتاجة قرار من الأدمن
  const fresh: any[] = await Timetable.find().populate("schoolClass teacher", "name grade year").lean();
  const slots = new Map<string, any[]>();
  for (const e of fresh) {
    if (!e.teacher || !e.schoolClass) continue;
    const key = `${e.schoolClass.year}:${e.teacher._id}:${e.day}:${e.period}`;
    slots.set(key, [...(slots.get(key) ?? []), e]);
  }
  const clashes = [...slots.values()]
    .filter((list) => list.length > 1)
    .map((list) => {
      const { teacher, day, period } = list[0];
      const where = list.map((e) => `${e.schoolClass.grade} ${e.schoolClass.name}`).join(" و ");
      return `${teacher.name}: ${DAYS[day]} حصة ${period} في ${where}`;
    });

  const result = { created: votes.size, duplicates: repeated.size, clashes };
  await audit(user.id, "timetable_synced", "Timetable", undefined, { meta: result }, req);
  return ok(result);
});
