//api/notifications/route.ts
import { z } from "zod";
import { route, query, ok } from "@/lib/route";
import { Notification } from "@/models";

export const GET = route("any", async (req, { user }) => {
  const { unread } = query(req, z.object({ unread: z.enum(["1", "0"]).optional() }));
  const filter: Record<string, unknown> = { user: user.id };
  if (unread === "1") filter.readAt = null;
  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ user: user.id, readAt: null }),
  ]);
  return ok({ items, unreadCount });
});
