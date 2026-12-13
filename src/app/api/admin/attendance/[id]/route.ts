// src/app/api/admin/attendance/[id]/route.ts  (جديد) — مسح سجل حضور
import { route, ok, paramId, HttpError } from "@/lib/route";
import { Attendance } from "@/models";
import { audit } from "@/lib/audit";

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const deleted = await Attendance.findByIdAndDelete(paramId(params)).lean();
  if (!deleted) throw new HttpError(404, "سجل الحضور مش موجود");
  await audit(
    user.id,
    "attendance_deleted",
    "Attendance",
    deleted._id,
    { before: { student: deleted.student, date: deleted.date, trip: deleted.trip, status: deleted.status } },
    req
  );
  return ok({ ok: true });
});