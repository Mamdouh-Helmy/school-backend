//api/admin/buses/[id]/route.ts  (استبدل الملف بالكامل: أضفنا DELETE)
import { z } from "zod";
import { route, body, ok, oid, paramId, HttpError } from "@/lib/route";
import { Bus, User, Student, Attendance, ScanLog } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).optional(),
  plate: z.string().optional(),
  supervisor: oid.nullable().optional(),
  active: z.boolean().optional(),
});

export const PATCH = route(["admin"], async (req, { user, params }) => {
  const data = await body(req, schema);
  if (data.supervisor) {
    const s = await User.findById(data.supervisor).lean();
    if (!s || s.role !== "bus_supervisor") throw new HttpError(400, "المستخدم ده مش مشرف باص");
  }
  const b = await Bus.findByIdAndUpdate(paramId(params), data, { returnDocument: "after" }).lean();
  if (!b) throw new HttpError(404, "الباص مش موجود");
  await audit(user.id, "bus_updated", "Bus", b._id, { after: data }, req);
  return ok({ bus: b });
});

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  const bus = await Bus.findById(id).lean();
  if (!bus) throw new HttpError(404, "الباص مش موجود");

  // الباص اللي عليه سجل حضور/مسح مينفعش يتمسح عشان السجلات تفضل سليمة -> عطّله
  const [att, scans] = await Promise.all([Attendance.exists({ bus: id }), ScanLog.exists({ bus: id })]);
  if (att || scans) {
    throw new HttpError(409, "الباص ده عليه سجلات حضور / مسح. عطّله بدل ما تمسحه.", "HAS_RECORDS");
  }

  const unassigned = await Student.updateMany({ bus: id }, { bus: null });
  await Bus.deleteOne({ _id: id });
  await audit(user.id, "bus_deleted", "Bus", id, { before: bus, meta: { unassignedStudents: unassigned.modifiedCount } }, req);
  return ok({ ok: true });
});