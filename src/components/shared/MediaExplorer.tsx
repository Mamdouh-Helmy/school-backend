// components/shared/MediaExplorer.tsx
"use client";

import { useEffect, useRef, useState, type TouchEvent } from "react";
import {
  ArrowLeft, ChevronLeft, ChevronRight, Download, Edit3, FileText, FolderOpen,
  GalleryHorizontal, LayoutGrid, Maximize2, Play, Trash2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";
import { MediaLightbox, getExt } from "@/components/shared/MediaCards";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

type Kind = "image" | "video" | "document";

export interface ExplorerAlbum { _id: string; title: string; section?: string; date: string; mediaCount?: number }
export interface ExplorerMedia {
  _id: string;
  album?: { _id: string; title?: string } | string | null;
  kind: Kind;
  section?: string;
  url: string;
  createdAt: string;
}

interface Props {
  albums: ExplorerAlbum[];
  media: ExplorerMedia[];
  loading?: boolean;
  version?: unknown;
  onAlbumChange?: (albumId: string) => void;
  onEditAlbum?: (a: ExplorerAlbum) => void;
  onDeleteAlbum?: (a: ExplorerAlbum) => void;
  onEditMedia?: (m: ExplorerMedia) => void;
  onDeleteMedia?: (m: ExplorerMedia) => void;
}

const albumIdOf = (m: ExplorerMedia) => (typeof m.album === "string" ? m.album : m.album?._id ?? "");

function Visual({ m }: { m: ExplorerMedia }) {
  return m.kind === "video"
    ? <video src={`${m.url}#t=0.1`} preload="metadata" muted playsInline />
    : <img src={m.url} alt="" loading="lazy" />;
}

export function MediaExplorer({
  albums, media, loading: loadingProp = false, version, onAlbumChange, onEditAlbum, onDeleteAlbum, onEditMedia, onDeleteMedia,
}: Props) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [openId, setOpenId] = useState<string | null>(null);
  const [albumMedia, setAlbumMedia] = useState<ExplorerMedia[]>([]);
  const [loading, setLoading] = useState(false);
  const isLoading = Boolean(loadingProp || loading);
  const [view, setView] = useState<"slide" | "grid">("slide");
  const [at, setAt] = useState(0);
  const [lb, setLb] = useState<number | null>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const touchX = useRef(0);

  const album = albums.find((a) => a._id === openId);
  const source = openId ? albumMedia : media;
  const visual = source.filter((m) => m.kind !== "document");
  const docs = source.filter((m) => m.kind === "document");
  const index = Math.min(at, Math.max(visual.length - 1, 0));
  const current = visual[index];

  useEffect(() => {
    if (openId && !albums.some((a) => a._id === openId)) { setOpenId(null); onAlbumChange?.(""); }
  }, [albums, openId, onAlbumChange]);

  useEffect(() => {
    if (!openId) { setAlbumMedia([]); return; }
    let live = true;
    setLoading(true);
    apiFetch<{ media: ExplorerMedia[] }>(`/api/albums/${openId}`)
      .then((r) => live && setAlbumMedia(r.media || []))
      .catch(() => live && setAlbumMedia([]))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [openId, version]);

  // المصغّرة النشطة تفضل ظاهرة (من غير ما الصفحة نفسها تتحرك)
  useEffect(() => {
    const strip = thumbs.current;
    const el = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !el) return;
    const a = el.getBoundingClientRect();
    const b = strip.getBoundingClientRect();
    strip.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: "smooth" });
  }, [index, openId]);

  function open(id: string) {
    setAlbumMedia([]); setOpenId(id); setAt(0); setView("slide"); onAlbumChange?.(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function back() { setOpenId(null); onAlbumChange?.(""); }
  const go = (d: number) => setAt((index + d + visual.length) % visual.length);

  function onTouchEnd(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 45) go((dx > 0) === ar ? 1 : -1);
  }

  const actions = (m: ExplorerMedia) =>
    (onEditMedia || onDeleteMedia) && (
      <div className="mv-actions">
        {onEditMedia && <button type="button" aria-label={t.common.edit} onClick={() => onEditMedia(m)}><Edit3 size={15} /></button>}
        {onDeleteMedia && <button type="button" className="is-danger" aria-label={t.common.delete} onClick={() => onDeleteMedia(m)}><Trash2 size={15} /></button>}
      </div>
    );

  const grid = (
    <div className="mv-grid">
      {visual.map((m, i) => (
        <div key={m._id} className="mv-tile">
          <button type="button" className="mv-open" onClick={() => setLb(i)} aria-label={`${ar ? "عرض" : "View"} ${i + 1}`}>
            <Visual m={m} />
            {m.kind === "video" && <span className="mv-play"><Play size={20} fill="currentColor" /></span>}
            <span className="mv-tag">{m.section || formatDate(m.createdAt, lang)}</span>
          </button>
          {actions(m)}
        </div>
      ))}
    </div>
  );

  const Prev = ar ? ChevronRight : ChevronLeft;
  const Next = ar ? ChevronLeft : ChevronRight;

  const slider = current && (
    <div className="mv-show">
      <div className="mv-stage" onTouchStart={(e) => (touchX.current = e.touches[0].clientX)} onTouchEnd={onTouchEnd}>
        {current.kind === "image" && <img className="mv-blur" src={current.url} alt="" aria-hidden="true" />}
        {current.kind === "video"
          ? <video key={current.url} className="mv-main" src={current.url} controls playsInline />
          : <img key={current.url} className="mv-main" src={current.url} alt="" />}
        {visual.length > 1 && (
          <>
            <button type="button" className="mv-nav is-prev" onClick={() => go(-1)} aria-label={ar ? "السابق" : "Previous"}><Prev size={24} /></button>
            <button type="button" className="mv-nav is-next" onClick={() => go(1)} aria-label={ar ? "التالي" : "Next"}><Next size={24} /></button>
          </>
        )}
        {actions(current)}
        <button type="button" className="mv-full" onClick={() => setLb(index)} aria-label={ar ? "تكبير" : "Full screen"}><Maximize2 size={16} /></button>
        <span className="mv-count" dir="ltr">{index + 1} / {visual.length}</span>
      </div>
      <div ref={thumbs} className="mv-thumbs">
        {visual.map((m, i) => (
          <button key={m._id} type="button" className={i === index ? "is-active" : ""} onClick={() => setAt(i)} aria-label={`${i + 1}`} aria-current={i === index}>
            <Visual m={m} />
            {m.kind === "video" && <Play size={14} fill="currentColor" />}
          </button>
        ))}
      </div>
    </div>
  );

  const docList = docs.length > 0 && (
    <div className="mv-docs">
      {docs.map((m) => {
        const ext = getExt({ title: "", url: m.url }).toUpperCase() || "FILE";
        return (
          <div key={m._id} className="mv-doc">
            <a href={m.url} target="_blank" rel="noreferrer">
              <FileText size={22} />
              <span><b>{ar ? `مستند ${ext}` : `${ext} document`}</b><small>{formatDate(m.createdAt, lang)}</small></span>
              <Download size={16} />
            </a>
            {actions(m)}
          </div>
        );
      })}
    </div>
  );

  const empty = source.length === 0 && (
    isLoading ? <NotebookLoader variant="card" label={t.common.loading} /> : <div className="empty-state">{t.common.noData}</div>
  );
  const lightbox = lb !== null && visual[lb] && (
    <MediaLightbox
      items={visual.map((m) => ({ title: "", url: m.url, kind: m.kind === "video" ? "video" as const : "image" as const }))}
      index={lb} onIndex={setLb} onClose={() => setLb(null)}
    />
  );

  if (openId && album) {
    return (
      <div className="mv">
        <header className="mv-head">
          <button type="button" className="btn-outline" onClick={back}>
            <ArrowLeft size={16} style={{ scale: ar ? "-1 1" : undefined }} />{t.parent.backToAlbums}
          </button>
          <div className="mv-head-text">
            <h2 dir="auto">{album.title}</h2>
            <p>{album.section ? `${album.section}، ` : ""}{formatDate(album.date, lang)}</p>
          </div>
          {onEditAlbum && <button type="button" className="btn-outline" onClick={() => onEditAlbum(album)}><Edit3 size={14} />{t.common.edit}</button>}
          {onDeleteAlbum && <button type="button" className="btn-danger-soft" onClick={() => onDeleteAlbum(album)}><Trash2 size={14} />{t.common.delete}</button>}
        </header>

        {visual.length > 1 && (
          <div className="nx-seg mv-switch">
            <button type="button" className={view === "slide" ? "is-active" : ""} onClick={() => setView("slide")}><GalleryHorizontal size={15} /> {ar ? "عرض شرائح" : "Slides"}</button>
            <button type="button" className={view === "grid" ? "is-active" : ""} onClick={() => setView("grid")}><LayoutGrid size={15} /> {ar ? "شبكة" : "Grid"}</button>
          </div>
        )}
        {empty}
        {view === "grid" && visual.length > 1 ? grid : slider}
        {docList}
        {lightbox}
      </div>
    );
  }

  return (
    <div className="mv">
      {albums.length > 0 && (
        <div className="mv-albums">
          {albums.map((a) => {
            const covers = media.filter((m) => albumIdOf(m) === a._id && m.kind !== "document").slice(0, 3);
            return (
              <div key={a._id} className="mv-album">
                <button type="button" onClick={() => open(a._id)}>
                  <span className="mv-pile">
                    {covers.length ? covers.map((m) => <span key={m._id}><Visual m={m} /></span>) : <span><FolderOpen size={34} /></span>}
                  </span>
                  <strong dir="auto">{a.title}</strong>
                  <small>{a.mediaCount ?? 0} {ar ? "ملف" : "files"}{a.section ? `، ${a.section}` : ""}</small>
                </button>
                {(onEditAlbum || onDeleteAlbum) && (
                  <div className="mv-actions">
                    {onEditAlbum && <button type="button" aria-label={t.common.edit} onClick={() => onEditAlbum(a)}><Edit3 size={15} /></button>}
                    {onDeleteAlbum && <button type="button" className="is-danger" aria-label={t.common.delete} onClick={() => onDeleteAlbum(a)}><Trash2 size={15} /></button>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <h3 className="panel-title">{t.parent.allMediaTitle}</h3>
      {empty}
      {grid}
      {docList}
      {lightbox}
    </div>
  );
}