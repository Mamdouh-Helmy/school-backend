/* eslint-disable @typescript-eslint/no-explicit-any */
//api/parent/homework/[id]/submit - POST
import { z } from "zod";
import { route, body, ok, paramId, safeUrl, HttpError } from "@/lib/route";
import { Homework, HomeworkSubmission } from "@/models";
import { studentForUser } from "@/lib/access";
import { notifyUsers } from "@/lib/notify";
import { isDeadlinePassed } from "@/lib/deadline";

const schema = z
  .object({
    text: z.string().max(5000).optional(),
    attachments: z.array(z.object({ title: z.string().max(200), url: safeUrl })).max(5).optional(),
  })
  .refine((d) => d.text?.trim() || d.attachments?.length, { message: "اكتب إجابة أو ضيف رابط ملف" });

export const POST = route(["student"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const s: any = await studentForUser(user.id);

  const hw = await Homework.findOne({ _id: paramId(params), schoolClass: s.schoolClass });
  if (!hw) throw new HttpError(404, "الواجب مش موجود");

  // بعد الميعاد مفيش تسليم ولا تعديل
  if (isDeadlinePassed(hw.dueDate)) {
    throw new HttpError(409, "موعد التسليم انتهى", "DEADLINE_PASSED");
  }

  const existing = await HomeworkSubmission.findOne({ homework: hw._id, student: s._id });
  if (existing?.status === "graded") {
    throw new HttpError(409, "الواجب اتصحح، مينفعش تعدل التسليم", "SUBMISSION_LOCKED");
  }

  const submission = await HomeworkSubmission.findOneAndUpdate(
    { homework: hw._id, student: s._id },
    { text: data.text?.trim(), attachments: data.attachments ?? [], submittedAt: new Date(), late: false, status: "submitted" },
    { upsert: true, returnDocument: "after" }
  ).lean();

  if (!existing) {
    await notifyUsers([hw.teacher], {
      type: "homework",
      title: "تسليم واجب جديد",
      body: `${s.fullName ?? ""} - ${hw.title}`,
      link: "/teacher/homework",
    });
  }
  return ok({ submission }, existing ? 200 : 201);
});