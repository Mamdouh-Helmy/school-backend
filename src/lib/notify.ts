import { Notification } from "@/models/ops";

export async function notifyUsers(
  userIds: unknown[],
  n: { type: string; title: string; body?: string; link?: string }
) {
  if (!userIds.length) return;
  await Notification.insertMany(userIds.map((user) => ({ user, ...n })));
}
