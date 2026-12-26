// src/lib/route.ts  (استبدال) — التغيير الوحيد: رسالة DEVICE_MISMATCH
import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { connectDB } from "./db";
import { SESSION_COOKIE, DEVICE_COOKIE, verifySession, hashToken } from "./auth";
import { isSuperAdminUser, type Role } from "./roles";
import { User, Device } from "@/models/people";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  username: string;
  permissions: string[];
  isSuperAdmin: boolean;
}

export interface RouteOptions {
  superAdmin?: boolean;
}

export type Params = Record<string, string>;
type RouteContextArg = { params: Promise<Params> };
type AuthedHandler = (req: NextRequest, ctx: { user: AuthUser; params: Params }) => Promise<Response>;
type PublicHandler = (req: NextRequest, ctx: { params: Params }) => Promise<Response>;

export const oid = z.string().regex(/^[a-f\d]{24}$/i, "معرّف غير صالح");

export const safeUrl = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine(
    (v) => {
      if (v.startsWith("/api/uploads/")) {
        const key = v.slice("/api/uploads/".length);
        return /^(image|video|document)_[a-f0-9-]{36}\.[a-z0-9]{2,5}$/.test(key);
      }
      try {
        const u = new URL(v);
        return u.protocol === "http:" || u.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "رابط غير صالح" }
  );

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

export function clientIp(req: NextRequest) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export async function body<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "JSON غير صالح");
  }
  return schema.parse(json);
}

export async function optionalBody<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.infer<T>> {
  const raw = await req.text();
  if (!raw.trim()) return schema.parse({});
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "JSON غير صالح");
  }
  return schema.parse(json);
}

export function query<T extends z.ZodType>(req: NextRequest, schema: T): z.infer<T> {
  const entries = Array.from(req.nextUrl.searchParams.entries()).filter(([, v]) => v !== "");
  return schema.parse(Object.fromEntries(entries));
}

export function paramId(params: Params, key = "id") {
  const r = oid.safeParse(params[key]);
  if (!r.success) throw new HttpError(400, "معرّف غير صالح");
  return r.data;
}

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function checkOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients

  const allowed = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowed.includes(origin)) return;

  let originHost: string;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    originHost = parsed.host;
  } catch {
    throw new HttpError(403, "Origin not allowed", "BAD_ORIGIN");
  }

  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? req.headers.get("host");
  if (!host || originHost !== host) {
    throw new HttpError(403, "Origin not allowed", "BAD_ORIGIN");
  }
}

function toResponse(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  if (e instanceof ZodError) {
    return NextResponse.json({ error: "بيانات غير صحيحة", code: "VALIDATION", issues: z.flattenError(e) }, { status: 400 });
  }
  const err = e as { code?: number; name?: string };
  if (err?.code === 11000) return NextResponse.json({ error: "البيان ده موجود قبل كده", code: "DUPLICATE" }, { status: 409 });
  if (err?.name === "CastError") return NextResponse.json({ error: "معرّف غير صالح", code: "BAD_ID" }, { status: 400 });
  if (err?.name === "ValidationError") return NextResponse.json({ error: "بيانات غير صحيحة", code: "VALIDATION" }, { status: 400 });
  console.error(e);
  return NextResponse.json({ error: "حصل خطأ في السيرفر", code: "INTERNAL" }, { status: 500 });
}

export function publicRoute(handler: PublicHandler) {
  return async (req: NextRequest, routeCtx: RouteContextArg) => {
    try {
      checkOrigin(req);
      await connectDB();
      const params = routeCtx?.params ? await routeCtx.params : {};
      return await handler(req, { params });
    } catch (e) {
      return toResponse(e);
    }
  };
}

async function authenticate(req: NextRequest, roles: readonly Role[] | "any"): Promise<AuthUser> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session) throw new HttpError(401, "لازم تسجل دخول", "UNAUTHENTICATED");

  const u = await User.findById(session.sub).lean();
  if (!u || u.status !== "active") throw new HttpError(401, "الحساب غير متاح", "UNAUTHENTICATED");
  if (roles !== "any" && !roles.includes(u.role)) throw new HttpError(403, "مش مسموح لك بالعملية دي", "FORBIDDEN");

  if (u.role === "student") {
    // Account is bound to ONE device: the secret device cookie must match the active binding.
    const presented = req.cookies.get(DEVICE_COOKIE)?.value;
    const active = presented
      ? await Device.exists({ user: u._id, tokenHash: hashToken(presented), status: "active" })
      : null;
    if (!active) {
      throw new HttpError(403, "الحساب ده مرتبط بجهاز تاني.", "DEVICE_MISMATCH");
    }
  }
  return {
    id: String(u._id),
    role: u.role,
    name: u.name,
    username: u.username,
    permissions: u.permissions ?? [],
    isSuperAdmin: isSuperAdminUser(u),
  };
}

export function route(roles: readonly Role[] | "any", handler: AuthedHandler, options?: RouteOptions) {
  return async (req: NextRequest, routeCtx: RouteContextArg) => {
    try {
      checkOrigin(req);
      await connectDB();
      const user = await authenticate(req, roles);
      if (options?.superAdmin && !user.isSuperAdmin) {
        throw new HttpError(403, "الصفحة دي متاحة للمديرين المخصصين فقط", "SUPER_ADMIN_ONLY");
      }
      const params = routeCtx?.params ? await routeCtx.params : {};
      return await handler(req, { user, params });
    } catch (e) {
      return toResponse(e);
    }
  };
}