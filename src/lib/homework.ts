/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/route";
import { Homework, HomeworkSubmission, Student } from "@/models";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";

// يضيف لكل واجب: عدد الطلاب، عدد اللي سلّموا، وعدد اللي اتصحح لهم
export async function withCounts(items: any[]) {
  if (!items.length) return items;
  const ids = items.map((h) => h._id);
  const classIds = Array.from(new Set(items.map((h) => String(h.schoolClass?._id ?? h.schoolClass))));

  const [subs, studs] = await Promise.all([
    HomeworkSubmission.aggregate([
      { $match: { homework: { $in: ids } } },
      { $group: { _id: "$homework", submitted: { $sum: 1 }, graded: { $sum: { $cond: [{ $eq: ["$status", "graded"] }, 1, 0] } } } },
    ]),
    Student.aggregate([
      { $match: { status: "active", schoolClass: { $in: items.map((h) => h.schoolClass?._id ?? h.schoolClass) } } },
      { $group: { _id: "$schoolClass", n: { $sum: 1 } } },
    ]),
  ]);
  const subMap = new Map<string, any>(subs.map((s: any) => [String(s._id), s]));
  const stuMap = new Map<string, number>(studs.map((s: any) => [String(s._id), s.n]));
  void classIds;

  return items.map((h) => ({
    ...h,
    submittedCount: subMap.get(String(h._id))?.submitted ?? 0,
    gradedCount: subMap.get(String(h._id))?.graded ?? 0,
    studentsCount: stuMap.get(String(h.schoolClass?._id ?? h.schoolClass)) ?? 0,
  }));
}

// كشف التسليمات: كل طلاب الفصل، مين سلّم ومين لأ
export async function submissionRows(homeworkId: string, teacherId?: string) {
  const filter: Record<string, unknown> = { _id: homeworkId };
  if (teacherId) filter.teacher = teacherId;
  const hw: any = await Homework.findOne(filter).populate("subject schoolClass", "name").populate("teacher", "name").lean();
  if (!hw) throw new HttpError(404, "الواجب مش موجود");

  const classId = hw.schoolClass?._id ?? hw.schoolClass;
  const students = await Student.find({ schoolClass: classId, status: "active" })
    .select("fullName studentCode")
    .sort({ fullName: 1 })
    .lean();
  const subs = await HomeworkSubmission.find({ homework: hw._id }).lean();
  const byStudent = new Map<string, any>(subs.map((s: any) => [String(s.student), s]));

  const rows = students.map((st: any) => {
    const sub = byStudent.get(String(st._id)) ?? null;
    return { student: st, submitted: !!sub, submission: sub };
  });
  return { homework: hw, rows };
}

export async function gradeSubmission(opts: {
  homeworkId: string;
  teacherId?: string; // لو موجود بنتأكد إن الواجب بتاع المدرس ده (الأدمن مش بيبعته)
  actorId: string;
  student: string;
  score?: number | null;
  teacherNote?: string;
  req: NextRequest;
}) {
  const filter: Record<string, unknown> = { _id: opts.homeworkId };
  if (opts.teacherId) filter.teacher = opts.teacherId;
  const hw = await Homework.findOne(filter);
  if (!hw) throw new HttpError(404, "الواجب مش موجود");

  if (opts.score != null) {
    if (hw.maxScore == null) throw new HttpError(400, "حدد الدرجة النهائية للواجب الأول");
    if (opts.score > hw.maxScore) throw new HttpError(400, `الدرجة لازم متزيدش عن ${hw.maxScore}`);
  }

  const sub = await HomeworkSubmission.findOne({ homework: hw._id, student: opts.student });
  if (!sub) throw new HttpError(409, "الطالب لسه ماسلمش الواجب ده", "NOT_SUBMITTED");

  const before = { score: sub.score, teacherNote: sub.teacherNote };
  if (opts.score !== undefined) sub.score = opts.score;
  if (opts.teacherNote !== undefined) sub.teacherNote = opts.teacherNote;
  sub.status = sub.score != null ? "graded" : "submitted";
  sub.gradedBy = opts.actorId as any;
  sub.gradedAt = new Date();
  await sub.save();

  const st = await Student.findById(opts.student).select("user").lean();
  if (st?.user) {
    await notifyUsers([st.user], {
      type: "homework",
      title: "تم تصحيح الواجب",
      body: hw.title,
      link: "/parent/homework",
    });
  }
  await audit(
    opts.actorId,
    "homework_graded",
    "HomeworkSubmission",
    sub._id,
    { before, after: { score: sub.score, teacherNote: sub.teacherNote }, meta: { homework: String(hw._id), student: opts.student } },
    opts.req
  );
  return sub.toObject();
}