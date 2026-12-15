"use client";

import { useState, type FormEvent } from "react";
import { FileText, Paperclip, Send, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";
import { TextArea } from "@/components/shared/Fields";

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

// التصميم: صفحة من كراسة الواجب (سطور وهامش أحمر) وتحتها المرفقات
const styles = `
.hsb{margin-top:1rem;border-radius:20px;overflow:hidden;background:#fff;
  border:1.5px solid var(--navy,#0f1f4d);box-shadow:0 6px 0 var(--accent,#ffc43d)}
.hsb-head{display:flex;justify-content:space-between;align-items:center;gap:.75rem;
  padding:.75rem 1.1rem;background:var(--navy,#0f1f4d);color:#fff;font-weight:800;font-size:.95rem}
.hsb-head small{font-weight:600;font-size:.75rem;opacity:.75;font-variant-numeric:tabular-nums}
.hsb-page{position:relative}
.hsb-page::before{content:"";position:absolute;top:0;bottom:0;inset-inline-start:2.4rem;
  width:2px;background:#f4a7b3;pointer-events:none;z-index:1}
.hsb-text{display:block;width:100%;box-sizing:border-box;min-height:160px;resize:vertical;border:0;
  font:inherit;font-size:1rem;line-height:32px;color:var(--navy,#0f1f4d);
  padding-block:0;padding-inline:3.3rem 1.1rem;
  background:repeating-linear-gradient(transparent 0 31px,#dbe6fb 31px 32px);background-attachment:local}
.hsb-text:focus{outline:3px solid var(--blue,#1b5cff);outline-offset:-3px}
.hsb-body{padding:1rem 1.1rem 1.1rem;display:grid;gap:.8rem;border-top:1px solid var(--line,#e7e1d2)}
.hsb-add{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;
  padding:.8rem 1rem;border-radius:14px;border:2px dashed #e3b23c;background:#fff9e8}
.hsb-add-info{display:flex;align-items:center;gap:.65rem;color:var(--navy,#0f1f4d);min-width:0}
.hsb-add-info b{display:block;font-size:.88rem}
.hsb-add-info small{color:#6b6f7b;font-size:.75rem}
.hsb-files{list-style:none;margin:0;padding:0;display:grid;gap:.5rem}
.hsb-file{display:flex;align-items:center;gap:.7rem;padding:.45rem;border-radius:14px;background:#f4f7ff}
.hsb-thumb{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:10px;
  overflow:hidden;background:#fff;color:var(--blue,#1b5cff)}
.hsb-thumb img{width:100%;height:100%;object-fit:cover}
.hsb-file a{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--navy,#0f1f4d);font-size:.84rem;font-weight:700}
.hsb-x{flex:none;display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:10px;
  background:transparent;color:#be123c;cursor:pointer}
.hsb-x:hover{background:#ffe4e9}
.hsb-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem}
.hsb-foot small{color:#6b6f7b;font-size:.76rem}
.hsb-send{display:inline-flex;align-items:center;gap:.5rem;padding:.75rem 1.5rem;border:0;border-radius:999px;
  background:var(--blue,#1b5cff);color:#fff;font:inherit;font-weight:800;cursor:pointer}
.hsb-send:hover:not(:disabled){background:var(--navy,#0f1f4d)}
.hsb-send:disabled{opacity:.6;cursor:wait}
.hsb-send:focus-visible,.hsb-x:focus-visible{outline:3px solid var(--accent,#ffc43d);outline-offset:2px}
@media (max-width:480px){
  .hsb-send{width:100%;justify-content:center}
  .hsb-page::before{inset-inline-start:1.7rem}
  .hsb-text{padding-inline:2.5rem .8rem;font-size:16px}
  .hsb-add{flex-direction:column;align-items:stretch}
}
`;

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
        body: JSON.stringify({ text: text.trim() || undefined, attachments: files }),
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
      <style>{styles}</style>

      <div className="hsb-head">
        <span>{ar ? "إجابتك" : "Your answer"}</span>
        <small dir="ltr">{text.length} / {MAX_TEXT}</small>
      </div>

      <div className="hsb-page">
        <TextArea
          bare
          inputClassName="hsb-text"
          maxLength={MAX_TEXT}
          aria-label={ar ? "إجابتك" : "Your answer"}
          placeholder={ar ? "اكتب إجابتك هنا..." : "Write your answer here..."}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <div className="hsb-body">
        {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}

        {files.length > 0 && (
          <ul className="hsb-files">
            {files.map((f, i) => (
              <li key={`${f.url}-${i}`} className="hsb-file">
                <span className="hsb-thumb">
                  {isImage(f.url, f.title) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.url} alt="" loading="lazy" />
                  ) : (
                    <FileText size={22} aria-hidden="true" />
                  )}
                </span>
                <a href={f.url} target="_blank" rel="noreferrer" title={f.title}>{f.title}</a>
                <button
                  type="button"
                  className="hsb-x"
                  aria-label={`${t.common.delete} ${f.title}`}
                  title={t.common.delete}
                  onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  <X size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="hsb-add">
          <div className="hsb-add-info">
            <Paperclip size={20} aria-hidden="true" />
            <div>
              <b>
                {full
                  ? ar ? "وصلت للحد الأقصى" : "File limit reached"
                  : ar ? "ارفع صورة الواجب أو ملف" : "Add a photo or file"}
              </b>
              <small>
                {ar
                  ? `${files.length} من ${MAX_FILES} · صور، PDF، Word لحد 10 ميجا`
                  : `${files.length} of ${MAX_FILES} · Images, PDF, Word up to 10MB`}
              </small>
            </div>
          </div>
          {!full && (
            <FileUploader
              accept="image/*,.pdf,.doc,.docx,.txt"
              onUploaded={(res) =>
                setFiles((prev) =>
                  prev.length >= MAX_FILES ? prev : [...prev, { title: res.originalName, url: res.url }]
                )
              }
            />
          )}
        </div>

        <div className="hsb-foot">
          <small>
            {ar ? "ممكن تعدّل التسليم لحد ما المدرس يصححه." : "You can edit until the teacher grades it."}
          </small>
          <button type="submit" className="hsb-send" disabled={saving}>
            <Send size={16} />
            <span>
              {saving
                ? ar ? "جاري الإرسال..." : "Sending..."
                : initial
                  ? ar ? "تعديل التسليم" : "Update submission"
                  : ar ? "تسليم الواجب" : "Submit homework"}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
}