import { memo } from "react";
import type { LandingExtra } from "@/lib/landingCopy";
import { Tool } from "./SchoolSupplies";

const NB_ROT = ["-1.6deg", "1deg", "-1deg"];
const RINGS = Array.from({ length: 9 });

export const StagesSection = memo(function StagesSection({ stages }: { stages: LandingExtra["stages"] }) {
  return (
    <section id="stages" className="lp-section">
      <Tool kind="ruler" className="st-a" />
      <Tool kind="clip" className="st-b" />
      <div className="lp-wrap">
        <div className="lp-head lp-head-center lp-reveal">
          <span className="lp-eyebrow">{stages.eyebrow}</span>
          <h2>{stages.title}</h2>
          <p>{stages.sub}</p>
        </div>
        <div className="lp-stages">
          {stages.items.map((s, i) => (
            <article
              className={`lp-nb nb${i} lp-reveal`}
              key={s.n}
              style={{ ["--rot0" as string]: NB_ROT[i] }}
            >
              <div className="lp-nb-rings" aria-hidden="true">
                {RINGS.map((_, k) => (
                  <i key={k} />
                ))}
              </div>
              <div className="lp-nb-cover">
                <span className="lp-nb-num">{s.n}</span>{" "}
                <span className="lp-nb-label">
                  <b>{s.name}</b>{" "}
                  <em>{s.grades}</em>
                </span>
              </div>
              <div className="lp-nb-page">
                <p>{s.desc}</p>
                <ul>
                  {s.subjects.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
});
