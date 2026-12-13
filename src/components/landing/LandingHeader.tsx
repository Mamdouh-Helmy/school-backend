"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X as CloseIcon } from "lucide-react";
import type { Lang, LocaleDictionary } from "@/locales/types";
import type { PublicSchoolInfo } from "@/lib/school";
import { SchoolCrest } from "../SchoolCrest";

interface LandingHeaderProps {
  school: PublicSchoolInfo;
  displayName: string;
  lang: Lang;
  toggleLang: () => void;
  nav: LocaleDictionary["landing"]["nav"];
  est: string;
  ArrowIcon: typeof Menu;
}

export const LandingHeader = memo(function LandingHeader({
  school,
  displayName,
  lang,
  toggleLang,
  nav,
  est,
  ArrowIcon,
}: LandingHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 24;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const close = () => setMenuOpen(false);

  return (
    <header className={`lp-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="lp-wrap lp-nav">
        <Link href="/" className="lp-brand">
          <SchoolCrest school={school} />
          <span>
            <strong>{displayName}</strong>
            <small>{est}</small>
          </span>
        </Link>

        <nav className={`lp-links ${menuOpen ? "open" : ""}`} aria-label="Main">
          <a href="#day" onClick={close}>{nav.campusTour}</a>
          <a href="#stages" onClick={close}>{nav.academics}</a>
          <a href="#features" onClick={close}>{nav.studentLife}</a>
          <a href="#courtyard" onClick={close}>{nav.noticeboard}</a>
          <Link href="/login" className="lp-btn lp-btn-navy lp-btn-sm lp-mobile-login" onClick={close}>
            {nav.signIn} <ArrowIcon size={15} />
          </Link>
        </nav>

        <div className="lp-nav-right">
          <button type="button" className="lp-lang" onClick={toggleLang} aria-label="Switch language">
            <span className={lang === "ar" ? "on" : ""}>AR</span>
            <span className={lang === "en" ? "on" : ""}>EN</span>
          </button>
          <Link href="/login" className="lp-btn lp-btn-navy lp-btn-sm">
            {nav.signIn} <ArrowIcon size={15} />
          </Link>
          <button
            type="button"
            className="lp-burger"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label="Menu"
          >
            {menuOpen ? <CloseIcon size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
});
