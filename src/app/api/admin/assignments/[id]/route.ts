// src/app/api/admin/assignments/[id]/route.ts
import { z } from "zod";
import { route, body, ok, oid, paramId, HttpError } from "@/lib/route";
import { TeacherAssignment, Timetable } from "@/models";
import { audit } from "@/lib/audit";
import { applyTeacher, assertIsTeacher, assertTeacherFree } from "@/lib/schedule";

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const { teacher } = await body(req, z.object({ teacher: oid }));
  const a = await TeacherAssignment.findById(paramId(params));
  if (!a) throw new HttpError(404, "التكليف مش موجود");
  await assertIsTeacher(teacher);

  const { schoolClass, subject } = a;
  const slots = await Timetable.find({ schoolClass, subject }).select("day period").lean();
  await assertTeacherFree(teacher, String(schoolClass), slots);

  const before = String(a.teacher);
  a.teacher = teacher;
  await a.save();
  await applyTeacher(schoolClass, subject, teacher);
  await audit(
    user.id,
    "assignment_updated",
    "TeacherAssignment",
    a._id,
    { before: { teacher: before }, after: { teacher } },
    req
  );
  return ok({ assignment: a });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const a = await TeacherAssignment.findByIdAndDelete(paramId(params));
  if (!a) throw new HttpError(404, "التكليف مش موجود");

  // لو فيه تكليف تاني لنفس المادة (بيانات قديمة) الحصص تروح له
  const other = await TeacherAssignment.findOne({ schoolClass: a.schoolClass, subject: a.subject })
    .sort({ createdAt: -1 })
    .lean();
  await applyTeacher(a.schoolClass, a.subject, other?.teacher ?? null);

  await audit(user.id, "assignment_deleted", "TeacherAssignment", a._id, { before: a }, req);
  return ok({ ok: true });
});
