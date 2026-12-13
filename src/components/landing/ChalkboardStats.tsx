"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { LandingExtra } from "@/lib/landingCopy";

function CountUp({ value }: { value: string }) {
  const m = value.match(/^(\D*)([\d,]+)(\D*)$/);
  const target = m ? parseInt(m[2].replace(/,/g, ""), 10) : 0;
  const [n, setN] = useState(target);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!m || !ref.current) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 1400);
        setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  if (!m) return <b>{value}</b>;
  return (
    <b dir="ltr" ref={ref}>
      {m[1]}
      {n.toLocaleString("en-US")}
      {m[3]}
    </b>
  );
}

export const ChalkboardStats = memo(function ChalkboardStats({ stats }: { stats: LandingExtra["stats"] }) {
  return (
    <section className="lp-stats">
      <div className="lp-wrap lp-stats-grid">
        {stats.map((s, i) => (
          <div className={`lp-stat c${i}`} key={s.l}>
            <CountUp value={s.v} />
            <svg viewBox="0 0 120 10" aria-hidden="true">
              <path
                d="M2 6C22 1 40 9 60 5s40-3 58 1"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            <span>{s.l}</span>
          </div>
        ))}
      </div>
      <div className="lp-ledge" aria-hidden="true">
        <i className="chalk" />
        <i className="eraser" />
      </div>
    </section>
  );
});
