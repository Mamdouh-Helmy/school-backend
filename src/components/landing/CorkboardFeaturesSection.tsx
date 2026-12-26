"use client";

import { memo, useEffect, useState } from "react";
import { Bell, Bus, GraduationCap, Images, NotebookPen, QrCode } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { LandingExtra } from "@/lib/landingCopy";
import { QrMatrix } from "../SchoolCrest";
import { Tool } from "./SchoolSupplies";
import { CAMPUS_PHOTOS } from "./CampusMediaGallery";

const FEATURE_ICONS = [Bus, QrCode, NotebookPen, GraduationCap, Bell, Images];

export const CorkboardFeaturesSection = memo(function CorkboardFeaturesSection({
  features,
}: {
  features: LandingExtra["features"];
}) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setPhotoIdx((i) => (i + 1) % CAMPUS_PHOTOS.length);
    }, 3600);
    return () => clearInterval(id);
  }, []);

  return (
    <section id="features" className="lp-section lp-cork">
      <Tool kind="highlighter" className="ft-a" />
      <Tool kind="sharpener" className="ft-b" />
      <Tool kind="eraser" className="ft-c" />
      <div className="lp-wrap">
        <div className="lp-head lp-head-center lp-reveal">
          <span className="lp-eyebrow">{features.eyebrow}</span>
          <h2>{features.title}</h2>
          <p>{features.sub}</p>
        </div>
        <div className="lp-objs lp-reveal">
          {features.items.map((f, i) => {
            const Icon = FEATURE_ICONS[i];
            const isAlbum = i === 5;
            return (
              <article className={`lp-obj o${i}`} key={f.t}>
                {i === 0 && <span className="lp-pin" aria-hidden="true" />}
                {i === 1 && (
                  <>
                    <span className="o-lanyard" aria-hidden="true" />
                    <span className="o-hole" aria-hidden="true" />
                    <div className="o-qr">
                      <QrMatrix size={56} />
                    </div>
                  </>
                )}
                {i === 2 && <span className="lp-tape" aria-hidden="true" />}
                {i === 3 && <span className="lp-pin" aria-hidden="true" />}
                {i === 4 && (
                  <>
                    <span className="o-string" aria-hidden="true" />
                    <span className="o-ring" aria-hidden="true" />
                    <span className="o-bell">
                      <Icon size={20} strokeWidth={1.8} />
                    </span>
                  </>
                )}
                {isAlbum && (
                  <>
                    <span className="lp-tape t1" aria-hidden="true" />
                    <span className="lp-tape t2" aria-hidden="true" />
                    <div className="o-photo o-photo-real">
                      {CAMPUS_PHOTOS.map((p, idx) => (
                        <img
                          key={p.id}
                          src={p.src}
                          alt={ar ? p.ar : p.en}
                          loading="lazy"
                          decoding="async"
                          className={idx === photoIdx ? "is-on" : ""}
                        />
                      ))}
                      <span className="o-photo-dots" aria-hidden="true">
                        {CAMPUS_PHOTOS.map((p, idx) => (
                          <i key={p.id} className={idx === photoIdx ? "is-on" : ""} />
                        ))}
                      </span>
                    </div>
                  </>
                )}

                <div className="o-body">
                  <h3>{f.t}</h3>
                  <p>{f.d}</p>
                  {i === 3 && (
                    <div className="o-bars" aria-hidden="true">
                      <i style={{ ["--w" as string]: "96%" }} />
                      <i style={{ ["--w" as string]: "88%" }} />
                      <i style={{ ["--w" as string]: "92%" }} />
                    </div>
                  )}
                </div>

                {i === 0 && (
                  <div className="o-stub" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.8} />
                    <i />
                  </div>
                )}
                {i === 3 && (
                  <span className="o-stamp" aria-hidden="true">
                    <Icon size={30} strokeWidth={1.7} />
                  </span>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
});
