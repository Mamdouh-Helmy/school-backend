"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { Plus, type LucideIcon } from "lucide-react";
import type { LandingExtra } from "@/lib/landingCopy";
import { Tool } from "./SchoolSupplies";

export const FaqCtaSection = memo(function FaqCtaSection({
  faq,
  cta,
  ArrowIcon,
}: {
  faq: LandingExtra["faq"];
  cta: LandingExtra["cta"];
  ArrowIcon: LucideIcon;
}) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section className="lp-section">
      <Tool kind="magnifier" className="fq-a" />
      <Tool kind="setsquare" className="fq-b" />
      <div className="lp-wrap">
        <div className="lp-head lp-head-center lp-reveal">
          <span className="lp-eyebrow">{faq.eyebrow}</span>
          <h2>{faq.title}</h2>
        </div>
        <div className="lp-faq">
          {faq.items.map((f, i) => {
            const open = openFaq === i;
            const panelId = `lp-faq-panel-${i}`;
            return (
              <div className={`lp-faq-item ${open ? "open" : ""}`} key={f.q}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenFaq(open ? null : i)}
                >
                  <span className="lp-faq-n" dir="ltr">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="lp-faq-q">{f.q}</span>
                  <Plus size={18} />
                </button>
                <div id={panelId} className="lp-faq-a" hidden={!open}>
                  {f.a}
                </div>
              </div>
            );
          })}
        </div>

        <div className="lp-cta lp-reveal">
          <svg className="lp-cta-doodle d1" viewBox="0 0 40 40" aria-hidden="true">
            <path
              d="M20 2l5.2 12.4L38 15.6l-9.8 8.6L31 37 20 30.2 9 37l2.8-12.8L2 15.6l12.8-1.2z"
              fill="#fff"
              stroke="#07173d"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
          <svg className="lp-cta-doodle d2" viewBox="0 0 120 14" aria-hidden="true">
            <path
              d="M2 8q10-8 20 0t20 0 20 0 20 0 20 0 16 0"
              fill="none"
              stroke="#07173d"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
          <div className="lp-cta-text">
            <h3>{cta.title}</h3>
            <p>{cta.desc}</p>
          </div>
          <Link href="/login" className="lp-cta-badge">
            <span>{cta.btn}</span>
            <ArrowIcon size={24} />
          </Link>
        </div>
      </div>
    </section>
  );
});
