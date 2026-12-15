//api/parent/homework/route.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import { route, ok } from "@/lib/route";
import { Homework, HomeworkSubmission } from "@/models";
import { studentForUser } from "@/lib/access";

export const GET = route(["student"], async (_req, { user }) => {
  const s = await studentForUser(user.id);
  const items: any[] = await Homework.find({ schoolClass: s.schoolClass })
    .populate("subject", "name")
    .populate("teacher", "name")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const subs: any[] = await HomeworkSubmission.find({
    student: s._id,
    homework: { $in: items.map((h) => h._id) },
  }).lean();
  const byHw = new Map<string, any>(subs.map((x) => [String(x.homework), x]));

  return ok({
    items: items.map((h) => {
      const x = byHw.get(String(h._id));
      return {
        ...h,
        submission: x
          ? {
              _id: x._id,
              text: x.text,
              attachments: x.attachments,
              submittedAt: x.submittedAt,
              late: x.late,
              status: x.status,
              score: x.score,
              teacherNote: x.teacherNote,
            }
          : null,
      };
    }),
  });
});