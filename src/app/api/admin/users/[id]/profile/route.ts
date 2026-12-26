/* eslint-disable @typescript-eslint/no-explicit-any */
// src/app/api/admin/users/[id]/profile/route.ts
import { route, ok, paramId, HttpError } from "@/lib/route";
import {
  User, Student, Device, TeacherAssignment, Timetable, Bus, Homework,
  HomeworkSubmission, Note, Exam, Attendance,
} from "@/models";
import { ActivityLog } from "@/models/ops";
import { isSuperAdminUser } from "@/lib/roles";

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const day = (d?: Date) => (d ? new Date(d).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo" }) : "—");
const cls = (c: any) => (c ? `${c.grade} · ${c.name}` : "—");
const item = (main: string, sub = "") => ({ main, sub });

type Slot = { period: number; main: string; sub: string; time: string };
type Section =
  | { title: string; kind: "list"; items: { main: string; sub: string }[] }
  | { title: string; kind: "week"; days: { day: string; slots: Slot[] }[] };

const list = (title: string, items: { main: string; sub: string }[]): Section => ({ title, kind: "list", items });

/** جدول أسبوعي: الأيام اللي فيها حصص بس، كل يوم بعدد حصصه */
function week(title: string, rows: any[], extra: (t: any) => string): Section {
  const byDay: Record<number, Slot[]> = {};
  for (const t of rows) {
    (byDay[t.day] ||= []).push({
      period: t.period,
      main: t.subject?.name ?? "—",
      sub: extra(t),
      time: [t.startTime, t.endTime].filter(Boolean).join(" - "),
    });
  }
  const days = Object.keys(byDay)
    .map(Number)
    .sort((a, b) => a - b)
    .map((d) => ({ day: DAYS[d], slots: byDay[d].sort((a, b) => a.period - b.period) }));
  return { title, kind: "week", days };
}

export const GET = route(["admin"], async (_req, { user, params }) => {
  const id = paramId(params);
  const u: any = await User.findById(id).lean();
  if (!u) throw new HttpError(404, "المستخدم مش موجود");
  if (isSuperAdminUser(u) && !user.isSuperAdmin) {
    throw new HttpError(404, "المستخدم مش موجود");
  }

  const device: any = await Device.findOne({ user: id, status: "active" }).lean();
  const facts: [string, string][] = [
    ["آخر دخول", day(u.lastLoginAt)],
    ["تاريخ الإنشاء", day(u.createdAt)],
  ];
  if (device) facts.push(["الجهاز", device.deviceModel ?? "مرتبط"]);
  const stats: { label: string; value: string }[] = [];
  const sections: Section[] = [];

  if (u.role === "student") {
    const s: any = await Student.findOne({ user: id })
      .populate("schoolClass")
      .populate({ path: "bus", populate: { path: "supervisor", select: "name" } })
      .lean();
    if (s) {
      const classId = s.schoolClass?._id;
      const [asg, table, present, absent, subs, notes] = await Promise.all([
        TeacherAssignment.find({ schoolClass: classId }).populate("teacher subject", "name").lean(),
        Timetable.find({ schoolClass: classId }).populate("teacher subject", "name").sort({ day: 1, period: 1 }).lean(),
        Attendance.countDocuments({ student: s._id, status: "present" }),
        Attendance.countDocuments({ student: s._id, status: "absent" }),
        HomeworkSubmission.countDocuments({ student: s._id }),
        Note.countDocuments({ student: s._id }),
      ]);
      facts.unshift(
        ["كود الطالب", s.studentCode], ["الفصل", cls(s.schoolClass)],
        ["ولي الأمر", s.guardianName || "—"], ["موبايل ولي الأمر", s.guardianPhone || "—"],
        ["تاريخ الميلاد", day(s.dateOfBirth)], ["الباص", s.bus ? `${s.bus.name} ${s.bus.plate ?? ""}` : "مش مشترك"],
        ["مشرف الباص", s.bus?.supervisor?.name ?? "—"],
      );
      stats.push(
        { label: "حضور", value: String(present) }, { label: "غياب", value: String(absent) },
        { label: "واجبات اتسلمت", value: String(subs) }, { label: "ملاحظات", value: String(notes) },
      );
      sections.push(
        list("المواد والمدرسين", asg.map((a: any) => item(a.subject?.name ?? "—", a.teacher?.name ?? "—"))),
        week("الجدول", table, (t) => t.teacher?.name ?? ""),
      );
    }
  } else if (u.role === "teacher") {
    const [asg, table, homework, notes] = await Promise.all([
      TeacherAssignment.find({ teacher: id }).populate("schoolClass subject").lean(),
      Timetable.find({ teacher: id }).populate("schoolClass subject").sort({ day: 1, period: 1 }).lean(),
      Homework.countDocuments({ teacher: id }),
      Note.countDocuments({ teacher: id }),
    ]);
    // الفصل الواحد بمواده كلها في كارت واحد
    const byClass = new Map<string, { name: string; subjects: string[] }>();
    for (const a of asg as any[]) {
      const k = String(a.schoolClass?._id);
      const g = byClass.get(k) ?? { name: cls(a.schoolClass), subjects: [] };
      g.subjects.push(a.subject?.name ?? "—");
      byClass.set(k, g);
    }
    stats.push(
      { label: "فصول", value: String(byClass.size) },
      { label: "مواد", value: String(new Set((asg as any[]).map((a) => String(a.subject?._id))).size) },
      { label: "واجبات", value: String(homework) },
      { label: "ملاحظات", value: String(notes) },
    );
    sections.push(
      list("الفصول والمواد", [...byClass.values()].map((g) => item(g.name, g.subjects.join("، ")))),
      week("جدول الحصص", table, (t) => cls(t.schoolClass)),
    );
  } else if (u.role === "bus_supervisor") {
    const buses: any[] = await Bus.find({ supervisor: id }).lean();
    const riders: any[] = await Student.find({ bus: { $in: buses.map((b) => b._id) } }).populate("schoolClass").lean();
    stats.push({ label: "باصات", value: String(buses.length) }, { label: "طلاب", value: String(riders.length) });
    sections.push(
      list("الباصات", buses.map((b) => item(b.name, b.plate ?? ""))),
      list(`الطلاب (${riders.length})`, riders.map((s) => item(s.fullName, `${cls(s.schoolClass)} · ${s.guardianPhone ?? ""}`))),
    );
  } else if (u.role === "controller") {
    const exams: any[] = await Exam.find({ createdBy: id }).populate("schoolClass subject").sort({ date: -1 }).limit(30).lean();
    stats.push({ label: "امتحانات", value: String(exams.length) });
    sections.push(list("امتحانات أضافها", exams.map((e) => item(`${e.title} · ${e.subject?.name ?? ""}`, `${cls(e.schoolClass)} · ${day(e.date)}`))));
  } else if (user.isSuperAdmin) {
    const logs: any[] = await ActivityLog.find({ actor: id }).sort({ createdAt: -1 }).limit(15).lean();
    sections.push(list("آخر العمليات", logs.map((l) => item(l.action, day(l.createdAt)))));
  }

  return ok({ name: u.name, role: u.role, username: u.username, status: u.status, facts, stats, sections });
});