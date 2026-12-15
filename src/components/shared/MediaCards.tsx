"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  FileText, Play, X, ChevronDown, ChevronLeft, ChevronRight, Download, ZoomIn,
  Newspaper, Megaphone, CalendarDays, Sun, CalendarRange,
  ClipboardList, ScrollText, Trophy, Image as ImageIcon, Film, type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatDate } from "@/lib/api";

/* ------------------------------------------------------------------ */
/* MediaThumb (معرض الألبومات)                                         */
/* ------------------------------------------------------------------ */
export interface ThumbMedia { kind: "image" | "video" | "document"; title?: string; url: string }

export function MediaThumb({ m }: { m: ThumbMedia }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (m.kind === "document") {
    return (
      <a className="mc-thumb mc-doc" href={m.url} target="_blank" rel="noreferrer">
        <FileText size={40} /><span>{t.common.download}</span>
      </a>
    );
  }

  return (
    <>
      <button type="button" className="mc-thumb" aria-label={ar ? "عرض" : "View"}
        onClick={() => { setFailed(false); setOpen(true); }}>
        {m.kind === "image" ? (
          <img src={m.url} alt="" loading="lazy" />
        ) : (
          <>
            <video src={`${m.url}#t=0.1`} preload="metadata" muted playsInline />
            <span className="mc-play"><Play size={22} fill="currentColor" /></span>
          </>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="mc-light" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
            <button type="button" className="mc-close" aria-label={t.common.close}><X size={22} /></button>
            <div onClick={(e) => e.stopPropagation()}>
              {m.kind === "image" ? (
                <img src={m.url} alt="" />
              ) : failed ? (
                <p>
                  {ar ? "المتصفح مقدرش يشغّل الفيديو. " : "The browser couldn't play this video. "}
                  <a href={m.url} target="_blank" rel="noreferrer">{ar ? "افتح الملف" : "Open file"}</a>
                </p>
              ) : (
                <video src={m.url} controls autoPlay playsInline onError={() => setFailed(true)} />
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
export interface NoticeAttachment { title: string; url: string }

export interface NoticeData {
  type: string; title: string; body?: string; publishAt: string;
  attachments?: NoticeAttachment[];
}

type AttKind = "image" | "video" | "file";

const IMAGE_EXT = ["jpg", "jpeg", "png", "gif", "webp", "avif", "svg", "bmp"];
const VIDEO_EXT = ["mp4", "webm", "mov", "m4v", "ogv", "ogg", "mkv"];
/** أكتر من كده بنعرض slider بدل الشبكة */
const SLIDER_MIN = 5;

function extOf(s: string): string {
  const p = s.split("?")[0].split("#")[0];
  const i = p.lastIndexOf(".");
  const e = i > -1 ? p.slice(i + 1).toLowerCase() : "";
  return e.length > 0 && e.length <= 4 ? e : "";
}

export function getExt(a: NoticeAttachment): string {
  return extOf(a.title) || extOf(a.url);
}

/** لو `kind` متحدد صراحة بيتستخدم، وإلا بنخمّن من الامتداد / الرابط */
export function kindOf(a: NoticeAttachment & { kind?: AttKind }): AttKind {
  if (a.kind) return a.kind;
  const ext = getExt(a);
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (a.url.includes("/video/upload/")) return "video";
  if (a.url.includes("/image/upload/")) return "image";
  return "file";
}

/** "أمس" / "منذ 3 أيام" / "Today"... وبترجع null لو التاريخ بعيد (أكتر من 30 يوم) */
function relativeLabel(iso: string, locale: string): string | null {
  const days = Math.round(
    (new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000
  );
  if (Math.abs(days) > 30) return null;
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day");
}

const TYPE_ICON: Record<string, LucideIcon> = {
  news: Newspaper,
  announcement: Megaphone,
  event: CalendarDays,
  holiday: Sun,
  calendar: CalendarRange,
  exam_schedule: ClipboardList,
  rule: ScrollText,
  document: FileText,
  activity: Trophy,
};

/* ------------------------------------------------------------------ */
/* Tile واحد (صورة أو فيديو)                                            */
/* ------------------------------------------------------------------ */
function MediaTile({ a, n, onOpen }: { a: NoticeAttachment; n?: number; onOpen: () => void }) {
  const { lang } = useLanguage();
  const k = kindOf(a);
  return (
    <button
      type="button"
      className={`mc-tile is-${k}`}
      onClick={onOpen}
      aria-label={`${lang === "ar" ? "عرض" : "View"} ${n ?? ""}`.trim()}
    >
      {k === "image" ? (
        <img src={a.url} alt="" loading="lazy" />
      ) : (
        <>
          <video src={`${a.url}#t=0.1`} preload="metadata" muted playsInline />
          <span className="mc-tile-play"><Play size={20} fill="currentColor" /></span>
        </>
      )}
      {k === "image" && <span className="mc-tile-zoom" aria-hidden="true"><ZoomIn size={15} /></span>}
      {n !== undefined && <span className="mc-tile-n" aria-hidden="true">{n}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Slider (لما المرفقات كتيرة)                                          */
/* ------------------------------------------------------------------ */
function MediaSlider({ items, onOpen }: { items: NoticeAttachment[]; onOpen: (i: number) => void }) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const trackRef = useRef<HTMLDivElement>(null);
  const [s, setS] = useState({ start: true, end: false, p: 0, w: 100 });

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    const next = {
      start: pos < 4,
      end: pos >= max - 4,
      p: max > 0 ? Math.min(1, pos / max) : 0,
      w: Math.min(100, (el.clientWidth / Math.max(el.scrollWidth, 1)) * 100),
    };
    setS((prev) =>
      prev.start === next.start && prev.end === next.end &&
      Math.abs(prev.p - next.p) < 0.005 && Math.abs(prev.w - next.w) < 0.5
        ? prev
        : next
    );
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [update, items.length]);

  /** dir: 1 = لقدّام (حسب اتجاه اللغة)، -1 = لورا */
  function page(dir: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * (ar ? -1 : 1) * el.clientWidth * 0.85, behavior: "smooth" });
  }

  function onKeyDown(e: RKeyboardEvent<HTMLDivElement>) {
    const el = trackRef.current;
    if (!el) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      el.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * el.clientWidth * 0.85, behavior: "smooth" });
    }
  }

  const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;
  const images = items.filter((a) => kindOf(a) === "image").length;
  const videos = items.length - images;

  return (
    <div className="mc-slider" style={{ ["--w" as string]: s.w, ["--p" as string]: s.p }}>
      <div className="mc-slider-stage">
        <div
          ref={trackRef}
          className="mc-slider-track"
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={ar ? "معرض الصور والفيديو" : "Photo and video gallery"}
          onKeyDown={onKeyDown}
        >
          {items.map((a, i) => (
            <MediaTile key={`${a.url}-${i}`} a={a} n={i + 1} onOpen={() => onOpen(i)} />
          ))}
        </div>

        <button type="button" className="mc-slider-nav is-prev" onClick={() => page(-1)}
          disabled={s.start} aria-label={ar ? "السابق" : "Previous"}>
          <PrevIcon size={20} />
        </button>
        <button type="button" className="mc-slider-nav is-next" onClick={() => page(1)}
          disabled={s.end} aria-label={ar ? "التالي" : "Next"}>
          <NextIcon size={20} />
        </button>
      </div>

      <div className="mc-slider-foot">
        <div className="mc-slider-bar" aria-hidden="true"><i /></div>
        <span className="mc-slider-count">
          {images > 0 && (
            <span><ImageIcon size={13} /> {images} {ar ? "صورة" : images === 1 ? "photo" : "photos"}</span>
          )}
          {videos > 0 && (
            <span><Film size={13} /> {videos} {ar ? "فيديو" : videos === 1 ? "video" : "videos"}</span>
          )}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lightbox بأسهم وعدّاد وشريط مصغّرات (من غير اسم الملف)                */
/* ------------------------------------------------------------------ */
export function MediaLightbox({
  items, index, onIndex, onClose,
}: {
  items: (NoticeAttachment & { kind?: AttKind })[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { lang, dir, t } = useLanguage();
  const ar = lang === "ar";
  const stripRef = useRef<HTMLDivElement>(null);
  const cur = items[index];
  const total = items.length;
  const isVideo = kindOf(cur) === "video";
  const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;

  const go = (d: number) => onIndex((index + d + total) % total);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (total > 1 && e.key === "ArrowRight") go(ar ? -1 : 1);
      else if (total > 1 && e.key === "ArrowLeft") go(ar ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, total, ar]);

  // خلّي المصغّرة النشطة في النص
  useEffect(() => {
    const active = stripRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    active?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [index]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="mc-lb" dir={dir} role="dialog" aria-modal="true" onClick={onClose}>
      <button type="button" className="mc-lb-close" aria-label={t.common.close} onClick={onClose}>
        <X size={22} />
      </button>

      {total > 1 && (
        <>
          <button type="button" className="mc-lb-nav is-prev" aria-label={ar ? "السابق" : "Previous"}
            onClick={(e) => { e.stopPropagation(); go(-1); }}>
            <PrevIcon size={26} />
          </button>
          <button type="button" className="mc-lb-nav is-next" aria-label={ar ? "التالي" : "Next"}
            onClick={(e) => { e.stopPropagation(); go(1); }}>
            <NextIcon size={26} />
          </button>
        </>
      )}

      <div className="mc-lb-stage" onClick={(e) => e.stopPropagation()}>
        {isVideo ? (
          <video key={cur.url} src={cur.url} controls autoPlay playsInline />
        ) : (
          <img key={cur.url} src={cur.url} alt="" />
        )}
      </div>

      <div className="mc-lb-bar" onClick={(e) => e.stopPropagation()}>
        {total > 1 && <span className="mc-lb-count">{index + 1} / {total}</span>}
        <a href={cur.url} target="_blank" rel="noreferrer" download>
          <Download size={15} /> {ar ? "تحميل" : "Download"}
        </a>
      </div>

      {total > 1 && (
        <div ref={stripRef} className="mc-lb-strip" onClick={(e) => e.stopPropagation()}>
          {items.map((a, i) => {
            const k = kindOf(a);
            return (
              <button
                key={`${a.url}-${i}`}
                type="button"
                className={`mc-lb-th ${i === index ? "is-active" : ""}`}
                data-active={i === index}
                onClick={() => onIndex(i)}
                aria-label={`${i + 1}`}
                aria-current={i === index}
              >
                {k === "image" ? (
                  <img src={a.url} alt="" loading="lazy" />
                ) : (
                  <>
                    <video src={`${a.url}#t=0.1`} preload="metadata" muted playsInline />
                    <Play size={14} fill="currentColor" />
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* معاينة المرفقات (تتستخدم في الفورمات بعد الرفع)                       */
/* ------------------------------------------------------------------ */
export function AttachmentPreview({
  items, onRemove,
}: {
  items: NoticeAttachment[];
  onRemove?: (index: number) => void;
}) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  if (!items.length) return null;

  return (
    <ul className="mc-prev">
      {items.map((a, i) => {
        const k = kindOf(a);
        const ext = getExt(a);
        return (
          <li key={`${a.url}-${i}`} className="mc-prev-item">
            <span className={`mc-prev-thumb is-${k}`}>
              {k === "image" && <img src={a.url} alt="" loading="lazy" />}
              {k === "video" && (
                <>
                  <video src={`${a.url}#t=0.1`} preload="metadata" muted playsInline />
                  <Play size={14} fill="currentColor" />
                </>
              )}
              {k === "file" && <b>{ext ? ext.toUpperCase() : "FILE"}</b>}
            </span>
            {/* الصور والفيديو من غير اسم، المستندات بس بتتعرض باسمها */}
            <span className="mc-prev-name" dir="auto">
              {k === "file" ? a.title : k === "video" ? (ar ? "فيديو" : "Video") : ar ? "صورة" : "Image"}
            </span>
            {onRemove && (
              <button type="button" className="mc-prev-x" onClick={() => onRemove(i)}
                aria-label={ar ? "حذف المرفق" : "Remove attachment"}>
                <X size={14} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* AnnouncementCard                                                    */
/* ------------------------------------------------------------------ */
export function AnnouncementCard({ item, actions }: { item: NoticeData; actions?: ReactNode }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [expanded, setExpanded] = useState(false);
  const [lbIndex, setLbIndex] = useState<number | null>(null);

  const d = new Date(item.publishAt);
  const locale = ar ? "ar-EG" : "en-GB";
  const Icon = TYPE_ICON[item.type] ?? Megaphone;
  const ago = relativeLabel(item.publishAt, locale);
  const isLong = !!item.body && (item.body.length > 240 || item.body.split("\n").length > 4);

  const all = item.attachments ?? [];
  const media = all.filter((a) => kindOf(a) !== "file");
  const files = all.filter((a) => kindOf(a) === "file");

  return (
    <article className={`mc-notice is-${item.type}`}>
      <span className="mc-tape" aria-hidden="true" />

      <time className="mc-leaf" dateTime={item.publishAt} title={formatDate(item.publishAt, lang)}>
        <span>{d.toLocaleDateString(locale, { month: "short" })}</span>
        <b>{d.toLocaleDateString(locale, { day: "numeric" })}</b>
        <small>{d.toLocaleDateString(locale, { year: "numeric" })}</small>
      </time>

      <div className="mc-notice-body">
        <header className="mc-row">
          <span className="mc-tag">
            <Icon size={14} />
            {t.common.announcementTypeLabels[item.type] ?? item.type}
          </span>
          {ago && <span className="mc-ago">{ago}</span>}
          {actions && <div className="mc-actions">{actions}</div>}
        </header>

        <h3>{item.title}</h3>

        {item.body && (
          <>
            <p className={`mc-text ${isLong && !expanded ? "is-clamped" : ""}`}>{item.body}</p>
            {isLong && (
              <button
                type="button"
                className={`mc-more ${expanded ? "is-open" : ""}`}
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
              >
                {expanded ? (ar ? "عرض أقل" : "Show less") : ar ? "عرض المزيد" : "Show more"}
                <ChevronDown size={15} />
              </button>
            )}
          </>
        )}

        {/* صور وفيديوهات: شبكة (1-4) أو slider (5+) */}
        {media.length > 0 &&
          (media.length >= SLIDER_MIN ? (
            <MediaSlider items={media} onOpen={setLbIndex} />
          ) : (
            <div className={`mc-media is-${media.length}`}>
              {media.map((a, i) => (
                <MediaTile key={`${a.url}-${i}`} a={a} onOpen={() => setLbIndex(i)} />
              ))}
            </div>
          ))}

        {/* الملفات: كروت مدمجة */}
        {files.length > 0 && (
          <div className="mc-files">
            {files.map((a, i) => {
              const ext = getExt(a);
              return (
                <a key={`${a.url}-${i}`} className="mc-file" href={a.url} target="_blank" rel="noreferrer">
                  <span className="mc-file-ico" aria-hidden="true">
                    <FileText size={22} />
                    <i>{ext ? ext.toUpperCase() : "FILE"}</i>
                  </span>
                  <span className="mc-file-info">
                    <strong dir="auto">{a.title}</strong>
                    <small>{ar ? "اضغط للتحميل" : "Click to download"}</small>
                  </span>
                  <Download size={18} className="mc-file-dl" />
                </a>
              );
            })}
          </div>
        )}
      </div>

      {lbIndex !== null && (
        <MediaLightbox
          items={media}
          index={lbIndex}
          onIndex={setLbIndex}
          onClose={() => setLbIndex(null)}
        />
      )}
    </article>
  );
}