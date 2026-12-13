import { memo } from "react";
import { BookOpen, FlaskConical, Trophy } from "lucide-react";
import type { LocaleDictionary } from "@/locales/types";
import { Tool } from "./SchoolSupplies";

const POL_ROT = ["-3deg", "2deg", "-1.5deg"];

interface BoardItem {
  month: string;
  day: string;
  tag: string;
  title: string;
}

export const CourtyardSection = memo(function CourtyardSection({
  courtyard,
  board,
}: {
  courtyard: LocaleDictionary["landing"]["courtyard"];
  board: BoardItem[];
}) {
  const tiles = [
    { label: courtyard.cards.scienceLab, icon: <FlaskConical size={44} strokeWidth={1.5} />, cls: "t-lab" },
    { label: courtyard.cards.sports, icon: <Trophy size={44} strokeWidth={1.5} />, cls: "t-sport" },
    { label: courtyard.cards.library, icon: <BookOpen size={44} strokeWidth={1.5} />, cls: "t-lib" },
  ];

  return (
    <section id="courtyard" className="lp-section">
      <Tool kind="glue" className="co-a" />
      <Tool kind="eraser" className="co-b" />
      <div className="lp-wrap">
        <div className="lp-head lp-head-center lp-reveal">
          <span className="lp-eyebrow">{courtyard.eyebrow}</span>
          <h2>{courtyard.title}</h2>
        </div>
        <div className="lp-yard lp-reveal">
          <div className="lp-wall">
            <svg className="lp-string" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M0 6 Q300 34 600 6"
                fill="none"
                stroke="#7a4e2b"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {tiles.map((tile, i) => (
              <figure
                className={`lp-pol ${tile.cls}`}
                key={tile.label}
                style={{ ["--rot0" as string]: POL_ROT[i] }}
              >
                <span className="lp-peg" aria-hidden="true" />
                <div className="lp-pol-photo">{tile.icon}</div>
                <figcaption>{tile.label}</figcaption>
              </figure>
            ))}
          </div>

          <aside className="lp-cal">
            <div className="lp-cal-rings" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="lp-cal-head">
              <b>{courtyard.boardMonth}</b>
            </div>
            {board.map((n, i) => (
              <div className="lp-notice" key={`${n.title}-${i}`}>
                <div className="lp-notice-date">
                  <small>{n.month}</small>
                  <b>{n.day}</b>
                </div>
                <div>
                  <em>{n.tag}</em>
                  <p>{n.title}</p>
                </div>
              </div>
            ))}
          </aside>
        </div>
      </div>
    </section>
  );
});
