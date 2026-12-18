// admin/AdminMediaSection.tsx
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FileText, Plus, Trash2, Upload, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, uploadSchoolFile } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { DateField, TextField } from "@/components/shared/Fields";
import { MediaBulkUploader } from "@/components/shared/MediaBulkUploader";
import { MediaExplorer, type ExplorerAlbum, type ExplorerMedia } from "@/components/shared/MediaExplorer";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

const NO_ALBUM = { title: "", section: "", date: "" };
const albumOf = (m: ExplorerMedia) => (typeof m.album === "string" ? m.album : m.album?._id ?? "");
const kindOfFile = (f: File): ExplorerMedia["kind"] =>
  f.type.startsWith("image/") ? "image" : f.type.startsWith("video/") ? "video" : "document";

export function AdminMediaSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();
  const [albums, setAlbums] = useState<ExplorerAlbum[]>([]);
  const [media, setMedia] = useState<ExplorerMedia[]>([]);
  const [alb, setAlb] = useState(NO_ALBUM);
  const [albId, setAlbId] = useState<string | null>(null);
  const [openAlbum, setOpenAlbum] = useState("");
  const [editing, setEditing] = useState<ExplorerMedia | null>(null);
  const [med, setMed] = useState({ album: "", section: "" });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fail = useCallback(
    (e: unknown) => setMsg({ ok: false, text: e instanceof Error ? e.message : t.common.errorGeneric }),
    [t.common.errorGeneric]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, m] = await Promise.all([
        apiFetch<{ items: ExplorerAlbum[] }>("/api/albums"),
        apiFetch<{ items: ExplorerMedia[] }>("/api/media?limit=60"),
      ]);
      setAlbums(a.items || []);
      setMedia(m.items || []);
    } catch (e) { fail(e); }
    finally { setLoading(false); }
  }, [fail]);
  useEffect(() => { load(); }, [load]);

  // معاينة الملف الجديد قبل الحفظ
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && setEditing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, saving]);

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

  function startEdit(m: ExplorerMedia) {
    setMsg(null);
    setFile(null);
    setEditing(m);
    setMed({ album: albumOf(m), section: m.section ?? "" });
  }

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
    if (!editing || saving) return;
    setSaving(true);
    setMsg(null);
    try {
      let replacement = {};
      if (file) {
        const kind = kindOfFile(file);
        const r = (await uploadSchoolFile(file, kind)) as unknown as { url: string; key?: string };
        replacement = { kind, url: r.url, ...(r.key && { storageKey: r.key }) };
      }
      const done = await send(`/api/media/${editing._id}`, "PATCH", {
        album: med.album || null,
        section: med.section.trim(),
        ...replacement,
      });
      if (done) setEditing(null);
    } catch (err) { fail(err); }
    finally { setSaving(false); }
  }

  async function removeMedia(m: ExplorerMedia) {
    if (!(await confirm({ message: ar ? "الملف هيتمسح نهائيًا." : "This file will be permanently deleted." }))) return;
    if (await send(`/api/media/${m._id}`, "DELETE")) setEditing(null);
  }

  async function removeAlbum(a: ExplorerAlbum) {
    const warn = ar
      ? `هتتمسح كل الملفات اللي جوه الألبوم (${a.mediaCount ?? 0}) نهائيًا.`
      : `All ${a.mediaCount ?? 0} files inside this album will be permanently deleted.`;
    if (!(await confirm({ message: warn, subject: a.title }))) return;
    if ((await send(`/api/albums/${a._id}`, "DELETE")) && albId === a._id) resetAlbum();
  }

  const shownKind = file ? kindOfFile(file) : editing?.kind;
  const shownUrl = file ? preview : editing?.url;

  return (
    <div className="mv">
      {msg && <div className={`alert-box alert-box--${msg.ok ? "success" : "error"}`}>{msg.text}</div>}

      <div className="mc-forms">
        <form className="panel-card" onSubmit={saveAlbum}>
          <h2 className="panel-title mc-title">{albId ? (ar ? "تعديل الألبوم" : "Edit album") : t.admin.media.createAlbum}</h2>
          <div className="form-field">
            <label className="form-label" htmlFor="alb-title">{t.admin.media.albumTitle}</label>
            <TextField id="alb-title" required value={alb.title} onChange={(e) => setAlb({ ...alb, title: e.target.value })} />
          </div>
          <div className="form-grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="alb-section">{t.admin.media.section}</label>
              <TextField id="alb-section" value={alb.section} onChange={(e) => setAlb({ ...alb, section: e.target.value })} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="alb-date">{t.common.date}</label>
              <DateField id="alb-date" value={alb.date} onChange={(e) => setAlb({ ...alb, date: e.target.value })} />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-pill-blue"><Plus size={15} />{albId ? t.common.save : t.admin.media.createAlbum}</button>
            {albId && <button type="button" className="btn-outline" onClick={resetAlbum}>{t.common.cancel}</button>}
          </div>
        </form>
      </div>

      <MediaBulkUploader albums={albums} defaultAlbum={openAlbum} onDone={load} />

      <MediaExplorer
        albums={albums}
        media={media}
        loading={loading}
        version={media}
        onAlbumChange={setOpenAlbum}
        onEditAlbum={(a) => {
          setAlbId(a._id);
          setAlb({ title: a.title, section: a.section ?? "", date: a.date?.slice(0, 10) ?? "" });
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onDeleteAlbum={removeAlbum}
        onEditMedia={startEdit}
        onDeleteMedia={removeMedia}
      />

      {editing && (
        <div className="modal-backdrop" style={{ zIndex: 150 }} onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) setEditing(null); }}>
          <form className="modal-box modal-box--form" role="dialog" aria-modal="true" aria-labelledby="media-edit-title" onSubmit={saveMedia}>
            <div className="modal-head">
              <h3 id="media-edit-title" className="modal-title">{ar ? "تعديل الملف" : "Edit file"}</h3>
              <button type="button" className="modal-close" disabled={saving} onClick={() => setEditing(null)} aria-label={t.common.close}><X size={20} /></button>
            </div>

            <div className="mv-edit-prev">
              {shownKind === "image" && shownUrl && <img src={shownUrl} alt="" />}
              {shownKind === "video" && shownUrl && <video key={shownUrl} src={shownUrl} controls playsInline />}
              {shownKind === "document" && <FileText size={48} />}
            </div>

            <div className="mv-edit-file">
              {/* حقل الملف مخفي: الزرار هو اللي بيفتح نافذة الاختيار */}
              <label className="btn-outline">
                <Upload size={15} />{ar ? "استبدال الملف" : "Replace file"}
                <input type="file" disabled={saving} accept="image/*,video/mp4,video/webm,video/quicktime,.pdf,.doc,.docx,.txt"
                  onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
              </label>
              {file && <button type="button" className="btn-outline" disabled={saving} onClick={() => setFile(null)}>{ar ? "رجّع الملف القديم" : "Keep old file"}</button>}
              <button type="button" className="btn-danger-soft" disabled={saving} onClick={() => removeMedia(editing)}><Trash2 size={15} />{ar ? "مسح الملف" : "Delete file"}</button>
            </div>

            <div className="form-field">
              <label className="form-label">{t.parent.albumsTitle}</label>
              <Select className="form-select" value={med.album} onChange={(e) => setMed({ ...med, album: e.target.value })}>
                <option value="">{ar ? "بدون ألبوم" : "No album"}</option>
                {albums.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}
              </Select>
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="med-section">{t.admin.media.section}</label>
              <TextField id="med-section" dir="auto" value={med.section} onChange={(e) => setMed({ ...med, section: e.target.value })} />
            </div>

            {msg && !msg.ok && <div className="alert-box alert-box--error" role="alert">{msg.text}</div>}

            <div className="modal-actions">
              <button type="button" className="btn-outline" disabled={saving} onClick={() => setEditing(null)}>{t.common.cancel}</button>
              <button type="submit" className="btn-pill-blue" disabled={saving}>
                {saving ? <NotebookLoader variant="compact" label={t.common.saving} /> : t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}