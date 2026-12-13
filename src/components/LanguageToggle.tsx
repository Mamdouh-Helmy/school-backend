"use client";

import { useLanguage } from "@/context/LanguageContext";

export function LanguageToggle({ variant = "light" }: { variant?: "light" | "dark" | "pill" }) {
  const { lang, setLang } = useLanguage();

  if (variant === "dark") {
    return (
      <div className="lang-inline" role="group" aria-label="Language switcher">
        <button
          type="button"
          className={`lang-inline-btn ${lang === "ar" ? "is-active" : ""}`}
          onClick={() => setLang("ar")}
        >
          AR
        </button>
        <span className="lang-inline-sep">|</span>
        <button
          type="button"
          className={`lang-inline-btn ${lang === "en" ? "is-active" : ""}`}
          onClick={() => setLang("en")}
        >
          EN
        </button>
      </div>
    );
  }

  return (
    <div className="lang-segmented" role="group" aria-label="Language switcher">
      <button
        type="button"
        className={`lang-seg-btn ${lang === "ar" ? "is-active" : ""}`}
        onClick={() => setLang("ar")}
      >
        AR
      </button>
      <button
        type="button"
        className={`lang-seg-btn ${lang === "en" ? "is-active" : ""}`}
        onClick={() => setLang("en")}
      >
        EN
      </button>
    </div>
  );
}
