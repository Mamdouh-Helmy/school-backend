"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ar } from "@/locales/ar";
import { en } from "@/locales/en";
import type { Dir, Lang, LocaleDictionary } from "@/locales/types";
import { copy as resalaCopy } from "@/lib/i18n";

interface LanguageContextValue {
  lang: Lang;
  dir: Dir;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: LocaleDictionary;
  resala: (typeof resalaCopy)[Lang];
}

const STORAGE_KEY = "resala_lang";
const DICTIONARIES: Record<Lang, LocaleDictionary> = { ar, en };

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "ar" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const dict = DICTIONARIES[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = dict.dir;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(() => {
    const dict = DICTIONARIES[lang];
    return {
      lang,
      dir: dict.dir,
      setLang: (next) => setLangState(next),
      toggleLang: () => setLangState((prev) => (prev === "ar" ? "en" : "ar")),
      t: dict,
      resala: resalaCopy[lang],
    };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
