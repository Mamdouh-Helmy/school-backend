import { z } from "zod";
import { route, body, query, ok, pagination } from "@/lib/route";
import { User } from "@/models";
import { hashPassword, generatePassword } from "@/lib/auth";
import { encryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";

const createSchema = z.object({
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  name: z.string().min(2).max(120),
  role: z.enum(["admin", "teacher", "controller", "bus_supervisor"]),
  permissions: z.array(z.string()).default([]),
});

export const POST = route(["admin"], async (req, { user }) => {
  const data = await body(req, createSchema);
  const password = generatePassword();
  const created = await User.create({
    ...data,
    passwordHash: await hashPassword(password),
    passwordEnc: encryptSecret(password),
  });
  await audit(user.id, "user_created", "User", created._id, { after: { username: data.username, role: data.role } }, req);
  return ok({ user: { id: created._id, username: created.username, name: created.name, role: created.role }, credentials: { username: created.username, password } }, 201);
});

const listSchema = pagination.extend({ role: z.enum(["admin", "teacher", "controller", "bus_supervisor", "student"]).optional() });

export const GET = route(["admin"], async (req) => {
  const { page, limit, role } = query(req, listSchema);
  const filter = role ? { role } : {};
  const [items, total] = await Promise.all([
    User.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  return ok({ items, total, page, limit });
});