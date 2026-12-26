//api/admin/exams/[id]/approve/route.ts
import { z } from "zod";
import { route, optionalBody, ok, paramId, HttpError } from "@/lib/route";
import { Exam, Result, Student } from "@/models";
import { notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";

const schema = z.object({ releaseAt: z.coerce.date().optional() });

export const POST = route(["admin"], async (req, { user, params }) => {
  const { releaseAt } = await optionalBody(req, schema);
  const id = paramId(params);
  const exam = await Exam.findById(id).lean();
  if (!exam) throw new HttpError(404, "الامتحان مش موجود");
  if (exam.status === "approved") throw new HttpError(409, "النتيجة معتمدة قبل كده");

  const drafts = await Result.countDocuments({ exam: exam._id, status: "draft" });
  if (drafts) throw new HttpError(409, `فيه ${drafts} درجة لسه مسودة. الكنترول لازم يرسلها للمراجعة الأول.`, "HAS_DRAFTS");
  const submitted = await Result.countDocuments({ exam: exam._id, status: "submitted" });
  if (!submitted) throw new HttpError(409, "مفيش درجات مرسلة للاعتماد");

  const now = new Date();
  const effectiveReleaseAt = releaseAt ?? now;
  const shouldNotifyNow = effectiveReleaseAt <= now;

  const approvedExam = await Exam.findOneAndUpdate(
    { _id: exam._id, status: "open" },
    {
      status: "approved",
      approvedBy: user.id,
      approvedAt: now,
      releaseAt: effectiveReleaseAt,
      releaseNotified: shouldNotifyNow,
    },
    { returnDocument: "after" }
  );
  if (!approvedExam) throw new HttpError(409, "النتيجة معتمدة قبل كده");

  await Result.updateMany({ exam: exam._id, status: "submitted" }, { status: "approved" });

  // Notify parents now if the release time already came; otherwise the cron route does it later.
  if (shouldNotifyNow) {
    const ids = (await Result.find({ exam: exam._id, status: "approved" }).distinct("student")) as unknown[];
    const students = await Student.find({ _id: { $in: ids } }).select("user").lean();
    await notifyUsers(students.map((s) => s.user), {
      type: "result",
      title: "نتيجة جديدة",
      body: exam.title,
      link: "/parent/results",
    });
  }

  await audit(user.id, "exam_approved", "Exam", exam._id, { after: { releaseAt: effectiveReleaseAt } }, req);
  return ok({ exam: approvedExam });
}, { superAdmin: true });
