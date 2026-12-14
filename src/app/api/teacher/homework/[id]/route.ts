//api/teacher/homework/[id] - PATCH, DELETE
import { z } from "zod";
import { route, body, ok, paramId, safeUrl, HttpError } from "@/lib/route";
import { Homework, HomeworkSubmission } from "@/models";

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  maxScore: z.number().positive().max(1000).nullable().optional(),
  attachments: z.array(z.object({ title: z.string(), url: safeUrl })).max(10).optional(),
});

export const PATCH = route(["teacher"], async (req, { user, params }) => {
  const data = await body(req, patchSchema);
  const id = paramId(params);

  if (data.maxScore) {
    const over = await HomeworkSubmission.countDocuments({ homework: id, score: { $gt: data.maxScore } });
    if (over) throw new HttpError(400, "فيه درجات أكبر من الدرجة النهائية الجديدة");
  }

  const h = await Homework.findOneAndUpdate({ _id: id, teacher: user.id }, data, { returnDocument: "after" }).lean();
  if (!h) throw new HttpError(404, "الواجب مش موجود");
  return ok({ homework: h });
});

export const DELETE = route(["teacher"], async (_req, { user, params }) => {
  const h = await Homework.findOneAndDelete({ _id: paramId(params), teacher: user.id });
  if (!h) throw new HttpError(404, "الواجب مش موجود");
  await HomeworkSubmission.deleteMany({ homework: h._id });
  return ok({ ok: true });
});