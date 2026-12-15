//api/notifications/read/route.ts
import { z } from "zod";
import { route, body, ok, oid } from "@/lib/route";
import { Notification } from "@/models";

// no ids = mark everything as read
export const POST = route("any", async (req, { user }) => {
  const { ids } = await body(req, z.object({ ids: z.array(oid).optional() }));
  const filter: Record<string, unknown> = { user: user.id, readAt: null };
  if (ids) filter._id = { $in: ids };
  const r = await Notification.updateMany(filter, { readAt: new Date() });
  return ok({ updated: r.modifiedCount });
});
