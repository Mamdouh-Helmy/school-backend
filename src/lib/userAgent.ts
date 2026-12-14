// src/lib/userAgent.ts — يقرا الـ UA + Client Hints + أبعاد الشاشة (للآيفون) + اسم الموديل التسويقي (أندرويد)
import androidModels from "@/data/androidModels.json";

export interface ClientDeviceHints {
  model?: string;
  platform?: string;
  platformVersion?: string;
  screenW?: number;
  screenH?: number;
  dpr?: number;
  touch?: number;
}

export interface DeviceInfo {
  browser: string;
  os: string;
  type: "mobile" | "tablet" | "desktop";
  model?: string;
  /** true لو الموديل تخمين (الآيفون) */
  modelApprox?: boolean;
  label: string;
}

/* ------------------------- Android: كود الموديل ← الاسم التسويقي ------------------------- */

// القاعدة بتتولّد من CSV بتاع جوجل: node scripts/build-android-models.mjs supported_devices.csv
const MODELS = androidModels as Record<string, string>;

export function friendlyAndroidModel(code?: string): string | undefined {
  if (!code) return undefined;
  const c = code.trim();
  if (!c) return undefined;
  const name = MODELS[c.toUpperCase()];
  return name && name.toLowerCase() !== c.toLowerCase() ? `${name} (${c})` : c;
}

/* ------------------------------- iPhone: تخمين من الشاشة ------------------------------- */

// أبل بتخبّي الموديل. أبعاد الشاشة (points) + DPR بتحدد العيلة بس، مش الموديل بالظبط
const IPHONES: Record<string, string> = {
  "320x568@2": "iPhone SE (1st) / 5s",
  "375x667@2": "iPhone 6 / 7 / 8 / SE (2nd-3rd)",
  "414x736@3": "iPhone 6 Plus / 7 Plus / 8 Plus",
  "375x812@3": "iPhone X / XS / 11 Pro / 12 mini / 13 mini",
  "414x896@2": "iPhone XR / 11",
  "414x896@3": "iPhone XS Max / 11 Pro Max",
  "360x780@3": "iPhone 12 mini / 13 mini",
  "390x844@3": "iPhone 12 / 13 / 14",
  "428x926@3": "iPhone 12 Pro Max / 13 Pro Max / 14 Plus",
  "393x852@3": "iPhone 14 Pro / 15 / 15 Pro / 16",
  "430x932@3": "iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus",
  "402x874@3": "iPhone 16 Pro / 17 Pro",
  "440x956@3": "iPhone 16 Pro Max / 17 Pro Max",
};

function guessIphone(h?: ClientDeviceHints | null): string | undefined {
  if (!h?.screenW || !h?.screenH || !h?.dpr) return undefined;
  const w = Math.min(h.screenW, h.screenH);
  const hh = Math.max(h.screenW, h.screenH);
  return IPHONES[`${w}x${hh}@${Math.round(h.dpr)}`];
}

/* ---------------------------------------- main ---------------------------------------- */

export function parseUserAgent(ua?: string | null, hints?: ClientDeviceHints | null): DeviceInfo {
  if (!ua) return { browser: "—", os: "—", type: "desktop", label: "—" };

  let browser = "Unknown";
  let m: RegExpMatchArray | null;
  if ((m = ua.match(/Edg(?:e|A|iOS)?\/([\d.]+)/))) browser = `Edge ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/OPR\/([\d.]+)/))) browser = `Opera ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/SamsungBrowser\/([\d.]+)/))) browser = `Samsung Internet ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/))) browser = `Chrome ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/))) browser = `Firefox ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/Version\/([\d.]+).*Safari/))) browser = `Safari ${m[1].split(".")[0]}`;

  const iPadDesktopUa = /Macintosh/.test(ua) && (hints?.touch ?? 0) > 1; // iPadOS بيتنكر كـ Mac

  let os = "Unknown";
  let model: string | undefined;
  let modelApprox = false;

  if ((m = ua.match(/Android ([\d.]+)/))) {
    // كروم الحديث بيجمّد الـ UA (Android 10; K) فبنفضّل الـ Client Hints
    os = `Android ${hints?.platformVersion?.replace(/"/g, "").split(".")[0] || m[1]}`;
    const fromUa = ua.match(/Android [\d.]+; ([^;)]+)/)?.[1]?.replace(/ Build.*/, "").trim();
    model = friendlyAndroidModel(hints?.model?.trim() || (fromUa && fromUa !== "K" ? fromUa : undefined));
  } else if ((m = ua.match(/iPhone OS ([\d_]+)/))) {
    os = `iOS ${m[1].replace(/_/g, ".")}`;
    const g = guessIphone(hints);
    model = g ?? "iPhone";
    modelApprox = !!g;
  } else if (iPadDesktopUa || ((m = ua.match(/CPU OS ([\d_]+)/)) && /iPad/.test(ua))) {
    os = m ? `iPadOS ${m[1].replace(/_/g, ".")}` : "iPadOS";
    model = "iPad";
  } else if (/Windows NT 10/.test(ua)) os = "Windows 10/11";
  else if (/Windows NT/.test(ua)) os = "Windows";
  else if ((m = ua.match(/Mac OS X ([\d_]+)/))) os = `macOS ${m[1].replace(/_/g, ".")}`;
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Linux/.test(ua)) os = "Linux";

  const type: DeviceInfo["type"] =
    iPadDesktopUa || /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))
      ? "tablet"
      : /Mobi|iPhone|Android/.test(ua)
        ? "mobile"
        : "desktop";

  return { browser, os, type, model, modelApprox, label: `${browser} · ${model ? `${model} · ` : ""}${os}` };
}