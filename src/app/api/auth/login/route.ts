// src/app/api/auth/login/route.ts  (استبدال) — رسالة الجهاز + تسجيل IP والموقع
import { NextResponse } from "next/server";
import { z } from "zod";
import { publicRoute, body, HttpError, clientIp } from "@/lib/route";
import { rateLimit } from "@/lib/rateLimit";
import {
  verifyPassword, DUMMY_HASH, signSession, randomToken, hashToken, cookieBase,
  SESSION_COOKIE, DEVICE_COOKIE, SESSION_TTL_SEC, DEVICE_TTL_SEC,
} from "@/lib/auth";
import { User, Device } from "@/models";
import { audit } from "@/lib/audit";
import { getGeo } from "@/lib/geo";

const schema = z.object({ username: z.string().min(1).max(100), password: z.string().min(1).max(200) });

// Frontend shows the localized (AR/EN) text based on the DEVICE_MISMATCH code.
const deviceMismatch = () => new HttpError(403, "الحساب ده مرتبط بجهاز تاني.", "DEVICE_MISMATCH");

export const POST = publicRoute(async (req) => {
  rateLimit(`login:${clientIp(req)}`, 10, 60_000);
  const { username, password } = await body(req, schema);

  const user = await User.findOne({ username: username.toLowerCase().trim() }).select("+passwordHash");

  // One uniform error for: unknown user, wrong password, locked account.
  // The frontend shows a localized (AR/EN) message based on the BAD_CREDENTIALS code.
  const bad = () => new HttpError(401, "اسم المستخدم أو كلمة المرور غير صحيحة.", "BAD_CREDENTIALS");

  // Always run bcrypt (against a dummy hash if the user doesn't exist) so response time doesn't reveal it.
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  const locked = !!user?.lockedUntil && user.lockedUntil > new Date();
  if (!user || locked) throw bad();

  if (!valid) {
    user.failedAttempts += 1;
    if (user.failedAttempts >= 5) {
      user.lockedUntil = new Date(Date.now() + 15 * 60_000);
      user.failedAttempts = 0;
    }
    await user.save();
    await audit(String(user._id), "login_failed", "User", user._id, undefined, req);
    throw bad();
  }

  // Only someone who proved they know the password learns the account is suspended.
  if (user.status !== "active") throw new HttpError(403, "الحساب موقوف. كلم إدارة المدرسة.", "SUSPENDED");

  // Location is looked up only after the password is verified (never for failed attempts).
  const geo = await getGeo(req);
  const now = new Date();

  // ---- Device binding (students/parents only) ----
  let newDeviceToken: string | null = null;
  if (user.role === "student") {
    const active = await Device.findOne({ user: user._id, status: "active" });
    const presented = req.cookies.get(DEVICE_COOKIE)?.value;
    if (!active) {
      newDeviceToken = randomToken();
      try {
        await Device.create({
          user: user._id,
          tokenHash: hashToken(newDeviceToken),
          userAgent: req.headers.get("user-agent") ?? undefined,
          ip: geo.ip,
          country: geo.country,
          city: geo.city,
          region: geo.region,
          lastLoginAt: now,
          lastIp: geo.ip,
          lastCountry: geo.country,
          lastCity: geo.city,
          loginCount: 1,
        });
      } catch (e) {
        if ((e as { code?: number }).code === 11000) throw deviceMismatch();
        throw e;
      }
      await audit(String(user._id), "device_bound", "Device", user._id, {
        meta: { country: geo.country, city: geo.city },
      }, req);
    } else if (!presented || hashToken(presented) !== active.tokenHash) {
      await audit(String(user._id), "device_rejected", "Device", user._id, {
        meta: { userAgent: req.headers.get("user-agent"), country: geo.country, city: geo.city },
      }, req);
      throw deviceMismatch();
    } else {
      await Device.updateOne(
        { _id: active._id },
        {
          $set: { lastLoginAt: now, lastIp: geo.ip, lastCountry: geo.country, lastCity: geo.city },
          $inc: { loginCount: 1 },
        }
      );
    }
  }

  user.failedAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = now;
  await user.save();

  const res = NextResponse.json({
    user: { id: user._id, name: user.name, username: user.username, role: user.role, permissions: user.permissions },
  });
  res.cookies.set(SESSION_COOKIE, await signSession(String(user._id), user.role), { ...cookieBase, maxAge: SESSION_TTL_SEC });
  if (newDeviceToken) res.cookies.set(DEVICE_COOKIE, newDeviceToken, { ...cookieBase, maxAge: DEVICE_TTL_SEC });
  await audit(String(user._id), "login", "User", user._id, {
    meta: { role: user.role, country: geo.country, city: geo.city },
  }, req);
  return res;
});