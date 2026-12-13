//api/admin/scan-logs/prune/route.ts  (ملف جديد) — مسح السجلات الأقدم من N يوم
import { z } from "zod";
import { route, body, ok } from "@/lib/route";
import { ScanLog } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({ olderThanDays: z.number().int().min(1).max(3650) });

export const POST = route(["admin"], async (req, { user }) => {
  const { olderThanDays } = await body(req, schema);
  const cutoff = new Date(Date.now() - olderThanDays * 86400_000);
  const r = await ScanLog.deleteMany({ createdAt: { $lt: cutoff } });
  await audit(user.id, "scan_logs_pruned", "ScanLog", "bulk", { meta: { olderThanDays, deleted: r.deletedCount } }, req);
  return ok({ deleted: r.deletedCount });
});