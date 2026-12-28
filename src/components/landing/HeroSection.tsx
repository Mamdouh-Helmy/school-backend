import { memo } from "react";
import Link from "next/link";
import { ArrowDown, Bus, type LucideIcon } from "lucide-react";
import type { LocaleDictionary } from "@/locales/types";
import type { PublicSchoolInfo } from "@/lib/school";
import { QrMatrix, SchoolCrest } from "../SchoolCrest";
import { PencilIllustration } from "./SchoolSupplies";

interface HeroSectionProps {
  school: PublicSchoolInfo;
  displayName: string;
  landing: LocaleDictionary["landing"];
  stamp: string;
  ArrowIcon: LucideIcon;
}

export const HeroSection = memo(function HeroSection({
  school,
  displayName,
  landing: L,
  stamp,
  ArrowIcon,
}: HeroSectionProps) {
  const studentName = L.timeline.busCard.student.split(/\s[•·]\s/)[0];
  const boardTime = L.timeline.busCard.morningPill.match(/\d{2}:\d{2}/)?.[0] ?? "07:12";

  return (
    <section className="lp-hero" aria-label={displayName}>
      <div className="lp-wrap lp-hero-grid">
        <div className="lp-hero-copy">
          <h1>
            {L.hero.titleLine1}
            <br />
            <mark className="lp-mark">{L.hero.titleLine2}</mark>
          </h1>
          <p>{L.hero.subtitle}</p>
          <div className="lp-hero-actions">
            <Link href="/login" className="lp-btn lp-btn-navy lp-btn-lg">
              {L.hero.ctaPrimary} <ArrowIcon size={18} />
            </Link>
            <a href="#day" className="lp-link-circle">
              <span>
                <ArrowDown size={16} />
              </span>
              {L.hero.ctaSecondary}
            </a>
          </div>
        </div>

        {/* Desk flat-lay: wrapped in .lp-desk-inner so mobile scaling never widens the CSS Grid track */}
        <div className="lp-desk">
          <div className="lp-desk-inner">
            <div className="lp-a lp-a-note" style={{ ["--rot0" as string]: "5deg", animationDelay: ".15s" }}>
              <span className="lp-tape" />
              <p>{L.timeline.notesCard.positiveText}</p>
              <small>— {L.timeline.notesCard.positiveMeta}</small>
            </div>

            <div className="lp-a lp-a-id" style={{ ["--rot0" as string]: "-5deg", animationDelay: ".3s" }}>
              <span className="lp-lanyard" />
              <span className="lp-id-hole" />
              <div className="lp-id-head">
                <SchoolCrest school={school} variant="glass" size={26} />
                <strong>{displayName}</strong>
              </div>
              <div className="lp-id-photo">
                <svg viewBox="0 0 80 80" aria-hidden="true">
                  <rect width="80" height="80" rx="14" fill="#cfe0ff" />
                  <circle cx="40" cy="33" r="14" fill="#f2c9a0" />
                  <path d="M14 80c2-20 14-28 26-28s24 8 26 28z" fill="#0a2259" />
                  <path d="M26 30c0-13 8-17 15-17s13 5 13 14c-6-6-16-8-28 3z" fill="#3a2a1f" />
                </svg>
              </div>
              <b className="lp-id-name">{studentName}</b>
              <div className="lp-id-meta">
                <div>
                  <small>{L.hero.studentIdLabel}</small>{" "}
                  <b dir="ltr">ST2026001</b>
                </div>{" "}
                <div>
                  <small>{L.hero.classLabel}</small>{" "}
                  <b dir="ltr">5-A</b>
                </div>
              </div>
              <div className="lp-id-qr">
                <QrMatrix size={50} />
              </div>
              <div className="lp-stamp">
                <b>{stamp}</b>{" "}
                <span dir="ltr">94%</span>{" "}
                <small>{L.timeline.transcriptCard.term}</small>
              </div>
            </div>

            <div className="lp-a lp-a-ticket" style={{ ["--rot0" as string]: "4deg", animationDelay: ".45s" }}>
              <div className="lp-tk-main">
                <small>{L.timeline.busCard.header}</small>{" "}
                <b>{L.timeline.busCard.route}</b>{" "}
                <span>
                  <Bus size={13} /> {L.timeline.busCard.morningPill}
                </span>
              </div>
              <div className="lp-tk-stub">
                <i />
                <small dir="ltr">{boardTime}</small>
              </div>
            </div>

            <PencilIllustration />
          </div>
        </div>
      </div>
    </section>
  );
});
