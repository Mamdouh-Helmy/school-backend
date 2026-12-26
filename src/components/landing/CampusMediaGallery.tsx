"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Images,
  Maximize2,
  Play,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const BASE = "/landing%20page";

export interface CampusPhoto {
  id: string;
  src: string;
  ar: string;
  en: string;
}

export interface CampusVideo {
  id: string;
  num: string;
  src: string;
  ar: string;
  en: string;
}

export const CAMPUS_PHOTOS: CampusPhoto[] = [
  { id: "p-1", src: `${BASE}/resala-entrance.jpeg`, ar: "مدخل مدرسة رسالة", en: "Resala Entrance" },
  { id: "p-2", src: `${BASE}/resala-playground-buses.jpeg`, ar: "الملعب وأسطول الباصات", en: "Playground & Buses" },
  { id: "p-3", src: `${BASE}/resala-gate-building.jpeg`, ar: "بوابة ومبنى المدرسة", en: "Campus Gate & Building" },
  { id: "p-4", src: `${BASE}/resala-campus-view.jpeg`, ar: "واجهة المبنى المدرسي", en: "School Building" },
];

export const CAMPUS_VIDEOS: CampusVideo[] = Array.from({ length: 17 }, (_, i) => {
  const num = String(i + 1).padStart(2, "0");
  return {
    id: `v-${num}`,
    num,
    src: `${BASE}/resala-video-${num}.mp4`,
    ar: `فيديو من داخل المدرسة ${num}`,
    en: `Campus Video ${num}`,
  };
});

type TabKey = "photo" | "video";

function PhotoLightbox({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: CampusPhoto[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
}) {
  const { lang, dir } = useLanguage();
  const ar = lang === "ar";
  const current = photos[index];
  const total = photos.length;
  const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;

  const go = useCallback(
    (delta: number) => onIndex((index + delta + total) % total),
    [index, onIndex, total]
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(ar ? -1 : 1);
      else if (e.key === "ArrowLeft") go(ar ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [ar, go, onClose]);

  if (!current || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="lp-sb-backdrop"
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={ar ? current.ar : current.en}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lp-sb-bar">
        <div className="lp-sb-meta">
          <span className="lp-sb-badge">
            <Images size={13} />
            <span>{ar ? "صورة" : "Photo"}</span>
          </span>
          <strong>{ar ? current.ar : current.en}</strong>
        </div>
        <div className="lp-sb-bar-end">
          <span className="lp-sb-counter" dir="ltr">
            {index + 1} / {total}
          </span>
          <button
            type="button"
            className="lp-sb-close"
            onClick={onClose}
            aria-label={ar ? "إغلاق" : "Close"}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <button type="button" className="lp-sb-arrow is-prev" onClick={() => go(-1)} aria-label={ar ? "السابق" : "Previous"}>
        <PrevIcon size={24} />
      </button>

      <div className="lp-sb-stage">
        <img key={current.src} src={current.src} alt={ar ? current.ar : current.en} className="lp-sb-media" />
      </div>

      <button type="button" className="lp-sb-arrow is-next" onClick={() => go(1)} aria-label={ar ? "التالي" : "Next"}>
        <NextIcon size={24} />
      </button>

      <div className="lp-sb-strip">
        {photos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            className={`lp-sb-thumb ${i === index ? "is-active" : ""}`}
            onClick={() => onIndex(i)}
            aria-label={ar ? p.ar : p.en}
            aria-current={i === index}
          >
            <img src={p.src} alt="" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
    </div>,
    document.body
  );
}

export function CampusMediaGallery() {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [tab, setTab] = useState<TabKey>("photo");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [videoIdx, setVideoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const dragX = useRef<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const isPhoto = tab === "photo";
  const total = isPhoto ? CAMPUS_PHOTOS.length : CAMPUS_VIDEOS.length;
  const activeIdx = isPhoto ? photoIdx : videoIdx;
  const currentPhoto = CAMPUS_PHOTOS[photoIdx];
  const currentVideo = CAMPUS_VIDEOS[videoIdx];
  const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;

  useEffect(() => {
    const strip = stripRef.current;
    const activeEl = strip?.querySelector<HTMLElement>(`[data-active="true"]`);
    if (!strip || !activeEl) return;
    // Scroll ONLY the horizontal thumbnail strip (never scroll the page vertically)
    if (strip.scrollWidth <= strip.clientWidth) return;
    const targetLeft = activeEl.offsetLeft - (strip.clientWidth - activeEl.offsetWidth) / 2;
    strip.scrollTo({ left: targetLeft, behavior: "smooth" });
  }, [activeIdx, tab]);

  function step(delta: number) {
    if (isPhoto) {
      setPhotoIdx((cur) => (cur + delta + CAMPUS_PHOTOS.length) % CAMPUS_PHOTOS.length);
    } else {
      setVideoIdx((cur) => (cur + delta + CAMPUS_VIDEOS.length) % CAMPUS_VIDEOS.length);
    }
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!isPhoto) return;
    dragX.current = e.clientX;
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!isPhoto || dragX.current === null) return;
    const dx = e.clientX - dragX.current;
    dragX.current = null;
    if (Math.abs(dx) < 50) return;
    step(dx > 0 ? (ar ? 1 : -1) : ar ? -1 : 1);
  }

  return (
    <div className="lp-album-wrap lp-reveal">
      <div className="lp-album-paper">
        <span className="lp-album-tape t1" aria-hidden="true" />
        <span className="lp-album-tape t2" aria-hidden="true" />
        <div className="lp-album-rings" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </div>

        <header className="lp-album-head">
          <div>
            <span className="lp-album-eyebrow">
              {ar ? "ألبوم الذكريات والحياة اليومية" : "CAMPUS SCRAPBOOK"}
            </span>
            <h3>{ar ? "جولة حقيقية داخل مدرسة رسالة" : "A real look inside Resala Schools"}</h3>
          </div>

          <div className="lp-album-tabs" role="tablist" aria-label={ar ? "تصفية الألبوم" : "Filter album"}>
            <button
              type="button"
              role="tab"
              aria-selected={isPhoto}
              className={`lp-album-tab ${isPhoto ? "is-on" : ""}`}
              onClick={() => setTab("photo")}
            >
              <Images size={14} />
              <span>{ar ? "الصور" : "Photos"}</span>
              <b>{CAMPUS_PHOTOS.length}</b>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isPhoto}
              className={`lp-album-tab ${!isPhoto ? "is-on" : ""}`}
              onClick={() => setTab("video")}
            >
              <Film size={14} />
              <span>{ar ? "الفيديوهات" : "Videos"}</span>
              <b>{CAMPUS_VIDEOS.length}</b>
            </button>
          </div>
        </header>

        <div className="lp-album-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
          <button
            type="button"
            className="lp-album-arrow is-prev"
            onClick={() => step(-1)}
            aria-label={ar ? "السابق" : "Previous"}
          >
            <PrevIcon size={22} />
          </button>

          <figure className="lp-album-card">
            <span className="lp-album-card-tape" aria-hidden="true" />
            <div className="lp-album-media">
              {isPhoto ? (
                <>
                  <img
                    key={currentPhoto.src}
                    src={currentPhoto.src}
                    alt={ar ? currentPhoto.ar : currentPhoto.en}
                    loading="lazy"
                    decoding="async"
                    onClick={() => setLightboxOpen(true)}
                  />
                  <button
                    type="button"
                    className="lp-album-zoom"
                    onClick={() => setLightboxOpen(true)}
                    aria-label={ar ? "عرض بملء الشاشة" : "Open fullscreen"}
                  >
                    <Maximize2 size={16} />
                  </button>
                </>
              ) : (
                <video
                  key={currentVideo.src}
                  src={`${currentVideo.src}#t=0.5`}
                  controls
                  playsInline
                  preload="metadata"
                />
              )}
            </div>

            <figcaption className="lp-album-cap">
              <div>
                <span className="lp-album-kind">
                  {isPhoto ? <Images size={13} /> : <Film size={13} />}
                  {isPhoto ? (ar ? "صورة" : "Photo") : ar ? "فيديو" : "Video"}
                </span>
                <strong>{ar ? (isPhoto ? currentPhoto.ar : currentVideo.ar) : isPhoto ? currentPhoto.en : currentVideo.en}</strong>
              </div>
              <span className="lp-album-stamp" dir="ltr">
                {String(activeIdx + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
            </figcaption>
          </figure>

          <button
            type="button"
            className="lp-album-arrow is-next"
            onClick={() => step(1)}
            aria-label={ar ? "التالي" : "Next"}
          >
            <NextIcon size={22} />
          </button>
        </div>

        {/* Selector: single horizontal hidden-scrollbar strip for both photos and videos */}
        {isPhoto ? (
          <div
            ref={stripRef}
            className="lp-album-vid-strip lp-album-thumbs-centered"
            aria-label={ar ? "قائمة جميع الصور" : "All photos list"}
          >
            {CAMPUS_PHOTOS.map((p, i) => {
              const active = i === photoIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-active={active}
                  className={`lp-album-thumb ${active ? "is-active" : ""}`}
                  onClick={() => setPhotoIdx(i)}
                  aria-label={ar ? p.ar : p.en}
                  aria-current={active}
                >
                  <img src={p.src} alt="" loading="lazy" decoding="async" />
                </button>
              );
            })}
          </div>
        ) : (
          <div
            ref={stripRef}
            className="lp-album-vid-strip"
            aria-label={ar ? "قائمة جميع الفيديوهات" : "All videos list"}
          >
            {CAMPUS_VIDEOS.map((v, i) => {
              const active = i === videoIdx;
              return (
                <button
                  key={v.id}
                  type="button"
                  data-active={active}
                  className={`lp-album-thumb ${active ? "is-active" : ""}`}
                  onClick={() => setVideoIdx(i)}
                  aria-label={ar ? v.ar : v.en}
                  aria-current={active}
                >
                  <video
                    src={`${v.src}#t=0.5`}
                    preload="metadata"
                    muted
                    playsInline
                    tabIndex={-1}
                  />
                  <span className="lp-album-thumb-tag" aria-hidden="true">
                    <Play size={9} fill="currentColor" />
                    {v.num}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {lightboxOpen && (
        <PhotoLightbox
          photos={CAMPUS_PHOTOS}
          index={photoIdx}
          onIndex={setPhotoIdx}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}
