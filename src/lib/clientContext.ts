// src/lib/clientContext.ts — بيجمع اللوكيشن الحقيقي + بيانات الجهاز من المتصفح
import type { ClientContext } from "@/lib/geo";

function getPosition(): Promise<Pick<ClientContext, "geo" | "geoError">> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return resolve({ geoError: "unsupported" });
    if (!window.isSecureContext) return resolve({ geoError: "insecure" });
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          geo: {
            lat: Number(p.coords.latitude.toFixed(5)),
            lng: Number(p.coords.longitude.toFixed(5)),
            accuracy: Math.round(p.coords.accuracy),
          },
        }),
      (e) => resolve({ geoError: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  });
}

async function getDevice(): Promise<NonNullable<ClientContext["device"]>> {
  const base = {
    screenW: window.screen.width,
    screenH: window.screen.height,
    dpr: window.devicePixelRatio,
    touch: navigator.maxTouchPoints,
  };
  // Chromium بس (أندرويد/كروم). الآيفون مش بيدعمها فبنعتمد على أبعاد الشاشة في السيرفر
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