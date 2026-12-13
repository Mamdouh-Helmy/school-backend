import { z } from "zod";
import { route, ok, body, HttpError } from "@/lib/route";
import { User } from "@/models";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { encryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rateLimit";

// Same limits are mirrored in PortalShell.tsx
const schema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z
      .string()
      .min(8, "كلمة المرور الجديدة لازم تكون 8 أحرف على الأقل")
      .max(200, "كلمة المرور طويلة جداً"),
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: "كلمة المرور الجديدة لازم تختلف عن الحالية",
    path: ["newPassword"],
  });

export const POST = route("any", async (req, { user }) => {
  // يمنع تخمين الباسورد الحالي من جلسة مفتوحة
  rateLimit(`change-password:${user.id}`, 5, 60_000);

  const { currentPassword, newPassword } = await body(req, schema);

  const u = await User.findById(user.id).select("+passwordHash");
  if (!u) throw new HttpError(404, "المستخدم مش موجود");

  const valid = await verifyPassword(currentPassword, u.passwordHash);
  if (!valid) {
    await audit(user.id, "password_change_failed", "User", u._id, undefined, req);
    throw new HttpError(400, "كلمة المرور الحالية غير صحيحة", "WRONG_PASSWORD");
  }

  u.passwordHash = await hashPassword(newPassword);
  u.passwordEnc = encryptSecret(newPassword);
  u.failedAttempts = 0;
  u.lockedUntil = null;
  await u.save();

  await audit(user.id, "password_changed", "User", u._id, undefined, req);
  return ok({ ok: true });
});