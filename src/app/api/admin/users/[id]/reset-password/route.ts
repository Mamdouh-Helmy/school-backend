// ملاحظة: الملف الأصلي ما كانش معايا، ادمجه مع اللي عندك (المهم سطر passwordEnc)
import { z } from "zod";
import { route, ok, optionalBody, paramId, HttpError } from "@/lib/route";
import { User } from "@/models";
import { hashPassword, generatePassword } from "@/lib/auth";
import { encryptSecret } from "@/lib/vault";
import { audit } from "@/lib/audit";
import { isSuperAdminUser } from "@/lib/roles";

const schema = z.object({ password: z.string().min(8).max(200).optional() });

export const POST = route(["admin"], async (req, { user, params }) => {
  const id = paramId(params);
  const { password: custom } = await optionalBody(req, schema);
  const u = await User.findById(id);
  if (!u) throw new HttpError(404, "المستخدم مش موجود");
  if (isSuperAdminUser(u) && !user.isSuperAdmin) {
    throw new HttpError(403, "مش مسموح بتغيير كلمة مرور مدير مخصص", "SUPER_ADMIN_PROTECTED");
  }

  const password = custom ?? generatePassword();
  u.passwordHash = await hashPassword(password);
  u.passwordEnc = encryptSecret(password);
  u.failedAttempts = 0;
  u.lockedUntil = null;
  await u.save();

  await audit(user.id, "password_reset", "User", id, undefined, req);
  return ok({ credentials: { username: u.username, password } });
});