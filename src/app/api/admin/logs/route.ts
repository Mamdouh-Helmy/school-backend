// src/app/api/admin/logs/route.ts  (استبدال) — بيرجّع الأسماء بدل الـ IDs
import { z } from "zod";
import { route, query, ok, oid, pagination, escapeRegex } from "@/lib/route";
import { ActivityLog, User } from "@/models";
import { resolveLogs } from "@/lib/auditResolve";

const schema = pagination.extend({
  actor: oid.optional(),
  actorQ: z.string().max(100).optional(),
  action: z.string().max(300).optional(),
  exclude: z.string().max(300).optional(),
  entity: z.string().max(60).optional(),
  entityId: z.string().max(60).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export const GET = route(["admin"], async (req) => {
  const { page, limit, actor, actorQ, action, exclude, entity, entityId, from, to } = query(req, schema);
  const filter: Record<string, unknown> = {};

  if (actor) filter.actor = actor;
  if (actorQ) {
    const rx = new RegExp(escapeRegex(actorQ), "i");
    filter.actor = { $in: await User.find({ $or: [{ name: rx }, { username: rx }] }).distinct("_id") };
  }

  const actionFilter: Record<string, string[]> = {};
  if (action) actionFilter.$in = list(action);
  if (exclude) actionFilter.$nin = list(exclude);
  if (Object.keys(actionFilter).length) filter.action = actionFilter;

  if (entity) filter.entity = entity;
  if (entityId) filter.entityId = entityId;
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };

  const [raw, total, actions, entities] = await Promise.all([
    ActivityLog.find(filter)
      .populate("actor", "name username role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments(filter),
    ActivityLog.distinct("action"),
    ActivityLog.distinct("entity"),
  ]);

  const items = await resolveLogs(raw);

  return ok({ items, total, page, limit, actions: (actions as string[]).sort(), entities: (entities as string[]).sort() });
}, { superAdmin: true });