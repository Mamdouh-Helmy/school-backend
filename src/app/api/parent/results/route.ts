/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { route, query, ok } from "@/lib/route";
import { Exam, Result } from "@/models";
import { studentForUser } from "@/lib/access";
import { pct, summarize } from "@/lib/grades";

// Parents see ONLY approved results whose release time has arrived, and only their own child's.
export const GET = route(["student"], async (req, { user }) => {
  const { term } = query(req, z.object({ term: z.string().optional() }));
  const s = await studentForUser(user.id);
  const examFilter: Record<string, unknown> = {
    schoolClass: s.schoolClass, status: "approved", releaseAt: { $lte: new Date() },
  };
  if (term) examFilter.term = term;
  const exams = await Exam.find(examFilter).populate("subject", "name").lean();
  const results = await Result.find({ student: s._id, status: "approved", exam: { $in: exams.map((e) => e._id) } }).lean();
  const byExam = new Map<string, any>(results.map((r: any) => [String(r.exam), r]));

  const items = exams.flatMap((e) => {
    const r = byExam.get(String(e._id));
    return r ? [{ exam: e.title, subject: e.subject?.name ?? "", term: e.term, date: e.date, score: r.score, maxScore: e.maxScore, percentage: pct(r.score, e.maxScore), grade: r.grade }] : [];
  });
  return ok({ items, summary: summarize(items) });
});
