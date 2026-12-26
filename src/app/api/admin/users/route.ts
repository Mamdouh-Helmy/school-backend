/* eslint-disable @typescript-eslint/no-explicit-any */
// app/api/admin/users/route.ts
import { z } from "zod";
import { route, body, query, ok, pagination, HttpError } from "@/lib/route";
import { User } from "@/models";
import { hashPassword, generatePassword } from "@/lib/auth";
import { encryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";
import { rank, tokenize } from "@/lib/search";
import { isSuperAdminUsername, SUPER_ADMIN_USERNAMES } from "@/lib/roles";

const createSchema = z.object({
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  name: z.string().min(2).max(120),
  role: z.enum(["admin", "teacher", "controller", "bus_supervisor"]),
  permissions: z.array(z.string()).default([]),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, createSchema);
  if (isSuperAdminUsername(data.username)) {
    throw new HttpError(403, "اسم المستخدم ده محجوز للمديرين المخصصين فقط", "RESERVED_USERNAME");
  }
  const password = generatePassword();
  const created = await User.create({
    ...data,
    nameTokens: tokenize(data.name),
    passwordHash: await hashPassword(password),
    passwordEnc: encryptSecret(password),
  });
  await audit(user.id, "user_created", "User", created._id, { after: { username: data.username, role: data.role } }, req);
  return ok({ user: { id: created._id, username: created.username, name: created.name, role: created.role }, credentials: { username: created.username, password } }, 201);
});

const listSchema = pagination.extend({
  role: z.enum(["admin", "teacher", "controller", "bus_supervisor", "student"]).optional(),
  q: z.string().trim().max(60).optional(),
});

export const GET = route(["admin"], async (req, { user }) => {
  const { page, limit, role, q } = query(req, listSchema);
  const filter: Record<string, unknown> = role ? { role } : {};
  if (!user.isSuperAdmin) {
    filter.username = { $nin: [...SUPER_ADMIN_USERNAMES] };
    filter.superAdmin = { $ne: true };
  }
  const skip = (page - 1) * limit;

  if (!q) {
    const [items, total] = await Promise.all([
      User.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    return ok({ items, total, page, limit });
  }

  const light = await User.find(filter).select("name username").lean();
  const matched = rank<any>(light, q, (u) => ({ name: u.name, codes: [u.username] }));
  const ids = matched.slice(skip, skip + limit).map((u) => String(u._id));
  const docs: any[] = await User.find({ _id: { $in: ids } }).lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  return ok({ items: ids.map((id) => byId.get(id)).filter(Boolean), total: matched.length, page, limit });
});