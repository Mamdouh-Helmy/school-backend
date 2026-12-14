"use client";

import { useState, type FormEvent } from "react";
import { FileText, Image as ImageIcon, Paperclip, Send, UploadCloud, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";

const MAX_FILES = 5;
const MAX_TEXT = 5000;

type Attachment = { title: string; url: string };

interface Props {
  homeworkId: string;
  initial?: { text?: string; attachments?: Attachment[] } | null;
  onDone: () => void;
}

const isImage = (url: string, title = "") =>
  /\/image_/.test(url) || /\.(png|jpe?g|gif|webp)$/i.test(url) || /\.(png|jpe?g|gif|webp)$/i.test(title);

export function HomeworkSubmitBox({ homeworkId, initial, onDone }: Props) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [text, setText] = useState(initial?.text ?? "");
  const [files, setFiles] = useState<Attachment[]>(initial?.attachments ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);
    if (!text.trim() && files.length === 0) {
      setError(ar ? "اكتب إجابتك أو ارفع صورة / ملف الأول" : "Write an answer or upload a file first");
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/parent/homework/${homeworkId}/submit`, {
        method: "POST",
        body: JSON.stringify({
          text: text.trim() || undefined,
          attachments: files,
        }),
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSaving(false);
    }
  }

  const full = files.length >= MAX_FILES;

  return (
    <form onSubmit={submit} className="hsb">
      <style>{`
        .hsb{margin-top:.9rem;display:grid;gap:.85rem;padding:1rem;border-radius:18px;
          background:var(--paper-soft,#faf7f0);border:1px solid var(--line,#e7e1d2)}
        .hsb-label{display:flex;align-items:center;justify-content:space-between;gap:.5rem;
          font-size:.84rem;font-weight:800;color:var(--navy,#0f1f4d);margin-bottom:.4rem}
        .hsb-label small{font-weight:600;color:var(--muted,#7a7f8c)}
        .hsb-text{width:100%;resize:vertical;min-height:96px;border-radius:14px;
          border:1.5px solid var(--line-strong,#d9d2bf);background:#fff;padding:.75rem .9rem;
          font:inherit;font-size:.92rem;line-height:1.7;color:inherit;transition:border-color .15s, box-shadow .15s}
        .hsb-text:focus{outline:none;border-color:var(--blue,#1b5cff);box-shadow:0 0 0 3px rgba(27,92,255,.12)}
        .hsb-drop{display:flex;flex-direction:column;align-items:center;gap:.45rem;text-align:center;
          padding:1.1rem .9rem;border-radius:16px;border:2px dashed var(--line-strong,#d9d2bf);
          background:#fff;transition:border-color .15s, background .15s}
        .hsb-drop:hover{border-color:var(--blue,#1b5cff);background:rgba(27,92,255,.03)}
        .hsb-drop-ico{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;
          background:var(--accent-soft,#fff1c9);color:var(--navy,#0f1f4d)}
        .hsb-drop p{margin:0;font-size:.84rem;font-weight:700;color:var(--navy,#0f1f4d)}
        .hsb-drop small{color:var(--muted,#7a7f8c);font-size:.74rem}
        .hsb-full{padding:.7rem .9rem;border-radius:14px;background:#fff;border:1px dashed var(--line-strong,#d9d2bf);
          font-size:.82rem;font-weight:700;color:var(--muted,#7a7f8c);text-align:center}
        .hsb-files{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:.6rem}
        .hsb-file{position:relative;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;
          background:#fff;border:1px solid var(--line,#e7e1d2);box-shadow:0 1px 0 rgba(0,0,0,.03)}
        .hsb-thumb{display:grid;place-items:center;height:88px;background:var(--accent-soft,#fff1c9);
          color:var(--navy,#0f1f4d);overflow:hidden}
        .hsb-thumb img{width:100%;height:100%;object-fit:cover;display:block}
        .hsb-name{display:flex;align-items:center;gap:.35rem;padding:.5rem .65rem;font-size:.76rem;
          font-weight:700;color:var(--navy,#0f1f4d);min-width:0}
        .hsb-name a{color:inherit;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
        .hsb-name a:hover{text-decoration:underline}
        .hsb-x{position:absolute;top:6px;inset-inline-end:6px;display:grid;place-items:center;width:26px;height:26px;
          border-radius:50%;border:none;cursor:pointer;background:rgba(255,255,255,.95);color:#be123c;
          box-shadow:0 1px 4px rgba(0,0,0,.18);transition:transform .12s}
        .hsb-x:hover{transform:scale(1.1)}
        .hsb-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem}
        .hsb-foot small{color:var(--muted,#7a7f8c);font-size:.76rem}
      `}</style>

      {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}

      {/* الإجابة */}
      <div>
        <div className="hsb-label">
          <span>{ar ? "إجابتك" : "Your answer"}</span>
          <small>{text.length} / {MAX_TEXT}</small>
        </div>
        <textarea
          className="hsb-text"
          rows={4}
          maxLength={MAX_TEXT}
          placeholder={ar ? "اكتب إجابتك هنا..." : "Write your answer here..."}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      {/* المرفقات */}
      <div>
        <div className="hsb-label">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Paperclip size={14} /> {ar ? "المرفقات" : "Attachments"}
          </span>
          <small>{files.length} / {MAX_FILES}</small>
        </div>

        {full ? (
          <div className="hsb-full">
            {ar ? `وصلت للحد الأقصى (${MAX_FILES} ملفات). امسح ملف لو عايز تضيف غيره.` : `Maximum ${MAX_FILES} files reached. Remove one to add another.`}
          </div>
        ) : (
          <div className="hsb-drop">
            <span className="hsb-drop-ico" aria-hidden="true"><UploadCloud size={22} /></span>
            <p>{ar ? "ارفع صورة الواجب أو ملف" : "Upload a photo or a file"}</p>
            <small>
              {ar ? "صور، PDF، Word · حد أقصى 10 ميجا للملف" : "Images, PDF, Word · up to 10MB each"}
            </small>
            <FileUploader
              accept="image/*,.pdf,.doc,.docx,.txt"
              onUploaded={(res) =>
                setFiles((prev) =>
                  prev.length >= MAX_FILES ? prev : [...prev, { title: res.originalName, url: res.url }]
                )
              }
            />
          </div>
        )}

        {files.length > 0 && (
          <div className="hsb-files" style={{ marginTop: "0.65rem" }}>
            {files.map((f, i) => {
              const img = isImage(f.url, f.title);
              return (
                <div key={`${f.url}-${i}`} className="hsb-file">
                  <div className="hsb-thumb">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.url} alt={f.title} loading="lazy" />
                    ) : (
                      <FileText size={30} aria-hidden="true" />
                    )}
                  </div>
                  <div className="hsb-name">
                    {img ? <ImageIcon size={13} /> : <FileText size={13} />}
                    <a href={f.url} target="_blank" rel="noreferrer" title={f.title}>{f.title}</a>
                  </div>
                  <button
                    type="button"
                    className="hsb-x"
                    aria-label={t.common.delete}
                    title={t.common.delete}
                    onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="hsb-foot">
        <small>
          {ar ? "ممكن تعدّل التسليم لحد ما المدرس يصححه." : "You can edit your submission until the teacher grades it."}
        </small>
        <button type="submit" className="btn-pill-blue" disabled={saving}>
          <Send size={15} />
          <span>
            {saving
              ? (ar ? "جاري الإرسال..." : "Sending...")
              : initial
                ? (ar ? "تعديل التسليم" : "Update submission")
                : (ar ? "تسليم الواجب" : "Submit homework")}
          </span>
        </button>
      </div>
    </form>
  );
}