"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import {
  AlertCircle, CheckCircle2, FileText, Film, Image as ImageIcon, Loader2,
  RotateCcw, Trash2, UploadCloud, X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { Select } from "@/components/shared/Select";
import { TextField } from "@/components/shared/Fields";

type Kind = "image" | "video" | "document";
type Status = "queued" | "uploading" | "saving" | "done" | "error";

interface QueueItem {
  id: string;
  file: File;
  kind: Kind;
  title: string;
  preview?: string;
  progress: number; // 0..1
  status: Status;
  error?: string;
}

interface AlbumOption { _id: string; title: string }

const CONCURRENCY = 3;
const MAX_FILES = 200;

const kindOfFile = (f: File): Kind => {
  const mime = (f.type || "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "gif", "webp", "avif", "svg", "bmp"].includes(ext)) return "image";
  if (["mp4", "webm", "mov", "m4v"].includes(ext)) return "video";
  return "document";
};

const fmtSize = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

const stripExt = (name: string) => name.replace(/\.[^.]+$/, "");

/** رفع multipart مع progress. بيشتغل مع الدرايفرين (local / s3) لأن السيرفر هو اللي بيحفظ */
function uploadFile(file: File, kind: Kind, onProgress: (p: number) => void) {
  return new Promise<{ key: string; url: string }>((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new Error("NETWORK"));
    xhr.onload = () => {
      let json: any = null;
      try { json = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300) {
        const d = json?.data ?? json;
        if (d?.url) return resolve({ key: d.key, url: d.url });
      }
      const m = json?.error;
      reject(new Error(typeof m === "string" ? m : m?.message ?? json?.message ?? "UPLOAD_FAILED"));
    };
    xhr.send(fd);
  });
}

export function MediaBulkUploader({
  albums, defaultAlbum = "", onDone,
}: {
  albums: AlbumOption[];
  defaultAlbum?: string;
  onDone: () => void;
}) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [items, setItems] = useState<QueueItem[]>([]);
  const [album, setAlbum] = useState(defaultAlbum);
  const [section, setSection] = useState("");
  const [drag, setDrag] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<QueueItem[]>([]);
  const dragDepth = useRef(0);

  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { setAlbum(defaultAlbum); }, [defaultAlbum]);
  useEffect(() => () => itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)), []);

  const patch = useCallback((id: string, p: Partial<QueueItem>) => {
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...p } : i)));
  }, []);

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list);
    if (!incoming.length) return;
    setNotice(null);
    const room = MAX_FILES - itemsRef.current.length;
    if (incoming.length > room) {
      setNotice(ar ? `الحد الأقصى ${MAX_FILES} ملف في الدفعة الواحدة.` : `Maximum ${MAX_FILES} files per batch.`);
    }
    const next: QueueItem[] = incoming.slice(0, Math.max(room, 0)).map((file) => {
      const kind = kindOfFile(file);
      return {
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file, kind,
        title: stripExt(file.name),
        preview: kind !== "document" ? URL.createObjectURL(file) : undefined,
        progress: 0,
        status: "queued",
      };
    });
    setItems((l) => [...l, ...next]);
  }

  function remove(id: string) {
    const it = itemsRef.current.find((i) => i.id === id);
    if (it?.preview) URL.revokeObjectURL(it.preview);
    setItems((l) => l.filter((i) => i.id !== id));
  }

  function clearDone() {
    itemsRef.current.filter((i) => i.status === "done").forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    setItems((l) => l.filter((i) => i.status !== "done"));
  }

  function clearAll() {
    itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    setItems([]);
    setNotice(null);
  }

  async function processOne(id: string, albumId: string, sec: string) {
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it) return;
    patch(id, { status: "uploading", progress: 0, error: undefined });
    try {
      const up = await uploadFile(it.file, it.kind, (p) => patch(id, { progress: p }));
      patch(id, { status: "saving", progress: 1 });
      await apiFetch("/api/media", {
        method: "POST",
        body: JSON.stringify({
          kind: it.kind,
          url: up.url,
          storageKey: up.key,
          ...(albumId && { album: albumId }),
          ...(sec.trim() && { section: sec.trim() }),
        }),
      });
      patch(id, { status: "done" });
    } catch (e) {
      patch(id, { status: "error", error: e instanceof Error && e.message !== "NETWORK" ? e.message : ar ? "انقطع الاتصال" : "Network error" });
    }
  }

  async function run() {
    if (running) return;
    const ids = itemsRef.current.filter((i) => i.status === "queued" || i.status === "error").map((i) => i.id);
    if (!ids.length) return;
    setRunning(true);
    setNotice(null);
    let cursor = 0;
    const worker = async () => {
      while (cursor < ids.length) await processOne(ids[cursor++], album, section);
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));
    setRunning(false);
    onDone();
  }

  /* ----- drag & drop ----- */
  const onDragEnter = (e: DragEvent) => { e.preventDefault(); dragDepth.current++; setDrag(true); };
  const onDragLeave = (e: DragEvent) => { e.preventDefault(); if (--dragDepth.current <= 0) { dragDepth.current = 0; setDrag(false); } };
  const onDrop = (e: DragEvent) => {
    e.preventDefault(); dragDepth.current = 0; setDrag(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  /* ----- counters ----- */
  const total = items.length;
  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "error").length;
  const pending = items.filter((i) => i.status === "queued" || i.status === "error").length;
  const overall = total
    ? items.reduce((s, i) => s + (i.status === "done" || i.status === "saving" ? 1 : i.progress), 0) / total
    : 0;
  const size = items.reduce((s, i) => s + i.file.size, 0);

  const KindIcon = ({ k }: { k: Kind }) => (k === "image" ? <ImageIcon size={22} /> : k === "video" ? <Film size={22} /> : <FileText size={22} />);

  return (
    <section className="panel-card bu">
      <h2 className="panel-title mc-title">{ar ? "رفع الصور والفيديوهات" : "Upload photos & videos"}</h2>

      <div className="bu-meta">
        <div className="form-field">
          <label className="form-label">{ar ? "الألبوم" : "Album"}</label>
          <Select className="form-select" value={album} onChange={(e) => setAlbum(e.target.value)}>
            <option value="">{ar ? "بدون ألبوم" : "No album"}</option>
            {albums.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}
          </Select>
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="bu-section">{ar ? "القسم / النشاط (اختياري)" : "Section / activity (optional)"}</label>
          <TextField id="bu-section" value={section} onChange={(e) => setSection(e.target.value)} />
        </div>
      </div>

      <div
        className={`bu-drop ${drag ? "is-drag" : ""} ${total ? "is-compact" : ""}`}
        onDragEnter={onDragEnter}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
        role="button"
        tabIndex={0}
        aria-label={ar ? "اختار ملفات للرفع" : "Choose files to upload"}
      >
        <span className="bu-drop-ico"><UploadCloud size={total ? 22 : 30} /></span>
        <div className="bu-drop-text">
          <strong>{drag ? (ar ? "سيب الملفات هنا" : "Drop files here") : ar ? "اسحب الملفات هنا أو اضغط للاختيار" : "Drag files here or click to browse"}</strong>
          <small>{ar ? `صور، فيديو، ومستندات · لحد ${MAX_FILES} ملف في الدفعة` : `Images, video and documents · up to ${MAX_FILES} files per batch`}</small>
        </div>
        {/* حقل الملف مخفي: الـ drop zone هي اللي بتفتحه */}
        <input
          ref={inputRef}
          className="bu-input"
          type="file"
          multiple
          tabIndex={-1}
          accept="image/*,video/mp4,video/webm,video/quicktime,.pdf,.doc,.docx,.txt"
          onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
        />
      </div>

      {notice && <div className="alert-box alert-box--error" style={{ marginTop: ".8rem" }}>{notice}</div>}

      {total > 0 && (
        <>
          <div className="bu-summary">
            <div className="bu-summary-top">
              <span><b>{done}</b> / {total} {ar ? "اتّرفع" : "uploaded"} · {fmtSize(size)}</span>
              {failed > 0 && <span className="bu-fail"><AlertCircle size={14} /> {failed} {ar ? "فشل" : "failed"}</span>}
              <b className="bu-pct">{Math.round(overall * 100)}%</b>
            </div>
            <div className="bu-bar" role="progressbar" aria-valuenow={Math.round(overall * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${overall * 100}%` }} />
            </div>
          </div>

          <ul className="bu-grid">
            {items.map((it) => (
              <li key={it.id} className={`bu-item is-${it.status}`}>
                <div className={`bu-thumb is-${it.kind}`}>
                  {it.kind === "image" && it.preview && <img src={it.preview} alt="" />}
                  {it.kind === "video" && it.preview && <video src={`${it.preview}#t=0.1`} preload="metadata" muted playsInline />}
                  {(it.kind === "document" || !it.preview) && <KindIcon k={it.kind} />}
                  {it.kind === "video" && <span className="bu-badge"><Film size={11} /></span>}
                  {it.status === "uploading" && <span className="bu-ring">{Math.round(it.progress * 100)}%</span>}
                  {it.status === "saving" && <span className="bu-ring"><Loader2 size={18} className="fu-spin" /></span>}
                  {it.status === "done" && <span className="bu-ring is-ok"><CheckCircle2 size={22} /></span>}
                  {it.status === "error" && <span className="bu-ring is-bad"><AlertCircle size={22} /></span>}
                </div>

                <div className="bu-info">
                  {it.status === "queued" ? (
                    <TextField
                      className="bu-title"
                      dir="auto"
                      value={it.title}
                      onChange={(e) => patch(it.id, { title: e.target.value })}
                      aria-label={ar ? "عنوان الملف" : "File title"}
                    />
                  ) : (
                    <strong className="bu-name" dir="auto" title={it.title}>{it.title || it.file.name}</strong>
                  )}
                  <small className={it.status === "error" ? "bu-err" : ""}>
                    {it.status === "error"
                      ? it.error
                      : it.status === "done"
                        ? ar ? "تم الحفظ" : "Saved"
                        : it.status === "saving"
                          ? ar ? "بيتسجّل..." : "Saving..."
                          : `${fmtSize(it.file.size)} · ${it.kind === "image" ? (ar ? "صورة" : "Image") : it.kind === "video" ? (ar ? "فيديو" : "Video") : ar ? "مستند" : "Document"}`}
                  </small>
                  {(it.status === "uploading" || it.status === "saving") && (
                    <div className="bu-bar is-sm"><i style={{ width: `${it.progress * 100}%` }} /></div>
                  )}
                </div>

                {it.status !== "uploading" && it.status !== "saving" && (
                  <button type="button" className="bu-x" onClick={() => remove(it.id)} aria-label={ar ? "شيل الملف" : "Remove file"}>
                    <X size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="bu-foot">
            <button type="button" className="btn-pill-blue" onClick={run} disabled={running || pending === 0}>
              {running ? <Loader2 size={16} className="fu-spin" /> : failed > 0 && pending === failed ? <RotateCcw size={16} /> : <UploadCloud size={16} />}
              {running
                ? ar ? "بيترفع..." : "Uploading..."
                : failed > 0 && pending === failed
                  ? ar ? `إعادة محاولة (${failed})` : `Retry (${failed})`
                  : ar ? `ارفع ${pending} ملف` : `Upload ${pending} file${pending === 1 ? "" : "s"}`}
            </button>
            {done > 0 && !running && (
              <button type="button" className="btn-outline" onClick={clearDone}>
                <CheckCircle2 size={15} /> {ar ? "مسح المكتمل" : "Clear completed"}
              </button>
            )}
            <button type="button" className="btn-outline bu-clear" onClick={clearAll} disabled={running}>
              <Trash2 size={15} /> {ar ? "مسح الكل" : "Clear all"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}