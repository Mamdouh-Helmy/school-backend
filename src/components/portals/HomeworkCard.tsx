"use client";

import { Clock, FileText, Image as ImageIcon, Pencil, Video } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatDate } from "@/lib/api";
import { HomeworkSubmitBox } from "@/components/portals/HomeworkSubmitBox";
import { isDeadlinePassed } from "@/lib/deadline";

type Attachment = { title: string; url: string };

interface Homework {
  _id: string;
  title: string;
  description?: string;
  dueDate?: string;
  createdAt: string;
  maxScore?: number | null;
  subject?: { name: string };
  teacher?: { name: string };
  attachments?: Attachment[];
  submission?: {
    text?: string;
    attachments?: Attachment[];
    status: "submitted" | "graded";
    score: number | null;
    teacherNote?: string;
  } | null;
}

interface Props {
  hw: Homework;
  state: string;
  label: string;
  tint: string;
  editing: boolean;
  onEdit: () => void;
  onDone: () => void;
}

function fileIcon(url: string) {
  if (/\/image_|\.(png|jpe?g|gif|webp)$/i.test(url)) return <ImageIcon size={18} />;
  if (/\/video_|\.(mp4|webm)$/i.test(url)) return <Video size={18} />;
  return <FileText size={18} />;
}

const styles = `
.hwc{border-radius:22px;overflow:hidden;background:#fff;border:1.5px solid var(--navy,#0f1f4d);
  box-shadow:0 7px 0 var(--accent,#ffc43d);margin-bottom:1.4rem}
.hwc.is-late{box-shadow:0 7px 0 #f4a7b3}
.hwc.is-done{box-shadow:0 7px 0 #93c5fd}
.hwc-head{background:var(--navy,#0f1f4d);color:#fff;padding:1rem 1.25rem 1.1rem}
.hwc-meta{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.5rem}
.hwc-tag{padding:.25rem .85rem;border-radius:999px;color:var(--navy,#0f1f4d);font-weight:800;font-size:.8rem}
.hwc-due{display:inline-flex;align-items:center;gap:.35rem;font-size:.8rem;font-weight:700;color:var(--accent,#ffc43d)}
.hwc-head h3{margin:.7rem 0 0;font-size:1.2rem;color:#fff;line-height:1.6}
.hwc-page{position:relative}
.hwc-page::before{content:"";position:absolute;top:0;bottom:0;inset-inline-start:2.2rem;width:2px;background:#f4a7b3}
.hwc-desc{margin:0;white-space:pre-line;line-height:32px;color:#3b4263;min-height:64px;
  padding-block:0;padding-inline:3.2rem 1.25rem;
  background:repeating-linear-gradient(transparent 0 31px,#dbe6fb 31px 32px)}
.hwc-body{padding:1rem 1.25rem 1.2rem;display:grid;gap:1rem}
.hwc-grade{display:flex;align-items:center;gap:1.1rem;padding:.9rem 1rem;border-radius:16px;background:#fff6f7}
.hwc-mark{flex:none;width:86px;height:86px;border:3px solid #e11d48;border-radius:48% 52% 50% 46%;
  transform:rotate(-8deg);display:flex;flex-direction:column;align-items:center;justify-content:center;
  color:#e11d48;font-weight:900;line-height:1.1}
.hwc-mark b{font-size:1.7rem}
.hwc-mark span{border-top:2px solid #e11d48;padding:0 .6rem;font-size:.95rem}
.hwc-note small{display:block;color:#9f1239;font-weight:800;font-size:.78rem}
.hwc-note p{margin:.2rem 0 0;font-size:1.05rem;font-weight:700;color:var(--navy,#0f1f4d);white-space:pre-line}
.hwc-files{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:.6rem}
.hwc-file{display:flex;align-items:center;gap:.6rem;padding:.55rem .65rem;border-radius:14px;min-width:0;
  background:#f4f7ff;color:var(--navy,#0f1f4d);text-decoration:none;font-size:.82rem;font-weight:700}
.hwc-file:hover{background:#e6eeff}
.hwc-file i{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:10px;
  background:#fff;color:var(--blue,#1b5cff)}
.hwc-file span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hwc-edit{justify-self:start;display:inline-flex;align-items:center;gap:.45rem;padding:.6rem 1.2rem;
  border-radius:999px;border:1.5px solid var(--navy,#0f1f4d);background:#fff;font:inherit;font-weight:800;cursor:pointer}
.hwc-foot{color:#6b6f7b;font-size:.8rem}
.hwc a:focus-visible,.hwc-edit:focus-visible{outline:3px solid var(--blue,#1b5cff);outline-offset:2px}
`;

export function HomeworkCard({ hw, state, label, tint, editing, onEdit, onDone }: Props) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const sub = hw.submission;
  const graded = sub?.status === "graded";
  const closed = isDeadlinePassed(hw.dueDate);
  const missed = closed && !sub;

  return (
    <article className={`hwc is-${state}`}>
      <style>{styles}</style>

      <header className="hwc-head">
        <div className="hwc-meta">
          <span className="hwc-tag" style={{ background: tint }}>{hw.subject?.name || "—"}</span>
          {(label || hw.dueDate) && (
            <span className="hwc-due">
              <Clock size={14} />
              {[missed ? (ar ? "لم يسلّم" : "Missing") : label, hw.dueDate && formatDate(hw.dueDate, lang)].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>
        <h3>{hw.title}</h3>
      </header>

      {hw.description && (
        <div className="hwc-page">
          <p className="hwc-desc">{hw.description}</p>
        </div>
      )}

      <div className="hwc-body">
        {/* الدرجة بالقلم الأحمر وملاحظة المدرس */}
        {(graded || sub?.teacherNote) && (
          <div className="hwc-grade">
            {graded && sub?.score != null && (
              <div className="hwc-mark" aria-label={ar ? "درجتك" : "Your score"}>
                <b>{sub.score}</b>
                {hw.maxScore != null && <span>{hw.maxScore}</span>}
              </div>
            )}
            <div className="hwc-note">
              <small>{ar ? "ملاحظة المدرس" : "Teacher note"}</small>
              <p>{sub?.teacherNote || (ar ? "اتصحح" : "Graded")}</p>
            </div>
          </div>
        )}

        {hw.attachments && hw.attachments.length > 0 && (
          <div className="hwc-files">
            {hw.attachments.map((att, i) => (
              <a key={i} href={att.url} target="_blank" rel="noreferrer" className="hwc-file" title={att.title}>
                <i aria-hidden="true">{fileIcon(att.url)}</i>
                <span dir="auto">{att.title}</span>
              </a>
            ))}
          </div>
        )}

        {missed && (
          <div className="alert-box alert-box--error">
            {ar ? "موعد التسليم انتهى، والواجب محسوب إنه لم يتسلّم." : "The deadline has passed. Marked as not submitted."}
          </div>
        )}

        {!graded && !closed &&
          (sub && !editing ? (
            <button type="button" className="hwc-edit" onClick={onEdit}>
              <Pencil size={15} />
              {ar ? "تعديل التسليم" : "Edit submission"}
            </button>
          ) : (
            <HomeworkSubmitBox homeworkId={hw._id} initial={sub} onDone={onDone} />
          ))}

        <div className="hwc-foot">
          {[hw.teacher?.name, formatDate(hw.createdAt, lang)].filter(Boolean).join(" · ")}
        </div>
      </div>
    </article>
  );
}