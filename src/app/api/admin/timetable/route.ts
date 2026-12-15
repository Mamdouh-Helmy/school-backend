// src/app/api/admin/timetable/route.ts
import { z } from "zod";
import { route, body, query, ok, oid } from "@/lib/route";
import { Timetable } from "@/models";
import { audit } from "@/lib/audit";
import { assertTeacherFree, assignedTeacher } from "@/lib/schedule";

const schema = z.object({
  schoolClass: oid,
  subject: oid,
  day: z.number().int().min(0).max(6),
  period: z.number().int().min(1).max(12),
  startTime: z.string().max(20).optional(),
  endTime: z.string().max(20).optional(),
});

export const GET = route(["admin"], async (req) => {
  const { schoolClass } = query(req, z.object({ schoolClass: oid }));
  const items = await Timetable.find({ schoolClass })
    .populate("subject teacher", "name")
    .sort({ day: 1, period: 1 })
    .lean();
  return ok({ items });
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);
  const teacher = await assignedTeacher(data.schoolClass, data.subject);
  await assertTeacherFree(teacher, data.schoolClass, [data]);

  const entry = await Timetable.create({ ...data, teacher });
  await audit(user.id, "timetable_created", "Timetable", entry._id, { after: { ...data, teacher } }, req);
  return ok({ entry }, 201);
});
