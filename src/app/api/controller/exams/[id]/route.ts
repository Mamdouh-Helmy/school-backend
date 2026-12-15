//api/controller/exams/[id]/route.ts
import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import { Exam, Result, Notification } from "@/models";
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

// حذف امتحان اتضاف بالغلط. مسموح بس طول ما النتيجة لسه مش معتمدة.
export const DELETE = route(["controller", "admin"], async (req, { user, params }) => {
  const exam = await Exam.findById(paramId(params));
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  if (exam.status === "approved") throw new HttpError(409, "الامتحان معتمد ومينفعش يتمسح", "RESULTS_LOCKED");

  // أمان إضافي: لو في أي درجة معتمدة (حتى لو حالة الامتحان لسه open) نرفض
  const approved = await Result.countDocuments({ exam: exam._id, status: "approved" });
  if (approved) throw new HttpError(409, "فيه درجات معتمدة في الامتحان ده", "RESULTS_LOCKED");

  const removed = await Result.deleteMany({ exam: exam._id });
  await exam.deleteOne();
  // امسح إشعارات الامتحان ده عشان ماتفضلش ظاهرة للطلاب
  await Notification.deleteMany({ entity: "Exam", entityId: String(exam._id) });

  await audit(
    user.id,
    "exam_deleted",
    "Exam",
    exam._id,
    {
      before: { title: exam.title, term: exam.term, date: exam.date, maxScore: exam.maxScore },
      meta: { resultsDeleted: removed.deletedCount },
    },
    req
  );
  return ok({ deleted: true, resultsDeleted: removed.deletedCount });
});