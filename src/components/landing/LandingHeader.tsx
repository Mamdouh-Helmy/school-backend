"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Menu, Phone, X as CloseIcon } from "lucide-react";
import type { Lang, LocaleDictionary } from "@/locales/types";
import type { PublicSchoolInfo } from "@/lib/school";
import { schoolAddress, schoolPhones, telHref } from "@/lib/schoolContact";
import { SchoolCrest } from "../SchoolCrest";

interface LandingHeaderProps {
  school: PublicSchoolInfo;
  displayName: string;
  lang: Lang;
  toggleLang: () => void;
  nav: LocaleDictionary["landing"]["nav"];
  ArrowIcon: typeof Menu;
}

const NAV_IDS = ["day", "stages", "features", "courtyard"] as const;
type NavId = (typeof NAV_IDS)[number];

export const LandingHeader = memo(function LandingHeader({
  school,
  displayName,
  lang,
  toggleLang,
  nav,
  ArrowIcon,
}: LandingHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<NavId | null>(null);

  // العام الدراسي من إعدادات المدرسة بس، من غير قيمة ثابتة
  const academicYear = school.academicYear?.trim();
  const yearLabel = lang === "ar" ? "العام الدراسي" : "Academic Year";

  // بيانات التواصل (من إعدادات المدرسة، عربي / إنجليزي حسب اللغة)
  const address = schoolAddress(school, lang);
  const phones = schoolPhones(school);
  const email = school.email?.trim();
  const hasContact = !!(address || phones.length || email);

  // حالة الهيدر (scrolled) + إلغاء الـ active لما ترجع فوق في الهيرو
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const next = y > 24;
      setScrolled((prev) => (prev === next ? prev : next));
      if (y < 120) setActive((prev) => (prev === null ? prev : null));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // scroll-spy: السكشن اللي بيعدّي من منتصف الشاشة هو الـ active
  useEffect(() => {
    const targets = NAV_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => !!el
    );
    if (!targets.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id as NavId);
        }
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const close = () => setMenuOpen(false);

  const links: { id: NavId; label: string }[] = [
    { id: "day", label: nav.campusTour },
    { id: "stages", label: nav.academics },
    { id: "features", label: nav.studentLife },
    { id: "courtyard", label: nav.noticeboard },
  ];

  return (
    <header className={`lp-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="lp-wrap lp-nav">
        <Link href="/" className="lp-brand">
          <SchoolCrest school={school} />
          <span>
            <strong>{displayName}</strong>{" "}
            {academicYear && (
              <small>
                {yearLabel} <bdi dir="ltr">{academicYear}</bdi>
              </small>
            )}
          </span>
        </Link>

        <nav className={`lp-links ${menuOpen ? "open" : ""}`} aria-label="Main">
          {links.map((l, idx) => (
            <span key={l.id} style={{ display: "contents" }}>
              <a
                href={`#${l.id}`}
                className={active === l.id ? "is-active" : ""}
                aria-current={active === l.id ? "location" : undefined}
                onClick={() => {
                  setActive(l.id);
                  close();
                }}
              >
                {l.label}
              </a>
              {idx < links.length - 1 ? " " : ""}
            </span>
          ))}{" "}
          <Link
            href="/login"
            className="lp-btn lp-btn-navy lp-btn-sm lp-mobile-login"
            onClick={close}
          >
            {nav.signIn} <ArrowIcon size={15} />
          </Link>

          {/* بيانات التواصل جوه قايمة الموبايل */}
          {hasContact && (
            <div className="lp-menu-contact">
              {address && (
                <span dir="auto">
                  <MapPin size={15} aria-hidden="true" /> {address}
                </span>
              )}{" "}
              {phones.map((p) => (
                <span key={p} style={{ display: "contents" }}>
                  <a href={telHref(p)} dir="ltr" onClick={close}>
                    <Phone size={15} aria-hidden="true" /> {p}
                  </a>{" "}
                </span>
              ))}
              {email && (
                <a href={`mailto:${email}`} dir="ltr" onClick={close}>
                  <Mail size={15} aria-hidden="true" /> {email}
                </a>
              )}
            </div>
          )}
        </nav>

        <div className="lp-nav-right">
          <button
            type="button"
            className="lp-lang"
            onClick={toggleLang}
            aria-label="Switch language"
          >
            <span className={lang === "ar" ? "on" : ""}>AR</span>{" "}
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