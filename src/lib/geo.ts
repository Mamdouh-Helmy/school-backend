// src/lib/geo.ts  (جديد)
import type { NextRequest } from "next/server";
import { clientIp } from "./route";

export interface GeoInfo {
  ip: string;
  country?: string;
  city?: string;
  region?: string;
}

function isPrivateIp(raw: string): boolean {
  if (!raw || raw === "unknown") return true;
  const ip = raw.startsWith("::ffff:") ? raw.slice(7) : raw;
  if (ip === "::1" || /^(fc|fd|fe80)/i.test(ip)) return true;
  return /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

const cache = new Map<string, { at: number; geo: Omit<GeoInfo, "ip"> }>();
const TTL = 24 * 3600_000;

function decode(v: string | null): string | undefined {
  if (!v) return undefined;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/**
 * Best-effort location: hosting headers first (Vercel / Cloudflare), then a short IP lookup.
 * Never throws and never blocks longer than ~2s. Location from an IP is approximate (city level at best).
 */
export async function getGeo(req: NextRequest): Promise<GeoInfo> {
  const ip = clientIp(req);

  const hCountry = req.headers.get("x-vercel-ip-country") || req.headers.get("cf-ipcountry") || undefined;
  const hCity = decode(req.headers.get("x-vercel-ip-city")) || decode(req.headers.get("cf-ipcity"));
  const hRegion = decode(req.headers.get("x-vercel-ip-country-region"));
  if (hCountry || hCity) {
    return { ip, country: hCountry && hCountry !== "XX" ? hCountry : undefined, city: hCity, region: hRegion };
  }

  if (isPrivateIp(ip) || process.env.GEO_LOOKUP === "off") return { ip };

  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < TTL) return { ip, ...hit.geo };

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,region,city`, {
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    const j = (await res.json()) as { success?: boolean; country?: string; region?: string; city?: string };
    if (j?.success) {
      const geo = { country: j.country, region: j.region, city: j.city };
      cache.set(ip, { at: Date.now(), geo });
      return { ip, ...geo };
    }
  } catch {
    // ignore: location is optional
  }
  return { ip };
}