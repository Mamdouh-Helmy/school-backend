import { Exam, Result, Student } from "@/models";
import { escapeRegex } from "./route";
import { summarize } from "./grades";

export async function computeTermSummary(schoolClass: string, term: string, q?: string) {
  const exams = await Exam.find({ schoolClass, term }).lean();
  const maxById = new Map(exams.map((e) => [String(e._id), e.maxScore]));
  const results = await Result.find({ exam: { $in: exams.map((e) => e._id) } }).lean();

  const studentFilter: Record<string, unknown> = { schoolClass, status: "active" };
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    studentFilter.$or = [{ fullName: rx }, { studentCode: rx }];
  }
  const students = await Student.find(studentFilter).select("fullName studentCode").sort({ fullName: 1 }).lean();

  const rows = students.map((s) => {
    const mine = results
      .filter((r) => String(r.student) === String(s._id))
      .map((r) => ({ score: r.score, maxScore: maxById.get(String(r.exam)) ?? 0 }));
    return { student: s, exams: mine.length, ...summarize(mine) };
  });

  return { examsCount: exams.length, rows };
}
