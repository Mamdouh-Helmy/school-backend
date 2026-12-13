import { memo, type ReactNode } from "react";

export type ToolKind =
  | "ruler"
  | "setsquare"
  | "eraser"
  | "compass"
  | "clip"
  | "sharpener"
  | "highlighter"
  | "glue"
  | "magnifier";

const TOOLS: Record<ToolKind, { vb: string; node: ReactNode }> = {
  ruler: {
    vb: "0 0 260 46",
    node: (
      <>
        <rect width="260" height="46" rx="4" fill="#ffd25e" />
        <rect x="0" y="0" width="260" height="6" rx="3" fill="#ffe28a" />
        {Array.from({ length: 27 }).map((_, i) => (
          <line
            key={i}
            x1={10 + i * 9}
            y1="0"
            x2={10 + i * 9}
            y2={i % 5 === 0 ? 20 : 12}
            stroke="#7a5a10"
            strokeWidth="1.4"
          />
        ))}
        <circle cx="236" cy="30" r="5" fill="#fff6d6" stroke="#c9981f" />
      </>
    ),
  },
  setsquare: {
    vb: "0 0 140 140",
    node: (
      <>
        <path
          d="M6 134V10l124 124z M34 112V68l44 44z"
          fill="rgba(120,170,255,.45)"
          stroke="#1849a9"
          strokeWidth="2.5"
          strokeLinejoin="round"
          fillRule="evenodd"
        />
        {Array.from({ length: 6 }).map((_, i) => (
          <line
            key={i}
            x1="6"
            y1={30 + i * 18}
            x2={i % 2 ? 16 : 22}
            y2={30 + i * 18}
            stroke="#1849a9"
            strokeWidth="1.5"
          />
        ))}
      </>
    ),
  },
  eraser: {
    vb: "0 0 120 60",
    node: (
      <>
        <rect x="2" y="4" width="116" height="52" rx="9" fill="#fffdf6" stroke="#e0d5bb" strokeWidth="2" />
        <rect x="38" y="2" width="46" height="56" fill="#1849a9" />
        <rect x="46" y="20" width="30" height="3" rx="1.5" fill="#ffc83d" />
        <rect x="46" y="30" width="22" height="3" rx="1.5" fill="#fff" opacity=".7" />
        <path d="M118 30a9 9 0 0 1-9 26h-6V4h6a9 9 0 0 1 9 26z" fill="#f4a0a0" opacity=".85" />
      </>
    ),
  },
  compass: {
    vb: "0 0 120 170",
    node: (
      <>
        <rect x="53" y="0" width="14" height="14" rx="4" fill="#8e96a6" />
        <path d="M60 24L24 142" stroke="#aeb6c4" strokeWidth="9" strokeLinecap="round" />
        <path d="M24 142l-3 20" stroke="#333b4d" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 24L96 142" stroke="#aeb6c4" strokeWidth="9" strokeLinecap="round" />
        <path d="M90 124h12l-6 28z" fill="#f1d2a6" />
        <path d="M94 146h4l-2 8z" fill="#0a2259" />
        <circle cx="60" cy="20" r="10" fill="#0a2259" />
        <circle cx="60" cy="20" r="3.5" fill="#ffc83d" />
      </>
    ),
  },
  clip: {
    vb: "0 0 34 92",
    node: (
      <path
        d="M26 16V68a12 12 0 0 1-24 0V20a8 8 0 0 1 16 0V60"
        fill="none"
        stroke="#8e96a6"
        strokeWidth="4"
        strokeLinecap="round"
      />
    ),
  },
  sharpener: {
    vb: "0 0 72 52",
    node: (
      <>
        <path d="M4 10L66 4v42L4 42z" fill="#ef6a5a" />
        <path d="M4 10L66 4v8L4 18z" fill="#f58b7e" />
        <circle cx="24" cy="27" r="8" fill="#07173d" />
        <rect x="40" y="18" width="20" height="14" rx="2" fill="#c9c9c9" />
        <circle cx="46" cy="25" r="1.8" fill="#8e96a6" />
      </>
    ),
  },
  highlighter: {
    vb: "0 0 200 36",
    node: (
      <>
        <rect x="0" y="1" width="54" height="34" rx="7" fill="#0a2259" />
        <rect x="8" y="12" width="40" height="5" rx="2.5" fill="#1b5cff" />
        <rect x="50" y="3" width="108" height="30" fill="#ffe047" />
        <rect x="50" y="3" width="108" height="6" fill="#fff08a" />
        <path d="M158 5l34 8v10l-34 8z" fill="#f5d000" />
        <path d="M188 14l8 2.5v3l-8 2.5z" fill="#c9a800" />
      </>
    ),
  },
  glue: {
    vb: "0 0 46 132",
    node: (
      <>
        <rect x="5" y="0" width="36" height="42" rx="7" fill="#ef6a5a" />
        <rect x="2" y="38" width="42" height="90" rx="7" fill="#fff" stroke="#cfd8ea" strokeWidth="2" />
        <rect x="2" y="62" width="42" height="38" fill="#1b5cff" />
        <rect x="10" y="74" width="26" height="4" rx="2" fill="#fff" opacity=".85" />
        <rect x="10" y="84" width="18" height="4" rx="2" fill="#ffc83d" />
      </>
    ),
  },
  magnifier: {
    vb: "0 0 112 124",
    node: (
      <>
        <path d="M74 74l26 38" stroke="#7a4e2b" strokeWidth="13" strokeLinecap="round" />
        <circle cx="46" cy="46" r="36" fill="rgba(207,224,255,.45)" stroke="#0a2259" strokeWidth="8" />
        <path d="M26 40a22 22 0 0 1 18-16" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" />
      </>
    ),
  },
};

export const Tool = memo(function Tool({ kind, className }: { kind: ToolKind; className: string }) {
  const tool = TOOLS[kind];
  return (
    <svg className={`lp-tool ${className}`} viewBox={tool.vb} aria-hidden="true" focusable="false">
      {tool.node}
    </svg>
  );
});

export const PencilIllustration = memo(function PencilIllustration() {
  return (
    <svg className="lp-pencil" viewBox="0 0 220 28" aria-hidden="true" focusable="false">
      <rect x="22" y="4" width="150" height="20" fill="#ffc83d" />
      <rect x="22" y="9" width="150" height="3" fill="#e5a50f" />
      <path d="M172 4l36 10-36 10z" fill="#f1d2a6" />
      <path d="M200 11.5l8 2.5-8 2.5z" fill="#0a2259" />
      <rect x="6" y="4" width="16" height="20" rx="3" fill="#ef6a5a" />
      <rect x="20" y="4" width="4" height="20" fill="#c9c9c9" />
    </svg>
  );
});
