"use client";

import { useEffect, useState } from "react";
import type { PublicSchoolInfo } from "@/lib/school";

export function SchoolCrest({
  school,
  variant = "dark",
  size = 38,
}: {
  school: PublicSchoolInfo;
  variant?: "dark" | "glass";
  size?: number;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [school.logoUrl]);

  const showImage = Boolean(school.logoUrl && school.logoUrl !== failedUrl);

  return (
    <span
      className={`brand-circle ${variant === "glass" ? "glass" : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={school.logoUrl}
          alt={school.schoolName}
          width={size}
          height={size}
          decoding="async"
          loading="eager"
          onError={() => setFailedUrl(school.logoUrl ?? null)}
        />
      ) : (
        <svg width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18" />
          <path d="M5 21V10l7-5 7 5v11" />
          <path d="M9 21v-6h6v6" />
          <path d="M12 5V2" />
        </svg>
      )}
    </span>
  );
}

export function QrMatrix({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" rx="2.5" stroke="#0A2259" strokeWidth="2.8" />
      <rect x="6" y="6" width="4" height="4" rx="0.8" fill="#0A2259" />
      <rect x="22" y="2" width="12" height="12" rx="2.5" stroke="#0A2259" strokeWidth="2.8" />
      <rect x="26" y="6" width="4" height="4" rx="0.8" fill="#0A2259" />
      <rect x="2" y="22" width="12" height="12" rx="2.5" stroke="#0A2259" strokeWidth="2.8" />
      <rect x="6" y="26" width="4" height="4" rx="0.8" fill="#0A2259" />
      <rect x="17" y="4" width="3" height="3" rx="0.6" fill="#1B5CFF" />
      <rect x="17" y="10" width="3" height="6" rx="0.6" fill="#0A2259" />
      <rect x="4" y="17" width="6" height="3" rx="0.6" fill="#0A2259" />
      <rect x="13" y="17" width="4" height="3" rx="0.6" fill="#1B5CFF" />
      <rect x="21" y="17" width="4" height="4" rx="0.6" fill="#0A2259" />
      <rect x="28" y="17" width="6" height="3" rx="0.6" fill="#0A2259" />
      <rect x="17" y="23" width="4" height="4" rx="0.6" fill="#0A2259" />
      <rect x="24" y="24" width="4" height="3" rx="0.6" fill="#1B5CFF" />
      <rect x="30" y="24" width="4" height="10" rx="0.6" fill="#0A2259" />
      <rect x="17" y="30" width="10" height="4" rx="0.6" fill="#0A2259" />
    </svg>
  );
}
