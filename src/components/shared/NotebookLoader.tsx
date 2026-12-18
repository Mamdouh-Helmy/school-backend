"use client";

import { useEffect, useId, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { getLoadingSnapshot, subscribeLoading, type LoadingSnapshot } from "@/lib/loadingBus";

export type NotebookLoaderVariant = "card" | "inline" | "compact";

interface NotebookLoaderProps {
  variant?: NotebookLoaderVariant;
  label?: string;
  sublabel?: string;
  className?: string;
}

/** Animated school notebook sheet + gliding pencil drawing golden ink */
export function NotebookSketchSvg({ size = 86 }: { size?: number }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `nb-ink-${uid}`;

  return (
    <svg
      className="nb-sketch-svg"
      width={size}
      height={size}
      viewBox="0 0 110 100"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffc43c" />
          <stop offset="55%" stopColor="#1b5cff" />
          <stop offset="100%" stopColor="#d94632" />
        </linearGradient>
      </defs>

      {/* Soft paper shadow */}
      <rect x="18" y="18" width="70" height="72" rx="10" fill="#e8e1cc" opacity="0.55" transform="rotate(-3 53 54)" />

      {/* Cream notebook card */}
      <rect x="16" y="14" width="70" height="72" rx="10" fill="#fffdf6" stroke="#07173d" strokeWidth="2.4" />

      {/* Masking tape at top */}
      <rect x="38" y="8" width="26" height="10" rx="2" fill="#ffe47e" stroke="#07173d" strokeWidth="1.5" opacity="0.95" transform="rotate(-2 51 13)" />

      {/* Red notebook margin line */}
      <line x1="29" y1="20" x2="29" y2="80" stroke="#d94632" strokeWidth="1.6" strokeOpacity="0.65" />

      {/* Ruled lines */}
      <line x1="34" y1="32" x2="76" y2="32" stroke="#466ebe" strokeWidth="1.2" strokeOpacity="0.22" />
      <line x1="34" y1="45" x2="76" y2="45" stroke="#466ebe" strokeWidth="1.2" strokeOpacity="0.22" />
      <line x1="34" y1="58" x2="76" y2="58" stroke="#466ebe" strokeWidth="1.2" strokeOpacity="0.22" />
      <line x1="34" y1="71" x2="76" y2="71" stroke="#466ebe" strokeWidth="1.2" strokeOpacity="0.22" />

      {/* Animated writing ink squiggle */}
      <path
        className="nb-sketch-ink"
        d="M35 43 C42 38, 48 48, 55 43 C61 38, 67 47, 74 42"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        className="nb-sketch-ink-2"
        d="M35 56 C44 52, 52 60, 62 55 C66 53, 70 57, 74 55"
        stroke="#ffc43c"
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />

      {/* Twinkling school sparkles */}
      <g className="nb-spark nb-spark-1">
        <path d="M92 22 L92 30 M88 26 L96 26" stroke="#1b5cff" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <g className="nb-spark nb-spark-2">
        <circle cx="11" cy="38" r="3" fill="#ffc43c" stroke="#07173d" strokeWidth="1.4" />
      </g>
      <g className="nb-spark nb-spark-3">
        <circle cx="95" cy="68" r="2.6" fill="#d94632" />
      </g>

      {/* Gliding school pencil */}
      <g className="nb-pencil">
        <g transform="translate(64 25) rotate(-32)">
          {/* Eraser */}
          <rect x="-5" y="-22" width="10" height="7" rx="2" fill="#ffd9e4" stroke="#07173d" strokeWidth="1.8" />
          {/* Metal ferrule */}
          <rect x="-5" y="-16" width="10" height="4" fill="#dbe8ff" stroke="#07173d" strokeWidth="1.6" />
          {/* Yellow body */}
          <rect x="-5" y="-12" width="10" height="22" fill="#ffc43c" stroke="#07173d" strokeWidth="1.8" />
          <line x1="-1.5" y1="-11" x2="-1.5" y2="9" stroke="#f59e0b" strokeWidth="1.3" />
          {/* Wood cone + graphite tip */}
          <polygon points="-5,10 5,10 0,20" fill="#f6e7c8" stroke="#07173d" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="-2,16 2,16 0,20" fill="#07173d" />
        </g>
      </g>
    </svg>
  );
}

/** Compact animated writing pencil for pills & inline banners */
export function NotebookMiniPencilSvg({ size = 24 }: { size?: number }) {
  return (
    <svg
      className="nb-mini-svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        className="nb-mini-wave"
        d="M4 26 Q10 22 16 26 T28 26"
        stroke="#ffc43c"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <g className="nb-mini-pencil">
        <g transform="translate(16 14) rotate(36)">
          <rect x="-3" y="-10" width="6" height="4" rx="1" fill="#ffd9e4" stroke="#07173d" strokeWidth="1.5" />
          <rect x="-3" y="-6" width="6" height="12" fill="#ffc43c" stroke="#07173d" strokeWidth="1.5" />
          <polygon points="-3,6 3,6 0,11.5" fill="#f6e7c8" stroke="#07173d" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="-1.2,9.2 1.2,9.2 0,11.5" fill="#07173d" />
        </g>
      </g>
    </svg>
  );
}

export function NotebookLoader({
  variant = "card",
  label,
  sublabel,
  className = "",
}: NotebookLoaderProps) {
  const { lang } = useLanguage();
  const ar = lang === "ar";

  const title = label || (ar ? "جاري تجهيز البيانات..." : "Preparing your data...");
  const hint = sublabel || (ar ? "لحظات ويكون كل شيء جاهز" : "Everything will be ready in a moment");

  if (variant === "compact") {
    return (
      <span className={`nb-loader-compact ${className}`} role="status" aria-live="polite">
        <NotebookMiniPencilSvg size={20} />
        <span>{title}</span>
      </span>
    );
  }

  if (variant === "inline") {
    return (
      <div className={`nb-loader-inline ${className}`} role="status" aria-live="polite">
        <div className="nb-loader-inline-ico">
          <NotebookMiniPencilSvg size={26} />
        </div>
        <div className="nb-loader-inline-text">
          <strong>{title}</strong>
          {sublabel && <small>{sublabel}</small>}
        </div>
        <span className="nb-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
    );
  }

  return (
    <div className={`nb-loader-card ${className}`} role="status" aria-live="polite">
      <span className="nb-tape" aria-hidden="true" />
      <NotebookSketchSvg size={92} />
      <strong className="nb-loader-title">{title}</strong>
      <small className="nb-loader-sub">{hint}</small>
      <div className="nb-ink-bar" aria-hidden="true">
        <i />
      </div>
    </div>
  );
}

/** Pastel taped sticky-note skeleton cards replacing dull grey blocks */
export function NotebookSkeletonGrid({
  count = 6,
  compact = false,
}: {
  count?: number;
  compact?: boolean;
}) {
  return (
    <div className={`nb-skel-grid ${compact ? "is-compact" : ""}`} aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div className="nb-skel-card" key={i}>
          <span className="nb-skel-tape" aria-hidden="true" />
          <span className="nb-skel-line is-short" aria-hidden="true" />
          <span className="nb-skel-line is-lg" aria-hidden="true" />
          <span className="nb-skel-line is-mid" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

/** Global loading HUD rendered once inside PortalShell */
export function GlobalDashboardLoader() {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [snap, setSnap] = useState<LoadingSnapshot>(() => getLoadingSnapshot());

  useEffect(() => subscribeLoading(setSnap), []);

  if (!snap.active) return null;

  const isAction = snap.kind === "action";
  const defaultFetchLabel = ar ? "جاري تحميل البيانات..." : "Loading data...";
  const defaultActionLabel = ar ? "جاري حفظ التغييرات..." : "Saving changes...";
  const label = snap.label || (isAction ? defaultActionLabel : defaultFetchLabel);

  return (
    <>
      <div className="nx-top-ribbon" aria-hidden="true">
        <i />
      </div>

      {!isAction && (
        <div className="nx-float-pill" role="status" aria-live="polite">
          <span className="nx-float-tape" aria-hidden="true" />
          <NotebookMiniPencilSvg size={22} />
          <span className="nx-float-label">{label}</span>
          <span className="nb-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
      )}

      {isAction && (
        <div className="nx-action-backdrop" role="status" aria-live="assertive">
          <div className="nx-action-card">
            <span className="nb-tape" aria-hidden="true" />
            <NotebookSketchSvg size={98} />
            <strong className="nb-loader-title">{label}</strong>
            <small className="nb-loader-sub">
              {ar ? "بنجهّز طلبك دلوقتي..." : "Working on your request..."}
            </small>
            <div className="nb-ink-bar" aria-hidden="true">
              <i />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
