import { memo } from "react";
import Link from "next/link";
import { Clock, MapPin, Phone, type LucideIcon } from "lucide-react";
import type { LocaleDictionary } from "@/locales/types";
import type { LandingExtra } from "@/lib/landingCopy";
import type { PublicSchoolInfo } from "@/lib/school";
import { SchoolCrest } from "../SchoolCrest";

export const LandingFooter = memo(function LandingFooter({
  school,
  displayName,
  year,
  footer,
  noticeboardNav,
  footerLinks,
  ArrowIcon,
}: {
  school: PublicSchoolInfo;
  displayName: string;
  year: string;
  footer: LocaleDictionary["landing"]["footer"];
  noticeboardNav: string;
  footerLinks: LandingExtra["footerLinks"];
  ArrowIcon: LucideIcon;
}) {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-ft-top">
          <div className="lp-brand">
            <SchoolCrest school={school} />
            <span>
              <strong>{displayName}</strong>
              <small>{year}</small>
            </span>
          </div>
          <Link href="/login" className="lp-btn lp-btn-sm">
            {footer.portalSignIn} <ArrowIcon size={15} />
          </Link>
        </div>

        <h4 className="lp-ft-h">{footer.campusHeading}</h4>
        <nav className="lp-ft-tabs" aria-label="Footer">
          <a href="#day" className="t0">{footerLinks.day}</a>
          <a href="#stages" className="t1">{footerLinks.stages}</a>
          <a href="#features" className="t2">{footerLinks.features}</a>
          <a href="#courtyard" className="t3">{noticeboardNav}</a>
        </nav>

        <ul className="lp-ft-notes">
          <li className="n0">
            <span className="lp-tape" aria-hidden="true" />
            <MapPin size={22} />
            <span dir="auto">{school.address || footer.address}</span>
          </li>
          <li className="n1">
            <span className="lp-tape" aria-hidden="true" />
            <Clock size={22} />
            <span dir="auto">{footer.hours}</span>
          </li>
          <li className="n2">
            <span className="lp-tape" aria-hidden="true" />
            <Phone size={22} />
            <span dir="auto">{school.phone || footer.contactLine}</span>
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
