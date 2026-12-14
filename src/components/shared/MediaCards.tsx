// src/components/shared/MediaCards.tsx  (ملف جديد)
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FileText, Play, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatDate } from "@/lib/api";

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
      <button type="button" className="mc-thumb" aria-label={m.title || (ar ? "عرض" : "View")}
        onClick={() => { setFailed(false); setOpen(true); }}>
        {m.kind === "image" ? (
          <img src={m.url} alt={m.title || ""} loading="lazy" />
        ) : (
          <>
            <video src={`${m.url}#t=0.1`} preload="metadata" muted playsInline />
            <span className="mc-play"><Play size={22} fill="currentColor" /></span>
          </>
        )}
      </button>

      {open && (
        <div className="mc-light" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <button type="button" className="mc-close" aria-label={t.common.close}><X size={22} /></button>
          <div onClick={(e) => e.stopPropagation()}>
            {m.kind === "image" ? (
              <img src={m.url} alt={m.title || ""} />
            ) : failed ? (
              <p>
                {ar ? "المتصفح مقدرش يشغّل الفيديو. " : "The browser couldn't play this video. "}
                <a href={m.url} target="_blank" rel="noreferrer">{ar ? "افتح الملف" : "Open file"}</a>
              </p>
            ) : (
              <video src={m.url} controls autoPlay playsInline onError={() => setFailed(true)} />
            )}
          </div>
        </div>
      )}
    </>
  );
}

export interface NoticeData {
  type: string; title: string; body?: string; publishAt: string;
  attachments?: { title: string; url: string }[];
}

export function AnnouncementCard({ item, actions }: { item: NoticeData; actions?: ReactNode }) {
  const { lang, t } = useLanguage();
  const d = new Date(item.publishAt);
  const locale = lang === "ar" ? "ar-EG" : "en-GB";
  return (
    <article className={`mc-notice is-${item.type}`}>
      <time className="mc-date" dateTime={item.publishAt} title={formatDate(item.publishAt, lang)}>
        <b>{d.toLocaleDateString(locale, { day: "numeric" })}</b>
        <span>{d.toLocaleDateString(locale, { month: "short" })}</span>
      </time>
      <div className="mc-notice-body">
        <div className="mc-row">
          <span className="mc-tag">{t.common.announcementTypeLabels[item.type] ?? item.type}</span>
          {actions}
        </div>
        <h3>{item.title}</h3>
        {item.body && <p>{item.body}</p>}
        {!!item.attachments?.length && (
          <div className="attachment-row">
            {item.attachments.map((a, i) => (
              <a key={i} className="attachment-chip" href={a.url} target="_blank" rel="noreferrer">
                <FileText size={14} />{a.title}
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}