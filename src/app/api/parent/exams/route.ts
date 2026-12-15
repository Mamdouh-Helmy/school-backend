//api/parent/exams/route.ts
import { route, ok } from "@/lib/route";
import { Exam } from "@/models";
import { studentForUser } from "@/lib/access";

// Exam schedule only (no scores)
export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  const items = await Exam.find({ schoolClass: s.schoolClass, date: { $gte: new Date(Date.now() - 86400_000) } })
    .select("title date term maxScore").populate("subject", "name").sort({ date: 1 }).lean();
  return ok({ items });
});
