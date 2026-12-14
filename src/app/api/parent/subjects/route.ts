import { route, ok } from "@/lib/route";
import { TeacherAssignment, Timetable, Bus } from "@/models";
import { studentForUser } from "@/lib/access";

export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  const [assignments, slots, bus] = await Promise.all([
    TeacherAssignment.find({ schoolClass: s.schoolClass })
      .populate("subject", "name code")
      .populate("teacher", "name")
      .lean(),
    Timetable.find({ schoolClass: s.schoolClass })
      .populate("subject", "name code")
      .populate("teacher", "name")
      .lean(),
    s.bus
      ? Bus.findById(s.bus).select("name plate active supervisor").populate("supervisor", "name").lean()
      : null,
  ]);

  // ندمج: التعيينات الرسمية الأول، وبعدين أي (مادة + مدرس) من الجدول لسه ناقصة
  const seen = new Set(
    assignments.map((a: any) => `${a.subject?._id}-${a.teacher?._id}`)
  );
  const fromTimetable: any[] = [];
  for (const r of slots as any[]) {
    if (!r.subject) continue;
    const key = `${r.subject._id}-${r.teacher?._id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    fromTimetable.push({ _id: `tt-${key}`, subject: r.subject, teacher: r.teacher });
  }

  return ok({ items: [...assignments, ...fromTimetable], bus });
});