import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import { Exam, Result } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ title: z.string().optional(), date: z.coerce.date().optional(), maxScore: z.number().positive().optional() });

export const PATCH = route(["controller", "admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const exam = await Exam.findById(paramId(params));
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  if (exam.status === "approved") throw new HttpError(409, "الامتحان معتمد", "RESULTS_LOCKED");
  if (data.maxScore) {
    const over = await Result.countDocuments({ exam: exam._id, score: { $gt: data.maxScore } });
    if (over) throw new HttpError(400, "فيه درجات أكبر من الدرجة النهائية الجديدة");
  }
  const before = exam.toObject();
  Object.assign(exam, data);
  await exam.save();
  await audit(user.id, "exam_updated", "Exam", exam._id, { before: { title: before.title, date: before.date, maxScore: before.maxScore }, after: data }, req);
  return ok({ exam });
});
