// src/app/api/admin/devices/route.ts  (استبدال)
import { z } from "zod";
import { route, query, ok, oid, pagination, escapeRegex } from "@/lib/route";
import { Device, Student, User } from "@/models";

const schema = pagination.extend({
  user: oid.optional(),
  status: z.enum(["active", "revoked"]).optional(),
  q: z.string().max(100).optional(),
});

export const GET = route(["admin"], async (req) => {
  const { page, limit, user, status, q } = query(req, schema);
  const filter: Record<string, unknown> = {};
  if (user) filter.user = user;
  if (status) filter.status = status;

  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    const [byUser, byStudent] = await Promise.all([
      User.find({ $or: [{ name: rx }, { username: rx }] }).distinct("_id"),
      Student.find({ $or: [{ fullName: rx }, { studentCode: rx }] }).distinct("user"),
    ]);
    filter.user = { $in: [...byUser, ...byStudent] };
  }

  const [rawItems, total, active, revoked] = await Promise.all([
    Device.find(filter)
      .populate("user", "name username")
      .populate("revokedBy", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Device.countDocuments(filter),
    Device.countDocuments({ status: "active" }),
    Device.countDocuments({ status: "revoked" }),
  ]);

  const userIds = rawItems.map((d: { user?: { _id: unknown } }) => d.user?._id).filter(Boolean);
  const students = await Student.find({ user: { $in: userIds } })
    .select("user studentCode fullName guardianName guardianPhone schoolClass")
    .populate("schoolClass", "name grade")
    .lean();
  const byUserId = new Map(students.map((s: { user: unknown }) => [String(s.user), s]));

  const items = rawItems.map((d: { user?: { _id: unknown } }) => ({
    ...d,
    student: d.user ? byUserId.get(String(d.user._id)) ?? null : null,
  }));

  return ok({ items, total, page, limit, summary: { active, revoked, total: active + revoked } });
}, { superAdmin: true });