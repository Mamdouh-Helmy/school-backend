//api/admin/subjects/[id]/route.ts  (ملف جديد)
import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import { Subject, Exam, Homework, TeacherAssignment, Timetable } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ name: z.string().min(1).optional(), code: z.string().optional() });

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const id = paramId(params);
  const before = await Subject.findById(id).lean();
  if (!before) throw new HttpError(404, "المادة مش موجودة");
  const after = await Subject.findByIdAndUpdate(id, data, { returnDocument: "after" }).lean();
  await audit(user.id, "subject_updated", "Subject", id, { before, after: data }, req);
  return ok({ subject: after });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  const subj = await Subject.findById(id).lean();
  if (!subj) throw new HttpError(404, "المادة مش موجودة");

  const [exams, homework] = await Promise.all([
    Exam.countDocuments({ subject: id }),
    Homework.countDocuments({ subject: id }),
  ]);
  if (exams || homework) {
    throw new HttpError(409, "المادة دي عليها امتحانات / واجبات ومينفعش تتمسح.", "HAS_RECORDS");
  }

  await Promise.all([
    TeacherAssignment.deleteMany({ subject: id }),
    Timetable.deleteMany({ subject: id }),
  ]);
  await Subject.deleteOne({ _id: id });
  await audit(user.id, "subject_deleted", "Subject", id, { before: subj }, req);
  return ok({ ok: true });
});