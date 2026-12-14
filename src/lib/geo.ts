/* eslint-disable @typescript-eslint/no-explicit-any */
// src/lib/geo.ts — تحديد اللوكيشن: GPS (الأدق) ← هيدرز الاستضافة ← IP lookup
import type { NextRequest } from "next/server";
import { z } from "zod";

export const clientContextSchema = z.object({
  geo: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracy: z.number().min(0).max(1_000_000).optional(),
    })
    .nullish(),
  geoError: z.enum(["denied", "unavailable", "timeout", "unsupported", "insecure"]).nullish(),
  device: z
    .object({
      model: z.string().max(80).optional(),
      platform: z.string().max(40).optional(),
      platformVersion: z.string().max(40).optional(),
      screenW: z.number().int().min(0).max(10000).optional(),
      screenH: z.number().int().min(0).max(10000).optional(),
      dpr: z.number().min(0).max(10).optional(),
      touch: z.number().int().min(0).max(50).optional(),
    })
    .nullish(),
});
export type ClientContext = z.infer<typeof clientContextSchema>;

export interface LocationInfo {
  ip: string;
  country?: string;
  city?: string;
  region?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  /** gps = من المتصفح (دقيق) · header/ip = تقريبي من الـ IP · none = مش متاح */
  source: "gps" | "header" | "ip" | "none";
}

/* ------------------------------ IP helpers ------------------------------ */

export function normalizeIp(raw?: string | null): string {
  if (!raw) return "";
  let ip = raw.trim();
  if (ip.startsWith("[")) ip = ip.slice(1, ip.indexOf("]"));
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) ip = ip.split(":")[0];
  return ip.replace(/^::ffff:/i, "");
}

export function isPublicIp(ip: string): boolean {
  if (!ip || ip === "unknown") return false;
  if (ip.includes(":")) return !/^(::1|fc|fd|fe80)/i.test(ip);
  const [a, b] = ip.split(".").map(Number);
  if ([a, b].some(Number.isNaN)) return false;
  if (a === 10 || a === 127 || a === 0) return false;
  if (a === 192 && b === 168) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 169 && b === 254) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
  return true;
}

/** أول IP عام في سلسلة x-forwarded-for (مش أول عنصر وخلاص) */
export function publicClientIp(req: NextRequest): string {
  const chain = [
    ...(req.headers.get("x-forwarded-for")?.split(",") ?? []),
    req.headers.get("x-real-ip") ?? "",
    req.headers.get("cf-connecting-ip") ?? "",
  ]
    .map(normalizeIp)
    .filter(Boolean);
  return chain.find(isPublicIp) ?? chain[0] ?? "unknown";
}

/* ----------------------------- lookups ----------------------------- */

async function getJson(url: string, headers?: Record<string, string>): Promise<any | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3000), cache: "no-store", headers });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

type Place = { country?: string; city?: string; region?: string; lat?: number; lng?: number };
const ipCache = new Map<string, { at: number; v: Place | null }>();
const TTL = 6 * 3600_000;

async function lookupIp(ip: string): Promise<Place | null> {
  if (!isPublicIp(ip)) return null;
  const hit = ipCache.get(ip);
  if (hit && Date.now() - hit.at < TTL) return hit.v;

  let v: Place | null = null;
  const a = await getJson(`https://ipwho.is/${encodeURIComponent(ip)}`);
  if (a?.success) v = { country: a.country, city: a.city, region: a.region, lat: a.latitude, lng: a.longitude };
  else {
    const b = await getJson(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
    if (b && !b.error) v = { country: b.country_name, city: b.city, region: b.region, lat: b.latitude, lng: b.longitude };
  }
  if (ipCache.size > 2000) ipCache.clear();
  ipCache.set(ip, { at: Date.now(), v });
  return v;
}

function fromHostHeaders(req: NextRequest): Place | null {
  const dec = (s: string | null) => {
    if (!s) return undefined;
    try { return decodeURIComponent(s); } catch { return s; }
  };
  const country = dec(req.headers.get("x-vercel-ip-country")) ?? dec(req.headers.get("cf-ipcountry"));
  const city = dec(req.headers.get("x-vercel-ip-city")) ?? dec(req.headers.get("cf-ipcity"));
  const region = dec(req.headers.get("x-vercel-ip-country-region"));
  if (!country && !city) return null;
  return { country: country === "XX" ? undefined : country, city, region };
}

/** إحداثيات → اسم مدينة/دولة (OpenStreetMap). لو فشل بنحتفظ بالإحداثيات برضو */
async function reverseGeocode(lat: number, lng: number): Promise<Place> {
  const j = await getJson(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&accept-language=ar&lat=${lat}&lon=${lng}`,
    { "User-Agent": "CodeSchool-School-Portal/1.0" }
  );
  const a = j?.address;
  if (!a) return {};
  return {
    country: a.country,
    region: a.state ?? a.governorate,
    city: a.city ?? a.town ?? a.village ?? a.suburb ?? a.city_district ?? a.county,
  };
}

/* ------------------------------ main ------------------------------ */

export async function resolveLocation(req: NextRequest, client?: ClientContext | null): Promise<LocationInfo> {
  const ip = publicClientIp(req);

  if (client?.geo) {
    const { lat, lng, accuracy } = client.geo;
    const p = await reverseGeocode(lat, lng);
    return { ip, ...p, lat, lng, accuracy, source: "gps" };
  }

  const h = fromHostHeaders(req);
  // لو الهيدرز فيها مدينة نكتفي بيها، وإلا نكمّل بالـ IP lookup
  if (h?.city) return { ip, ...h, source: "header" };

  const p = await lookupIp(ip);
  if (p || h) return { ip, ...h, ...p, source: "ip" };

  return { ip, source: "none" };
}