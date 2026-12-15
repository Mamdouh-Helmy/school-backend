// src/app/api/admin/timetable/[id]/route.ts
import { z } from "zod";
import { route, body, ok, oid, paramId, HttpError } from "@/lib/route";
import { Timetable } from "@/models";
import { audit } from "@/lib/audit";
import { assertTeacherFree, assignedTeacher } from "@/lib/schedule";

const schema = z.object({
  subject: oid.optional(),
  day: z.number().int().min(0).max(6).optional(),
  period: z.number().int().min(1).max(12).optional(),
  startTime: z.string().max(20).optional(),
  endTime: z.string().max(20).optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const id = paramId(params);
  const current = await Timetable.findById(id).lean();
  if (!current) throw new HttpError(404, "الحصة مش موجودة");

  const schoolClass = String(current.schoolClass);
  const teacher = await assignedTeacher(schoolClass, data.subject ?? String(current.subject));
  await assertTeacherFree(teacher, schoolClass, [
    { day: data.day ?? current.day, period: data.period ?? current.period },
  ]);

  const entry = await Timetable.findByIdAndUpdate(
    id,
    { $set: { ...data, teacher } },
    { returnDocument: "after" }
  ).lean();
  await audit(user.id, "timetable_updated", "Timetable", id, { after: { ...data, teacher } }, req);
  return ok({ entry });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const deleted = await Timetable.findByIdAndDelete(paramId(params));
  if (!deleted) throw new HttpError(404, "الحصة مش موجودة");
  await audit(user.id, "timetable_deleted", "Timetable", deleted._id, { before: deleted }, req);
  return ok({ ok: true });
});
