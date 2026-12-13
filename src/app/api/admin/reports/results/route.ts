// src/app/api/admin/reports/results/route.ts  (جديد)
import { z } from "zod";
import { route, query, ok, oid } from "@/lib/route";
import { Exam, Result, Student, SchoolClass } from "@/models";
import { summarize } from "@/lib/grades";

const schema = z.object({
  schoolClass: oid.optional(),
  term: z.string().max(100).optional(),
  approvedOnly: z.enum(["1", "0"]).default("1"),
});

export const GET = route(["admin"], async (req) => {
  const { schoolClass, term, approvedOnly } = query(req, schema);

  const examFilter: Record<string, unknown> = {};
  if (schoolClass) examFilter.schoolClass = schoolClass;
  if (term) examFilter.term = term;
  if (approvedOnly === "1") examFilter.status = "approved";

  const [exams, classes, terms] = await Promise.all([
    Exam.find(examFilter).populate("subject", "name").populate("schoolClass", "name grade").lean(),
    SchoolClass.find().sort({ grade: 1, name: 1 }).lean(),
    Exam.distinct("term"),
  ]);

  const examIds = exams.map((e: { _id: unknown }) => e._id);
  const examById = new Map(exams.map((e: { _id: unknown }) => [String(e._id), e]));

  const resultFilter: Record<string, unknown> = { exam: { $in: examIds } };
  if (approvedOnly === "1") resultFilter.status = "approved";
  const results = await Result.find(resultFilter).lean();

  const studentFilter: Record<string, unknown> = { status: "active" };
  if (schoolClass) studentFilter.schoolClass = schoolClass;
  const students = await Student.find(studentFilter)
    .select("fullName studentCode schoolClass")
    .populate("schoolClass", "name grade")
    .sort({ fullName: 1 })
    .lean();

  type R = { exam: unknown; student: unknown; score: number };
  const byStudent = new Map<string, R[]>();
  for (const r of results as R[]) {
    const k = String(r.student);
    if (!byStudent.has(k)) byStudent.set(k, []);
    byStudent.get(k)!.push(r);
  }

  type ExamLite = { _id: unknown; title: string; term: string; maxScore: number; subject?: { name: string }; schoolClass?: { _id: unknown } };
  const rows = (students as { _id: unknown; fullName: string; studentCode: string; schoolClass?: { _id: unknown; name: string; grade: string } }[]).map((s) => {
    const mine = byStudent.get(String(s._id)) ?? [];
    const scored = mine
      .map((r) => {
        const e = examById.get(String(r.exam)) as ExamLite | undefined;
        return e ? { score: r.score, maxScore: e.maxScore, subject: e.subject?.name ?? "—", title: e.title, term: e.term } : null;
      })
      .filter(Boolean) as { score: number; maxScore: number; subject: string; title: string; term: string }[];
    return {
      student: { _id: String(s._id), fullName: s.fullName, studentCode: s.studentCode },
      schoolClass: s.schoolClass ? { _id: String(s.schoolClass._id), name: s.schoolClass.name, grade: s.schoolClass.grade } : null,
      exams: scored.length,
      subjects: scored,
      ...summarize(scored.map((x) => ({ score: x.score, maxScore: x.maxScore }))),
    };
  });

  // ترتيب داخل كل فصل
  const ranked = [...rows]
    .filter((r) => r.exams > 0)
    .sort((a, b) => b.percentage - a.percentage)
    .map((r, i) => [r.student._id, i + 1] as const);
  const rankMap = new Map(ranked);

  // ملخص كل فصل
  const classSummary = (classes as { _id: unknown; name: string; grade: string }[]).map((c) => {
    const cr = rows.filter((r) => r.schoolClass && String(r.schoolClass._id) === String(c._id));
    const withExams = cr.filter((r) => r.exams > 0);
    const avg = withExams.length ? withExams.reduce((a, r) => a + r.percentage, 0) / withExams.length : 0;
    return {
      _id: String(c._id),
      name: c.name,
      grade: c.grade,
      students: cr.length,
      withResults: withExams.length,
      average: Math.round(avg * 10) / 10,
      highest: withExams.length ? Math.max(...withExams.map((r) => r.percentage)) : null,
      lowest: withExams.length ? Math.min(...withExams.map((r) => r.percentage)) : null,
      passRate: withExams.length ? Math.round((withExams.filter((r) => r.percentage >= 50).length / withExams.length) * 100) : null,
    };
  });

  return ok({
    classes: classSummary,
    terms: (terms as string[]).sort(),
    examsCount: exams.length,
    rows: rows.map((r) => ({ ...r, rank: rankMap.get(r.student._id) ?? null })),
  });
});