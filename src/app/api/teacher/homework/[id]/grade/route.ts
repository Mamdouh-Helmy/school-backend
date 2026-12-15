//api/teacher/homework/[id]/grade - PUT
import { z } from "zod";
import { route, body, ok, oid, paramId, HttpError } from "@/lib/route";
import { Homework, HomeworkSubmission } from "@/models";
import { gradeSubmission } from "@/lib/homework";
import { isDeadlinePassed } from "@/lib/deadline";

const schema = z
  .object({
    student: oid,
    score: z.number().min(0).nullable().optional(),
    teacherNote: z.string().max(2000).optional(),
  })
  .refine((d) => d.score !== undefined || d.teacherNote !== undefined, { message: "اكتب درجة أو ملاحظة" });

export const PUT = route(["teacher"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const homeworkId = paramId(params);

  // اللي سلّم يتصحح في أي وقت، واللي ماسلّمش ميتصححش بعد الميعاد
  const submitted = await HomeworkSubmission.exists({ homework: homeworkId, student: data.student });
  if (!submitted) {
    const hw = await Homework.findById(homeworkId).select("dueDate").lean();
    if (isDeadlinePassed(hw?.dueDate)) {
      throw new HttpError(409, "الطالب ماسلّمش الواجب والميعاد انتهى", "NOT_SUBMITTED");
    }
  }

  const submission = await gradeSubmission({
    homeworkId,
    teacherId: user.id,
    actorId: user.id,
    ...data,
    req,
  });
  return ok({ submission });
});