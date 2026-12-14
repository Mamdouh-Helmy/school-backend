//api/exams/[id]/submit - POST
import { route, ok, paramId, HttpError } from "@/lib/route";
import { Exam, Result } from "@/models";
import { audit } from "@/lib/audit";

// Controller finished entering: sends the drafts to the administration for review.
export const POST = route(["controller"], async (req, { user, params }) => {
  const exam = await Exam.findById(paramId(params));
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  if (exam.status === "approved") throw new HttpError(409, "النتيجة معتمدة", "RESULTS_LOCKED");
  const r = await Result.updateMany({ exam: exam._id, status: "draft" }, { status: "submitted" });
  await audit(user.id, "results_submitted", "Exam", exam._id, { meta: { count: r.modifiedCount } }, req);
  return ok({ submitted: r.modifiedCount });
});
