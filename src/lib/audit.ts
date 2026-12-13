import type { NextRequest } from "next/server";
import { ActivityLog } from "@/models/ops";
import { clientIp } from "./route";

export async function audit(
  actor: string | null,
  action: string,
  entity: string,
  entityId?: unknown,
  data?: { before?: unknown; after?: unknown; meta?: unknown },
  req?: NextRequest
) {
  try {
    await ActivityLog.create({
      actor,
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      before: data?.before,
      after: data?.after,
      meta: data?.meta,
      ip: req ? clientIp(req) : undefined,
      userAgent: req?.headers.get("user-agent") ?? undefined,
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}
