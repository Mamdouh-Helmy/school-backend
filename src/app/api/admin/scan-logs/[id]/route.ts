//api/admin/scan-logs/[id]/route.ts  (ملف جديد)
import { route, ok, paramId, HttpError } from "@/lib/route";
import { ScanLog } from "@/models";
import { audit } from "@/lib/audit";

export const DELETE = route(["admin"], async (req, { user, params }) => {
  const deleted = await ScanLog.findByIdAndDelete(paramId(params));
  if (!deleted) throw new HttpError(404, "السجل مش موجود");
  await audit(user.id, "scan_log_deleted", "ScanLog", deleted._id, { before: deleted }, req);
  return ok({ ok: true });
});