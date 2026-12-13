//api/admin/timetable/[id]/route.ts  (استبدل الملف بالكامل: أضفنا PATCH)
import { z } from "zod";
import { route, body, ok, oid, paramId, HttpError } from "@/lib/route";
import { Timetable, Subject, User } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  subject: oid.optional(),
  teacher: oid.nullable().optional(),
  day: z.number().int().min(0).max(6).optional(),
  period: z.number().int().min(1).max(12).optional(),
  startTime: z.string().max(20).optional(),
  endTime: z.string().max(20).optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const { teacher, ...rest } = await body(req, schema);
  const id = paramId(params);

  if (rest.subject && !(await Subject.exists({ _id: rest.subject }))) throw new HttpError(404, "المادة مش موجودة");
  if (teacher) {
    const t = await User.findById(teacher).lean();
    if (!t || t.role !== "teacher") throw new HttpError(400, "المستخدم ده مش مدرس");
  }

  const update: { $set: Record<string, unknown>; $unset?: Record<string, 1> } = {
    $set: teacher ? { ...rest, teacher } : { ...rest },
  };
  if (teacher === null) update.$unset = { teacher: 1 };

  const entry = await Timetable.findByIdAndUpdate(id, update, { returnDocument: "after" }).lean();
  if (!entry) throw new HttpError(404, "الحصة مش موجودة");
  await audit(user.id, "timetable_updated", "Timetable", id, { after: { ...rest, teacher } }, req);
  return ok({ entry });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const deleted = await Timetable.findByIdAndDelete(paramId(params));
  if (!deleted) throw new HttpError(404, "الحصة مش موجودة");
  await audit(user.id, "timetable_deleted", "Timetable", deleted._id, { before: deleted }, req);
  return ok({ ok: true });
});