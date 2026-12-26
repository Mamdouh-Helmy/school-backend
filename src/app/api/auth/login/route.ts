// src/app/api/auth/login/route.ts  (استبدال) — رسالة الجهاز + IP + لوكيشن GPS + موديل الجهاز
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
import { clientContextSchema, resolveLocation, type ClientContext } from "@/lib/geo";
import { parseUserAgent } from "@/lib/userAgent";
import { isSuperAdminUser } from "@/lib/roles";

const schema = z.object({ username: z.string().min(1).max(100), password: z.string().min(1).max(200) });

const CLIENT_CTX_COOKIE = "cc";

// Frontend shows the localized (AR/EN) text based on the DEVICE_MISMATCH code.
const deviceMismatch = () => new HttpError(403, "الحساب ده مرتبط بجهاز تاني.", "DEVICE_MISMATCH");

/** بيقرا بيانات المتصفح (GPS + الشاشة + Client Hints) من الكوكي. أي مشكلة = نتجاهلها واللوجين يكمّل */
function readClientContext(raw: string | undefined): ClientContext | null {
  if (!raw || raw.length > 1500) return null;
  try {
    const parsed = clientContextSchema.safeParse(JSON.parse(decodeURIComponent(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const POST = publicRoute(async (req) => {
  rateLimit(`login:${clientIp(req)}`, 10, 60_000);
  const { username, password } = await body(req, schema);
  const client = readClientContext(req.cookies.get(CLIENT_CTX_COOKIE)?.value);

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

  // Location + device model are resolved only after the password is verified (never for failed attempts).
  const loc = await resolveLocation(req, client);
  const ua = req.headers.get("user-agent");
  const info = parseUserAgent(ua, client?.device);
  const dev = client?.device;
  const screen = dev?.screenW && dev?.screenH ? `${dev.screenW}x${dev.screenH}@${Math.round(dev.dpr ?? 1)}` : undefined;
  const now = new Date();

  const geoMeta = {
    country: loc.country,
    city: loc.city,
    geoSource: loc.source,
    lat: loc.lat,
    lng: loc.lng,
    accuracy: loc.accuracy,
    geoError: client?.geoError ?? undefined,
    deviceModel: info.model,
  };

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
          userAgent: ua ?? undefined,

          deviceModel: info.model,
          deviceModelApprox: info.modelApprox,
          screen,

          ip: loc.ip,
          country: loc.country,
          city: loc.city,
          region: loc.region,
          lat: loc.lat,
          lng: loc.lng,
          accuracy: loc.accuracy,
          geoSource: loc.source,

          lastLoginAt: now,
          lastIp: loc.ip,
          lastCountry: loc.country,
          lastCity: loc.city,
          lastRegion: loc.region,
          lastLat: loc.lat,
          lastLng: loc.lng,
          lastAccuracy: loc.accuracy,
          lastGeoSource: loc.source,
          loginCount: 1,
        });
      } catch (e) {
        if ((e as { code?: number }).code === 11000) throw deviceMismatch();
        throw e;
      }
      await audit(String(user._id), "device_bound", "Device", user._id, { meta: geoMeta }, req);
    } else if (!presented || hashToken(presented) !== active.tokenHash) {
      await audit(String(user._id), "device_rejected", "Device", user._id, {
        meta: { userAgent: ua, ...geoMeta },
      }, req);
      throw deviceMismatch();
    } else {
      await Device.updateOne(
        { _id: active._id },
        {
          $set: {
            lastLoginAt: now,
            lastIp: loc.ip,
            lastCountry: loc.country,
            lastCity: loc.city,
            lastRegion: loc.region,
            lastLat: loc.lat,
            lastLng: loc.lng,
            lastAccuracy: loc.accuracy,
            lastGeoSource: loc.source,
            // الموديل بيتحدّث لو اتعرف (مثلاً أول مرة يوافق على Client Hints)
            ...(info.model && { deviceModel: info.model, deviceModelApprox: !!info.modelApprox }),
            ...(screen && { screen }),
          },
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
    user: {
      id: user._id,
      name: user.name,
      username: user.username,
      role: user.role,
      permissions: user.permissions,
      isSuperAdmin: isSuperAdminUser(user),
    },
  });
  res.cookies.set(SESSION_COOKIE, await signSession(String(user._id), user.role), { ...cookieBase, maxAge: SESSION_TTL_SEC });
  if (newDeviceToken) res.cookies.set(DEVICE_COOKIE, newDeviceToken, { ...cookieBase, maxAge: DEVICE_TTL_SEC });
  // كوكي بيانات المتصفح اتستهلكت، نمسحها
  res.cookies.set(CLIENT_CTX_COOKIE, "", { path: "/api/auth/login", maxAge: 0 });
  await audit(String(user._id), "login", "User", user._id, {
    meta: { role: user.role, ...geoMeta },
  }, req);
  return res;
});