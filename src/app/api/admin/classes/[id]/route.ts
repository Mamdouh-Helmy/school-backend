//api/admin/classes/[id]/route.ts  (ملف جديد)
import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import { SchoolClass, Student, Exam, Homework, Announcement, TeacherAssignment, Timetable } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).optional(),
  grade: z.string().min(1).optional(),
  year: z.string().min(4).optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const id = paramId(params);
  const before = await SchoolClass.findById(id).lean();
  if (!before) throw new HttpError(404, "الفصل مش موجود");
  const after = await SchoolClass.findByIdAndUpdate(id, data, { returnDocument: "after" }).lean();
  await audit(user.id, "class_updated", "SchoolClass", id, { before, after: data }, req);
  return ok({ class: after });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  const cls = await SchoolClass.findById(id).lean();
  if (!cls) throw new HttpError(404, "الفصل مش موجود");

  const [students, exams, homework, announcements] = await Promise.all([
    Student.countDocuments({ schoolClass: id }),
    Exam.countDocuments({ schoolClass: id }),
    Homework.countDocuments({ schoolClass: id }),
    Announcement.countDocuments({ $or: [{ schoolClass: id }, { schoolClasses: id }] }),
  ]);
  if (students) throw new HttpError(409, `فيه ${students} طالب في الفصل ده. انقلهم لفصل تاني الأول.`, "HAS_STUDENTS");
  if (exams || homework || announcements) {
    throw new HttpError(409, "الفصل ده عليه امتحانات / واجبات / إعلانات. امسحها أو اتركه.", "HAS_RECORDS");
  }

  await Promise.all([
    TeacherAssignment.deleteMany({ schoolClass: id }),
    Timetable.deleteMany({ schoolClass: id }),
  ]);
  await SchoolClass.deleteOne({ _id: id });
  await audit(user.id, "class_deleted", "SchoolClass", id, { before: cls }, req);
  return ok({ ok: true });
});