import { memo } from "react";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import type { Lang, LocaleDictionary } from "@/locales/types";
import type { LandingExtra } from "@/lib/landingCopy";
import type { PublicSchoolInfo } from "@/lib/school";
import { schoolAddress, schoolPhones, telHref } from "@/lib/schoolContact";
import { SchoolCrest } from "../SchoolCrest";

export const LandingFooter = memo(function LandingFooter({
  school,
  displayName,
  lang,
  year,
  footer,
  noticeboardNav,
  footerLinks,
  ArrowIcon,
}: {
  school: PublicSchoolInfo;
  displayName: string;
  lang: Lang;
  /** العام الدراسي (ممكن يكون فاضي) */
  year: string;
  footer: LocaleDictionary["landing"]["footer"];
  noticeboardNav: string;
  footerLinks: LandingExtra["footerLinks"];
  ArrowIcon: LucideIcon;
}) {
  const address = schoolAddress(school, lang) || footer.address;
  const phones = schoolPhones(school);
  const email = school.email?.trim();
  const yearLabel = lang === "ar" ? "العام الدراسي" : "Academic Year";

  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-ft-top">
          <div className="lp-brand">
            <SchoolCrest school={school} />
            <span>
              <strong>{displayName}</strong>{" "}
              {year && (
                <small>
                  {yearLabel} <bdi dir="ltr">{year}</bdi>
                </small>
              )}
            </span>
          </div>
          <Link href="/login" className="lp-btn lp-btn-sm">
            {footer.portalSignIn} <ArrowIcon size={15} />
          </Link>
        </div>

        <div data-nosnippet>
          <h4 className="lp-ft-h">{footer.campusHeading}</h4>
          <nav className="lp-ft-tabs" aria-label="Footer">
            <a href="#day" className="t0">{footerLinks.day}</a>{" "}
            <a href="#stages" className="t1">{footerLinks.stages}</a>{" "}
            <a href="#features" className="t2">{footerLinks.features}</a>{" "}
            <a href="#courtyard" className="t3">{noticeboardNav}</a>
          </nav>
        </div>

        <ul className="lp-ft-notes">
          <li className="n0">
            <span className="lp-tape" aria-hidden="true" />
            <MapPin size={22} />
            <span dir="auto">{address}</span>
          </li>
          <li className="n1">
            <span className="lp-tape" aria-hidden="true" />
            <Clock size={22} />
            <span dir="auto">{footer.hours}</span>
          </li>
          <li className="n2">
            <span className="lp-tape" aria-hidden="true" />
            <Phone size={22} />
            <span className="lp-ft-contact">
              {phones.length > 0 ? (
                phones.map((p, idx) => (
                  <span key={p}>
                    <a href={telHref(p)} dir="ltr">
                      {p}
                    </a>
                    {idx < phones.length - 1 ? " " : ""}
                  </span>
                ))
              ) : !email ? (
                <span dir="auto">{footer.contactLine}</span>
              ) : null}
              {email && (
                <>
                  {" "}
                  <a href={`mailto:${email}`} dir="ltr">
                    <Mail size={14} aria-hidden="true" /> {email}
                  </a>
                </>
              )}
            </span>
          </li>
        </ul>
      </div>
      <div className="lp-wrap lp-copy">
        <p className="lp-copy-slip">
          <span className="lp-tape" aria-hidden="true" />
          © {new Date().getFullYear()} {displayName} — {footer.copyright}
        </p>
      </div>
    </footer>
  );
});