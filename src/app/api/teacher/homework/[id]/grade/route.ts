//api/teacher/homework/[id]/grade - PUT
import { z } from "zod";
import { route, body, ok, oid, paramId } from "@/lib/route";
import { gradeSubmission } from "@/lib/homework";

const schema = z
  .object({
    student: oid,
    score: z.number().min(0).nullable().optional(),
    teacherNote: z.string().max(2000).optional(),
  })
  .refine((d) => d.score !== undefined || d.teacherNote !== undefined, { message: "اكتب درجة أو ملاحظة" });

export const PUT = route(["teacher"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const submission = await gradeSubmission({
    homeworkId: paramId(params),
    teacherId: user.id,
    actorId: user.id,
    ...data,
    req,
  });
  return ok({ submission });
});