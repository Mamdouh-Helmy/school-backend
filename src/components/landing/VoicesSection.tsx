import { memo } from "react";
import { Quote } from "lucide-react";
import type { LandingExtra } from "@/lib/landingCopy";
import { Tool } from "./SchoolSupplies";

const LETTER_ROT = ["-1.2deg", "1deg", "-.8deg"];

function initial(name: string) {
  const clean = name.replace(/^\S+\.\s*/, "").trim();
  return Array.from(clean)[0] ?? "";
}

export const VoicesSection = memo(function VoicesSection({ voices }: { voices: LandingExtra["voices"] }) {
  return (
    <section className="lp-section">
      <Tool kind="highlighter" className="vo-a" />
      <Tool kind="clip" className="vo-b" />
      <div className="lp-wrap">
        <div className="lp-head lp-head-center lp-reveal">
          <span className="lp-eyebrow">{voices.eyebrow}</span>
          <h2>{voices.title}</h2>
        </div>
        <div className="lp-voices">
          {voices.items.map((v, i) => (
            <figure
              className={`lp-letter l${i} lp-reveal`}
              key={v.name}
              style={{ ["--rot0" as string]: LETTER_ROT[i % 3] }}
            >
              <span className="lp-postage" aria-hidden="true">
                <Quote size={20} />
              </span>
              <span className="lp-postmark" aria-hidden="true" />
              <blockquote>{v.q}</blockquote>
              <figcaption>
                <span className="lp-voice-av" aria-hidden="true">
                  {initial(v.name)}
                </span>
                <div>
                  <b>{v.name}</b>{" "}
                  <span>{v.role}</span>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
});
