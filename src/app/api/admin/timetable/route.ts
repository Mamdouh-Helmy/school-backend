//api//admin/timetable/route.ts
import { z } from "zod";
import { route, body, query, ok, oid, HttpError } from "@/lib/route";
import { Timetable, SchoolClass, Subject, User } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  schoolClass: oid,
  subject: oid,
  teacher: oid.optional(),
  day: z.number().int().min(0).max(6),
  period: z.number().int().min(1).max(12),
  startTime: z.string().max(20).optional(),
  endTime: z.string().max(20).optional(),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, schema);
  const [cls, subj] = await Promise.all([
    SchoolClass.exists({ _id: data.schoolClass }),
    Subject.exists({ _id: data.subject }),
  ]);
  if (!cls) throw new HttpError(404, "الفصل مش موجود");
  if (!subj) throw new HttpError(404, "المادة مش موجودة");
  if (data.teacher) {
    const t = await User.findById(data.teacher).lean();
    if (!t || t.role !== "teacher") throw new HttpError(400, "المستخدم ده مش مدرس");
  }
  const entry = await Timetable.create(data);
  await audit(user.id, "timetable_created", "Timetable", entry._id, { after: data }, req);
  return ok({ entry }, 201);
});

export const GET = route(["admin"], async (req) => {
  const { schoolClass } = query(req, z.object({ schoolClass: oid }));
  const items = await Timetable.find({ schoolClass }).populate("subject teacher", "name").sort({ day: 1, period: 1 }).lean();
  return ok({ items });
});
