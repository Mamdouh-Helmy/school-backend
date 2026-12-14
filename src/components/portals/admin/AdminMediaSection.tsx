// admin/AdminMediaSection.tsx  (ملف جديد)
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { MediaThumb } from "@/components/shared/MediaCards";

type Kind = "image" | "video" | "document";
type Album = { _id: string; title: string; section?: string; date: string; mediaCount?: number };
type Media = { _id: string; album?: string | { _id: string } | null; kind: Kind; title?: string; section?: string; url: string; createdAt: string };
const NO_ALBUM = { title: "", section: "", date: "" };
const NO_MEDIA = { album: "", kind: "image" as Kind, title: "", section: "", url: "", key: "" };
const albumOf = (m: Media) => (typeof m.album === "string" ? m.album : m.album?._id ?? "");

export function AdminMediaSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [alb, setAlb] = useState(NO_ALBUM);
  const [med, setMed] = useState(NO_MEDIA);
  const [albId, setAlbId] = useState<string | null>(null);
  const [medId, setMedId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fail = useCallback((e: unknown) => setMsg({ ok: false, text: e instanceof Error ? e.message : t.common.errorGeneric }), [t.common.errorGeneric]);

  const load = useCallback(async () => {
    try {
      const [a, m] = await Promise.all([
        apiFetch<{ items: Album[] }>("/api/albums"),
        apiFetch<{ items: Media[] }>("/api/media?limit=60"),
      ]);
      setAlbums(a.items || []);
      setMedia(m.items || []);
    } catch (e) { fail(e); }
  }, [fail]);
  useEffect(() => { load(); }, [load]);

  async function send(url: string, method: string, data?: object) {
    setMsg(null);
    try {
      await apiFetch(url, { method, ...(data && { body: JSON.stringify(data) }) });
      setMsg({ ok: true, text: t.common.successSaved });
      await load();
      return true;
    } catch (e) { fail(e); return false; }
  }

  const resetAlbum = () => { setAlbId(null); setAlb(NO_ALBUM); };
  const resetMedia = () => { setMedId(null); setMed(NO_MEDIA); };

  async function saveAlbum(e: FormEvent) {
    e.preventDefault();
    const data = {
      title: alb.title,
      ...(alb.date && { date: alb.date }),
      ...(albId ? { section: alb.section || null } : alb.section && { section: alb.section }),
    };
    if (await send(albId ? `/api/albums/${albId}` : "/api/albums", albId ? "PATCH" : "POST", data)) resetAlbum();
  }

  async function saveMedia(e: FormEvent) {
    e.preventDefault();
    const data = medId
      ? { album: med.album || null, title: med.title, section: med.section }
      : {
          kind: med.kind, url: med.url,
          ...(med.album && { album: med.album }), ...(med.title && { title: med.title }),
          ...(med.section && { section: med.section }), ...(med.key && { storageKey: med.key }),
        };
    if (await send(medId ? `/api/media/${medId}` : "/api/media", medId ? "PATCH" : "POST", data)) resetMedia();
  }

  async function remove(url: string, subject: string) {
    if (await confirm({ message: t.common.confirmDelete, subject })) await send(url, "DELETE");
  }

  const shown = filter ? media.filter((m) => albumOf(m) === filter) : media;

  return (
    <div>
      {msg && <div className={`alert-box alert-box--${msg.ok ? "success" : "error"}`}>{msg.text}</div>}
      <div className="mc-forms">
        <form className="panel-card" onSubmit={saveAlbum}>
          <h2 className="panel-title mc-title">{albId ? (ar ? "تعديل الألبوم" : "Edit album") : t.admin.media.createAlbum}</h2>
          <div className="form-field">
            <label className="form-label">{t.admin.media.albumTitle}</label>
            <input required className="form-input" value={alb.title} onChange={(e) => setAlb({ ...alb, title: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">{t.admin.media.section}</label>
            <input className="form-input" value={alb.section} onChange={(e) => setAlb({ ...alb, section: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">{t.common.date}</label>
            <input type="date" className="form-input" value={alb.date} onChange={(e) => setAlb({ ...alb, date: e.target.value })} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-pill-blue"><Plus size={15} />{albId ? t.common.save : t.admin.media.createAlbum}</button>
            {albId && <button type="button" className="btn-outline" onClick={resetAlbum}>{t.common.cancel}</button>}
          </div>
        </form>

        <form className="panel-card" id="media-form" onSubmit={saveMedia}>
          <h2 className="panel-title mc-title">{medId ? (ar ? "تعديل الملف" : "Edit file") : t.admin.media.uploadMedia}</h2>
          {!medId && (
            <>
              <div className="form-field">
                <label className="form-label">{t.admin.media.kind}</label>
                <Select className="form-select" value={med.kind} onChange={(e) => setMed({ ...med, kind: e.target.value as Kind, url: "", key: "" })}>
                  <option value="image">{t.admin.media.image}</option>
                  <option value="video">{t.admin.media.video}</option>
                  <option value="document">{t.admin.media.document}</option>
                </Select>
              </div>
              <div className="form-field">
                <FileUploader kind={med.kind}
                  accept={med.kind === "video" ? "video/mp4,video/webm" : med.kind === "image" ? "image/*" : undefined}
                  onUploaded={(r) => setMed((p) => ({ ...p, url: r.url, key: r.key, title: p.title || r.originalName.replace(/\.[^.]+$/, "") }))} />
              </div>
              <div className="form-field">
                <label className="form-label">{t.common.orPasteUrl}</label>
                <input required dir="ltr" className="form-input" value={med.url} onChange={(e) => setMed({ ...med, url: e.target.value, key: "" })} />
              </div>
            </>
          )}
          <div className="form-field">
            <label className="form-label">{t.parent.albumsTitle}</label>
            <Select className="form-select" value={med.album} onChange={(e) => setMed({ ...med, album: e.target.value })}>
              <option value="">{ar ? "بدون ألبوم" : "No album"}</option>
              {albums.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}
            </Select>
          </div>
          <div className="form-field">
            <label className="form-label">{t.admin.media.mediaTitle}</label>
            <input className="form-input" value={med.title} onChange={(e) => setMed({ ...med, title: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">{t.admin.media.section}</label>
            <input className="form-input" value={med.section} onChange={(e) => setMed({ ...med, section: e.target.value })} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-pill-blue"><Plus size={15} />{t.common.save}</button>
            {medId && <button type="button" className="btn-outline" onClick={resetMedia}>{t.common.cancel}</button>}
          </div>
        </form>
      </div>

      <div className="mc-folders">
        {albums.map((a) => (
          <div key={a._id} className={`mc-folder ${filter === a._id ? "is-on" : ""}`}>
            <button type="button" className="mc-folder-open" aria-pressed={filter === a._id} onClick={() => setFilter(filter === a._id ? "" : a._id)}>
              <strong>{a.title}</strong>
              <small>{[a.section, formatDate(a.date, lang), `(${a.mediaCount ?? 0})`].filter(Boolean).join(" · ")}</small>
            </button>
            <div className="row-actions">
              <button type="button" className="btn-outline btn-icon-sq" aria-label={t.common.edit}
                onClick={() => { setAlbId(a._id); setAlb({ title: a.title, section: a.section ?? "", date: a.date?.slice(0, 10) ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                <Edit3 size={14} />
              </button>
              <button type="button" className="btn-danger-soft btn-icon-sq" aria-label={t.common.delete} onClick={() => remove(`/api/albums/${a._id}`, a.title)}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>

      <div className="panel-card">
        <h3 className="panel-title mc-title">{t.parent.allMediaTitle} ({shown.length})</h3>
        {shown.length === 0 && <div className="empty-state">{t.common.noData}</div>}
        <div className="mc-grid">
          {shown.map((m) => (
            <figure key={m._id} className="mc-card">
              <MediaThumb m={m} />
              <figcaption>
                <div>
                  <strong title={m.title}>{m.title || t.admin.media[m.kind]}</strong>
                  <small>{[m.section, formatDate(m.createdAt, lang)].filter(Boolean).join(" · ")}</small>
                </div>
                <div className="row-actions">
                  <button type="button" className="btn-outline btn-icon-sq" aria-label={t.common.edit}
                    onClick={() => {
                      setMedId(m._id);
                      setMed({ album: albumOf(m), kind: m.kind, title: m.title ?? "", section: m.section ?? "", url: m.url, key: "" });
                      document.getElementById("media-form")?.scrollIntoView({ behavior: "smooth" });
                    }}>
                    <Edit3 size={14} />
                  </button>
                  <button type="button" className="btn-danger-soft btn-icon-sq" aria-label={t.common.delete} onClick={() => remove(`/api/media/${m._id}`, m.title || m.kind)}><Trash2 size={14} /></button>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}