/* eslint-disable @typescript-eslint/no-explicit-any */
// src/lib/clientContext.ts — اللوكيشن بيتطلب أول ما الزائر يدخل الموقع ويتخزن، واللوجين بيستخدمه
import type { ClientContext } from "@/lib/geo";

const CACHE_KEY = "geo_cache_v1";
const MAX_AGE_MS = 10 * 60_000;

export type GeoPermission = "granted" | "prompt" | "denied" | "unsupported" | "insecure";
type GeoResult = Pick<ClientContext, "geo" | "geoError">;

export async function getGeoPermission(): Promise<GeoPermission> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return "unsupported";
  if (!window.isSecureContext) return "insecure";
  try {
    const s = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    if (s) return s.state as GeoPermission;
  } catch {
    /* Safari القديم */
  }
  return "prompt";
}

function readCache(): NonNullable<ClientContext["geo"]> | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { at, geo } = JSON.parse(raw);
    return Date.now() - at < MAX_AGE_MS ? geo : null;
  } catch {
    return null;
  }
}

function writeCache(geo: NonNullable<ClientContext["geo"]>) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), geo }));
  } catch {
    /* ignore */
  }
}

/** بيطلب الموقع من المتصفح (هيظهر popup الإذن لو لسه متسألش) */
export function requestLocation(): Promise<GeoResult> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return resolve({ geoError: "unsupported" });
    if (!window.isSecureContext) return resolve({ geoError: "insecure" });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const geo = {
          lat: Number(p.coords.latitude.toFixed(5)),
          lng: Number(p.coords.longitude.toFixed(5)),
          accuracy: Math.round(p.coords.accuracy),
        };
        writeCache(geo);
        resolve({ geo });
      },
      (e) => resolve({ geoError: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 }
    );
  });
}

async function getPosition(): Promise<GeoResult> {
  const cached = readCache();
  if (cached) return { geo: cached };
  return requestLocation();
}

async function getDevice(): Promise<NonNullable<ClientContext["device"]>> {
  const base = {
    screenW: window.screen.width,
    screenH: window.screen.height,
    dpr: window.devicePixelRatio,
    touch: navigator.maxTouchPoints,
  };
  const uad = (navigator as any).userAgentData;
  if (uad?.getHighEntropyValues) {
    try {
      const h = await uad.getHighEntropyValues(["model", "platformVersion"]);
      return { ...base, model: h.model || undefined, platform: h.platform, platformVersion: h.platformVersion };
    } catch {
      /* ignore */
    }
  }
  return base;
}

export async function collectClientContext(): Promise<ClientContext> {
  const [pos, device] = await Promise.all([getPosition(), getDevice()]);
  return { ...pos, device };
}