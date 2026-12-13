// src/lib/userAgent.ts  (جديد)
export interface DeviceInfo {
  browser: string;
  os: string;
  type: "mobile" | "tablet" | "desktop";
  model?: string;
  label: string;
}

export function parseUserAgent(ua?: string | null): DeviceInfo {
  if (!ua) return { browser: "—", os: "—", type: "desktop", label: "—" };

  let browser = "Unknown";
  let m: RegExpMatchArray | null;
  if ((m = ua.match(/Edg(?:e|A|iOS)?\/([\d.]+)/))) browser = `Edge ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/OPR\/([\d.]+)/))) browser = `Opera ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/SamsungBrowser\/([\d.]+)/))) browser = `Samsung Internet ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/))) browser = `Chrome ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/))) browser = `Firefox ${m[1].split(".")[0]}`;
  else if ((m = ua.match(/Version\/([\d.]+).*Safari/))) browser = `Safari ${m[1].split(".")[0]}`;

  let os = "Unknown";
  let model: string | undefined;
  if ((m = ua.match(/Android ([\d.]+)/))) {
    os = `Android ${m[1]}`;
    const mm = ua.match(/Android [\d.]+; ([^;)]+)/);
    if (mm && mm[1] && mm[1].trim() !== "K") model = mm[1].replace(/ Build.*/, "").trim();
  } else if ((m = ua.match(/iPhone OS ([\d_]+)/))) {
    os = `iOS ${m[1].replace(/_/g, ".")}`;
    model = "iPhone";
  } else if ((m = ua.match(/CPU OS ([\d_]+)/)) && /iPad/.test(ua)) {
    os = `iPadOS ${m[1].replace(/_/g, ".")}`;
    model = "iPad";
  } else if (/Windows NT 10/.test(ua)) os = "Windows 10/11";
  else if (/Windows NT/.test(ua)) os = "Windows";
  else if ((m = ua.match(/Mac OS X ([\d_]+)/))) os = `macOS ${m[1].replace(/_/g, ".")}`;
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Linux/.test(ua)) os = "Linux";

  const type: DeviceInfo["type"] = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))
    ? "tablet"
    : /Mobi|iPhone|Android/.test(ua)
      ? "mobile"
      : "desktop";

  return { browser, os, type, model, label: `${browser} · ${model ? `${model} · ` : ""}${os}` };
}