"use client";

import { memo, useEffect, useRef } from "react";
import { Bus, Lock, ShieldCheck } from "lucide-react";
import type { LocaleDictionary } from "@/locales/types";
import { QrMatrix } from "../SchoolCrest";
import { Tool } from "./SchoolSupplies";

export const DayTimelineSection = memo(function DayTimelineSection({
  timeline,
  langKey,
}: {
  timeline: LocaleDictionary["landing"]["timeline"];
  langKey: string;
}) {
  const tlRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tlRef.current;
    if (!el) return;

    let raf = 0;
    let totalHeight = 0;
    let stepNodes: HTMLElement[] = [];
    let midpoints: number[] = [];

    const measure = () => {
      if (window.innerWidth <= 960) {
        totalHeight = 0;
        return;
      }
      totalHeight = el.offsetHeight;
      stepNodes = Array.from(el.querySelectorAll<HTMLElement>(".lp-step"));
      midpoints = stepNodes.map((s) => s.offsetTop + s.offsetHeight / 2);
    };

    const update = () => {
      raf = 0;
      if (totalHeight <= 0) return;
      const top = el.getBoundingClientRect().top;
      const fill = Math.max(0, Math.min(totalHeight, window.innerHeight * 0.6 - top));
      el.style.setProperty("--fill", `${fill}px`);
      for (let i = 0; i < stepNodes.length; i++) {
        stepNodes[i].classList.toggle("is-on", fill >= midpoints[i]);
      }
    };

    const onScroll = () => {
      if (!raf && totalHeight > 0) raf = requestAnimationFrame(update);
    };

    const onResize = () => {
      measure();
      if (!raf) raf = requestAnimationFrame(update);
    };

    measure();
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [langKey]);

  const visuals = [
    <div className="lp-vis lp-vis-bus" key="bus">
      <div className="lp-ticket">
        <div>
          <small>{timeline.busCard.header}</small>{" "}
          <b>{timeline.busCard.route}</b>{" "}
          <span>{timeline.busCard.student}</span>
        </div>
        <QrMatrix size={46} />
      </div>
      <div className="lp-pills">
        <span className="lp-pill is-solid">
          <Bus size={13} /> {timeline.busCard.morningPill}
        </span>{" "}
        <span className="lp-pill">{timeline.busCard.afternoonPill}</span>
      </div>
    </div>,

    <div className="lp-vis lp-vis-notes" key="notes">
      <div className="lp-slip s1">
        <em className="green">{timeline.notesCard.positive}</em>
        <p>{timeline.notesCard.positiveText}</p>
        <small>{timeline.notesCard.positiveMeta}</small>
      </div>
      <div className="lp-slip s2">
        <em className="blue">{timeline.notesCard.academic}</em>
        <p>{timeline.notesCard.academicText}</p>
        <small>{timeline.notesCard.academicMeta}</small>
      </div>
      <div className="lp-slip s3">
        <em className="amber">{timeline.notesCard.behavioral}</em>
        <p>{timeline.notesCard.behavioralText}</p>
      </div>
      <div className="lp-slip s4">
        <em>{timeline.notesCard.followUp}</em>
        <p>{timeline.notesCard.followUpText}</p>
      </div>
    </div>,

    <div className="lp-vis lp-vis-transcript" key="tr">
      <div className="lp-tr-head">
        <div>
          <small>{timeline.transcriptCard.header}</small>{" "}
          <b>{timeline.transcriptCard.term}</b>
        </div>{" "}
        <span className="lp-grade">{timeline.transcriptCard.gradeBadge}</span>
      </div>
      {[
        [timeline.transcriptCard.math, "96"],
        [timeline.transcriptCard.science, "92"],
        [timeline.transcriptCard.english, "94"],
      ].map(([s, v]) => (
        <div className="lp-tr-row" key={s}>
          <span>{s}</span>
          <i>
            <u style={{ width: `${v}%` }} />
          </i>
          <b>{v} / 100</b>
        </div>
      ))}
      <div className="lp-tr-total">
        <span>{timeline.transcriptCard.total}</span>
        <b>{timeline.transcriptCard.totalValue}</b>
      </div>
      <span className="lp-approved">
        <Lock size={12} /> {timeline.transcriptCard.approvedBadge}
      </span>
    </div>,

    <div className="lp-vis lp-vis-security" key="sec">
      <div className="lp-sec-head">
        <span className="lp-sec-ico">
          <ShieldCheck size={22} />
        </span>
        <div>
          <small>{timeline.securityCard.header}</small>{" "}
          <b>{timeline.securityCard.title}</b>
        </div>{" "}
        <em>{timeline.securityCard.badge}</em>
      </div>
      <p>{timeline.securityCard.desc}</p>
      <ul>
        {timeline.securityCard.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>,
  ];

  return (
    <section id="day" className="lp-section">
      <Tool kind="setsquare" className="tl-a" />
      <Tool kind="compass" className="tl-b" />
      <div className="lp-wrap">
        <div className="lp-head lp-reveal">
          <span className="lp-eyebrow">{timeline.eyebrow}</span>
          <h2>
            {timeline.titleLine1}
            <br />
            {timeline.titleLine2}
          </h2>
        </div>
        <div className="lp-timeline" ref={tlRef}>
          <span className="lp-tl-track" aria-hidden="true" />
          <span className="lp-tl-fill" aria-hidden="true" />
          {timeline.steps.map((s, i) => (
            <div className={`lp-step lp-reveal ${i % 2 ? "flip" : ""}`} key={s.num}>
              <div className="lp-step-text">
                <span className="lp-step-eyebrow">{s.eyebrow}</span>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
              <span className="lp-step-dot">{s.num}</span>
              <div className="lp-step-vis">{visuals[i]}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});
