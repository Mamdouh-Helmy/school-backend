// GET /api/teacher/timetable
// بيرجّع جدول كل الفصول اللي المدرس بيدرّس فيها، وكل حصة معاها mine = (الحصة دي بتاعته؟)
import { route, ok } from "@/lib/route";
import { Timetable, TeacherAssignment } from "@/models";

export const GET = route(["teacher"], async (_req, { user }) => {
  const assignments = await TeacherAssignment.find({ teacher: user.id }).select("schoolClass subject").lean();
  const classIds = [...new Set(assignments.map((a: any) => String(a.schoolClass)))];
  if (classIds.length === 0) return ok({ items: [] });

  // fallback: لو الحصة مفيهاش مدرس متسجل، نعتمد على التوزيع (فصل + مادة)
  const mineKeys = new Set(assignments.map((a: any) => `${a.schoolClass}-${a.subject}`));

  const rows = await Timetable.find({ schoolClass: { $in: classIds } })
    .populate("schoolClass", "name grade year")
    .populate("subject", "name")
    .populate("teacher", "name")
    .sort({ day: 1, period: 1 })
    .lean();

  const items = rows.map((r: any) => {
    const tid = r.teacher?._id ? String(r.teacher._id) : r.teacher ? String(r.teacher) : "";
    const mine = tid ? tid === user.id : mineKeys.has(`${r.schoolClass?._id}-${r.subject?._id}`);
    return { ...r, mine };
  });

  return ok({ items });
});