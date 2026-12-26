//api/admin/exams/[id]/reopen/route.ts
import { route, ok, paramId, HttpError } from "@/lib/route";
import { Exam, Result } from "@/models";
import { audit } from "@/lib/audit";

// The only way to edit approved results: admin reopens, controller fixes, admin approves again.
export const POST = route(["admin"], async (req, { user, params }) => {
  const exam = await Exam.findById(paramId(params));
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  await Result.updateMany({ exam: exam._id, status: "approved" }, { status: "submitted" });
  exam.status = "open";
  exam.releaseNotified = false;
  await exam.save();
  await audit(user.id, "exam_reopened", "Exam", exam._id, undefined, req);
  return ok({ exam });
}, { superAdmin: true });
