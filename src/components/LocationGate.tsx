"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MapPin, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { getGeoPermission, requestLocation, type GeoPermission } from "@/lib/clientContext";

function steps(ar: boolean) {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/iPhone|iPad/.test(ua)) {
    return ar
      ? "إعدادات الآيفون ← Safari ← الموقع ← اختار «سؤال» أو «سماح». أو من زرار aA في شريط العنوان ← إعدادات الموقع ← سماح."
      : "iPhone Settings → Safari → Location → Ask or Allow. Or tap aA in the address bar → Website Settings → Location → Allow.";
  }
  if (/Android/.test(ua)) {
    return ar
      ? "اضغط على أيقونة القفل أو الإعدادات جنب الرابط ← الأذونات ← الموقع ← سماح، وبعدين اعمل تحديث للصفحة."
      : "Tap the lock/settings icon next to the address → Permissions → Location → Allow, then reload.";
  }
  return ar
    ? "اضغط على القفل 🔒 جنب الرابط ← إعدادات الموقع ← الموقع ← سماح، وبعدين اعمل تحديث للصفحة."
    : "Click the lock 🔒 next to the address → Site settings → Location → Allow, then reload.";
}

export function LocationGate() {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const pathname = usePathname();
  // الموقع مطلوب في صفحة الدخول والبوابات بس، مش في الصفحة العامة
  const needsLocation = pathname === "/login" || pathname.startsWith("/portal");
  const [state, setState] = useState<GeoPermission | "ok" | "checking">("checking");
  const [hidden, setHidden] = useState(false);

  const ask = useCallback(async () => {
    const r = await requestLocation();
    if (r.geo) return setState("ok");
    setState(r.geoError === "denied" ? "denied" : r.geoError === "insecure" ? "insecure" : "prompt");
  }, []);

  useEffect(() => {
    if (!needsLocation) return;
    let active = true;
    (async () => {
      const p = await getGeoPermission();
      if (!active) return;
      if (p === "granted") {
        await ask(); // بيجيب الموقع بصمت من غير popup
      } else if (p === "prompt") {
        setState("prompt");
        void ask(); // بيظهر popup الإذن أول ما يدخل صفحة محتاجة الموقع
      } else {
        setState(p);
      }
    })();
    return () => {
      active = false;
    };
  }, [ask, needsLocation]);

  if (!needsLocation || hidden || state === "ok" || state === "checking" || state === "unsupported") return null;

  const denied = state === "denied";
  const insecure = state === "insecure";

  return (
    <div
      role="alert"
      dir={ar ? "rtl" : "ltr"}
      style={{
        position: "fixed", insetInline: 12, bottom: 12, zIndex: 9999, maxWidth: 520, marginInline: "auto",
        background: "#fff", border: "1px solid #f59e0b", borderRadius: 14, padding: "0.85rem 1rem",
        boxShadow: "0 8px 30px rgba(0,0,0,.18)", display: "grid", gap: "0.5rem", fontSize: "0.85rem",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <strong style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <MapPin size={16} />
          {insecure
            ? ar ? "الموقع محتاج اتصال آمن (HTTPS)" : "Location needs a secure (HTTPS) connection"
            : denied
              ? ar ? "إذن الموقع مقفول" : "Location permission is blocked"
              : ar ? "محتاجين موقعك لأمان الحساب" : "We need your location for account security"}
        </strong>
        <button type="button" onClick={() => setHidden(true)} aria-label="close" style={{ border: 0, background: "none", cursor: "pointer" }}>
          <X size={16} />
        </button>
      </div>

      {!insecure && (
        <p style={{ margin: 0, color: "#555" }}>
          {denied
            ? steps(ar)
            : ar
              ? "اضغط «سماح» لما المتصفح يسألك. بنسجّل الموقع لأمان الحساب فقط."
              : "Tap “Allow” when your browser asks. Your location is recorded for account security only."}
        </p>
      )}

      {!insecure && (
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn-pill-blue" onClick={() => void ask()}>
            {ar ? (denied ? "جرّب تاني" : "السماح بالموقع") : denied ? "Try again" : "Allow location"}
          </button>
          {denied && (
            <button type="button" className="btn-outline" onClick={() => window.location.reload()}>
              {ar ? "تحديث الصفحة" : "Reload"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}