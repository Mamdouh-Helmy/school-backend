"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { extra } from "@/lib/landingCopy";
import type { PublicNoticeItem, PublicSchoolInfo } from "@/lib/school";
import { LandingHeader } from "./landing/LandingHeader";
import { HeroSection } from "./landing/HeroSection";
import { ChalkboardStats } from "./landing/ChalkboardStats";
import { DayTimelineSection } from "./landing/DayTimelineSection";
import { CorkboardFeaturesSection } from "./landing/CorkboardFeaturesSection";
import { StagesSection } from "./landing/StagesSection";
import { CourtyardSection } from "./landing/CourtyardSection";
import { VoicesSection } from "./landing/VoicesSection";
import { FaqCtaSection } from "./landing/FaqCtaSection";
import { LandingFooter } from "./landing/LandingFooter";

interface LandingPageProps {
  school: PublicSchoolInfo;
  notices: PublicNoticeItem[];
}

export function LandingPage({ school, notices }: LandingPageProps) {
  const { lang, dir, toggleLang, t } = useLanguage();
  const L = t.landing;
  const X = extra[lang];
  const [ready, setReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setReady(true);
    const root = rootRef.current;
    if (!root) return;

    const els = root.querySelectorAll(".lp-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "40px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [lang]);

  const displayName = lang === "ar" ? school.schoolName : school.schoolNameEn;
  // العام الدراسي من إعدادات المدرسة بس (فاضي = مش بيظهر)
  const year = school.academicYear?.trim() || "";
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const board = useMemo(
    () =>
      notices.length > 0
        ? notices.map((n) => {
            const dt = new Date(n.publishAt);
            return {
              month: new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { month: "short" }).format(dt),
              day: new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric" }).format(dt),
              tag: t.common.announcementTypeLabels[n.type] ?? n.type,
              title: n.title,
            };
          })
        : L.courtyard.items,
    [notices, lang, t.common.announcementTypeLabels, L.courtyard.items]
  );

  return (
    <div ref={rootRef} dir={dir} className={`lp ${ready ? "lp-ready" : ""}`}>
      <LandingHeader
        school={school}
        displayName={displayName}
        lang={lang}
        toggleLang={toggleLang}
        nav={L.nav}
        ArrowIcon={Arrow}
      />

      <HeroSection
        school={school}
        displayName={displayName}
        landing={L}
        stamp={X.stamp}
        ArrowIcon={Arrow}
      />

      {X.stats.length > 0 && <ChalkboardStats stats={X.stats} />}

      <DayTimelineSection timeline={L.timeline} langKey={lang} />

      <CorkboardFeaturesSection features={X.features} />

      <div className="lp-sheet">
        <StagesSection stages={X.stages} />
        <CourtyardSection courtyard={L.courtyard} board={board} />
        {X.voices.items.length > 0 && <VoicesSection voices={X.voices} />}
        <FaqCtaSection faq={X.faq} cta={X.cta} ArrowIcon={Arrow} />
      </div>

      <LandingFooter
        school={school}
        displayName={displayName}
        lang={lang}
        year={year}
        footer={L.footer}
        noticeboardNav={L.nav.noticeboard}
        footerLinks={X.footerLinks}
        ArrowIcon={Arrow}
      />
    </div>
  );
}