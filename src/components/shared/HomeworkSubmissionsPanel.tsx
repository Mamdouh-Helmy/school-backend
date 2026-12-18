"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, FileText, Paperclip, Save, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDateTime } from "@/lib/api";
import { NumberField, TextArea } from "@/components/shared/Fields";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

interface Submission {
  _id: string;
  text?: string;
  attachments?: { title: string; url: string }[];
  submittedAt: string;
  late: boolean;
  status: "submitted" | "graded";
  score: number | null;
  teacherNote?: string;
}
interface Row {
  student: { _id: string; fullName: string; studentCode: string };
  submitted: boolean;
  submission: Submission | null;
}
interface HomeworkInfo {
  _id: string;
  title: string;
  maxScore?: number | null;
  subject?: { name: string };
  schoolClass?: { name: string };
}

type Filter = "all" | "toGrade" | "graded" | "missing";

const isImage = (url: string, title = "") =>
  /\/image_/.test(url) || /\.(png|jpe?g|gif|webp)$/i.test(url) || /\.(png|jpe?g|gif|webp)$/i.test(title);

const firstToGrade = (rows: Row[]) =>
  rows.find((r) => r.submitted && r.submission?.status !== "graded") ?? rows.find((r) => r.submitted) ?? rows[0];

// base = "/api/teacher" للمدرس، "/api/admin" للأدمن
export function HomeworkSubmissionsPanel({ homeworkId, base, onClose }: { homeworkId: string; base: string; onClose: () => void }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";

  const [homework, setHomework] = useState<HomeworkInfo | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { score: string; note: string }>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (): Promise<Row[] | null> => {
    setLoading(true);
    try {
      const data = await apiFetch<{ homework: HomeworkInfo; rows: Row[] }>(`${base}/homework/${homeworkId}/submissions`, {
        loadingLabel: ar ? "جاري تحميل تسليمات الواجب..." : "Loading submissions...",
      });
      const list = data.rows || [];
      setHomework(data.homework);
      setRows(list);
      const d: Record<string, { score: string; note: string }> = {};
      for (const r of list) {
        d[r.student._id] = {
          score: r.submission?.score != null ? String(r.submission.score) : "",
          note: r.submission?.teacherNote ?? "",
        };
      }
      setDrafts(d);
      setSelectedId((p) => (p && list.some((r) => r.student._id === p) ? p : firstToGrade(list)?.student._id ?? null));
      return list;
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
      return null;
    } finally {
      setLoading(false);
    }
  }, [base, homeworkId, t.common.errorGeneric, ar]);

  useEffect(() => {
    load();
  }, [load]);

  const maxScore = homework?.maxScore ?? null;
  const submittedCount = rows.filter((r) => r.submitted).length;
  const gradedCount = rows.filter((r) => r.submission?.status === "graded").length;
  const missingCount = rows.length - submittedCount;
  const toGradeCount = submittedCount - gradedCount;

  const visible = rows.filter((r) => {
    if (filter === "toGrade") return r.submitted && r.submission?.status !== "graded";
    if (filter === "graded") return r.submission?.status === "graded";
    if (filter === "missing") return !r.submitted;
    return true;
  });

  const current = rows.find((r) => r.student._id === selectedId) ?? null;
  const draft = current ? drafts[current.student._id] ?? { score: "", note: "" } : { score: "", note: "" };
  const sub = current?.submission ?? null;

  function pick(id: string) {
    setSelectedId(id);
    setError(null);
    setSuccess(null);
    if (window.matchMedia("(max-width: 900px)").matches) {
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
    }
  }

  function setDraft(studentId: string, patch: Partial<{ score: string; note: string }>) {
    setDrafts((p) => ({ ...p, [studentId]: { ...(p[studentId] ?? { score: "", note: "" }), ...patch } }));
  }

  async function save(studentId: string, goNext: boolean) {
    const d = drafts[studentId];
    if (!d) return;
    setError(null);
    setSuccess(null);

    const raw = d.score.trim();
    const score = raw === "" ? null : Number(raw);
    if (score !== null) {
      if (!Number.isFinite(score) || score < 0) return setError(ar ? "الدرجة غير صحيحة" : "Invalid score");
      if (homework?.maxScore != null && score > homework.maxScore) {
        return setError(ar ? `الدرجة لازم متزيدش عن ${homework.maxScore}` : `Score can't exceed ${homework.maxScore}`);
      }
      if (homework?.maxScore == null) {
        return setError(ar ? "حدد الدرجة النهائية للواجب الأول (من تعديل الواجب)" : "Set the homework max score first");
      }
    }

    setSavingId(studentId);
    try {
      await apiFetch(`${base}/homework/${homeworkId}/grade`, {
        method: "PUT",
        body: JSON.stringify({ student: studentId, score, teacherNote: d.note }),
      });
      setSuccess(t.common.successSaved);
      const fresh = await load();
      if (goNext && fresh) {
        const idx = fresh.findIndex((r) => r.student._id === studentId);
        const next =
          [...fresh.slice(idx + 1), ...fresh.slice(0, idx)].find((r) => r.submitted && r.submission?.status !== "graded") ?? null;
        if (next) setSelectedId(next.student._id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSavingId(null);
    }
  }

  const filters: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: ar ? "الكل" : "All", n: rows.length },
    { id: "toGrade", label: ar ? "محتاج تصحيح" : "To grade", n: toGradeCount },
    { id: "graded", label: ar ? "اتصحح" : "Graded", n: gradedCount },
    { id: "missing", label: ar ? "لم يسلّم" : "Missing", n: missingCount },
  ];

  const pct = rows.length ? Math.round((submittedCount / rows.length) * 100) : 0;

  return (
    <section className="panel-card rv">
      <div className="rv-head">
        <div style={{ minWidth: 0 }}>
          <h2 className="panel-title">{homework?.title}</h2>
          <div className="rv-sub">
            {homework?.schoolClass?.name} · {homework?.subject?.name}
            {maxScore != null && ` · ${ar ? "الدرجة النهائية" : "Max"}: ${maxScore}`}
          </div>
        </div>
        <button type="button" className="btn-outline btn-icon-sq" onClick={onClose} aria-label={t.common.close}>
          <X size={16} />
        </button>
      </div>

      <div className="rv-meter" aria-label={`${pct}%`}>
        <div className="rv-meter-bar">
          <i className="is-graded" style={{ width: `${rows.length ? (gradedCount / rows.length) * 100 : 0}%` }} />
          <i className="is-sub" style={{ width: `${rows.length ? (toGradeCount / rows.length) * 100 : 0}%` }} />
        </div>
        <span>
          {ar
            ? `سلّم ${submittedCount} من ${rows.length} · اتصحح ${gradedCount}`
            : `${submittedCount} of ${rows.length} submitted · ${gradedCount} graded`}
        </span>
      </div>

      {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}
      {success && <div className="alert-box alert-box--success" role="status">{success}</div>}

      {loading && rows.length === 0 ? (
        <NotebookLoader variant="card" label={ar ? "جاري تحميل تسليمات الطلاب..." : "Loading student submissions..."} />
      ) : rows.length === 0 ? (
        <div className="empty-state">{t.common.noData}</div>
      ) : (
        <div className="rv-body">
          {/* ------------------------ قايمة الطلاب ------------------------ */}
          <div className="rv-list-col">
            <div className="rv-filters" role="tablist">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  className={filter === f.id ? "is-active" : ""}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label} <b>{f.n}</b>
                </button>
              ))}
            </div>

            <div className="rv-list">
              {visible.length === 0 && <div className="empty-state">{t.common.noData}</div>}
              {visible.map((r, i) => {
                const s = r.submission;
                const graded = s?.status === "graded";
                return (
                  <button
                    key={r.student._id}
                    type="button"
                    className={`rv-row ${selectedId === r.student._id ? "is-active" : ""} ${!r.submitted ? "is-missing" : graded ? "is-graded" : "is-sub"}`}
                    onClick={() => pick(r.student._id)}
                  >
                    <span className={`nx-av nx-av-${i % 5}`} aria-hidden="true">{Array.from(r.student.fullName)[0]}</span>
                    <span className="rv-row-main">
                      <b>{r.student.fullName}</b>
                      <small dir="ltr">{r.student.studentCode}</small>
                    </span>
                    <span className="rv-row-state">
                      {!r.submitted ? (
                        <span className="badge badge-rose">{ar ? "لم يسلّم" : "Missing"}</span>
                      ) : graded ? (
                        <span className="badge badge-blue">
                          {s?.score ?? "—"}{maxScore != null ? ` / ${maxScore}` : ""}
                        </span>
                      ) : (
                        <span className="badge badge-green">{ar ? "تم التسليم" : "Submitted"}</span>
                      )}
                      {s?.late && <span className="badge badge-amber">{ar ? "متأخر" : "Late"}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ------------------------ تفاصيل التسليم ------------------------ */}
          <div className="rv-detail" ref={detailRef}>
            {!current ? (
              <div className="empty-state">{ar ? "اختار طالب من القايمة" : "Pick a student"}</div>
            ) : (
              <>
                <div className="rv-who">
                  <span className="nx-av nx-av-1 is-lg" aria-hidden="true">{Array.from(current.student.fullName)[0]}</span>
                  <div style={{ minWidth: 0 }}>
                    <h3>{current.student.fullName}</h3>
                    <span className="code-chip">{current.student.studentCode}</span>
                  </div>
                  {sub && (
                    <div className="rv-when">
                      <Clock size={13} /> {formatDateTime(sub.submittedAt, lang)}
                      {sub.late && <span className="badge badge-amber">{ar ? "متأخر" : "Late"}</span>}
                    </div>
                  )}
                </div>

                {!current.submitted || !sub ? (
                  <div className="rv-none">
                    <FileText size={28} aria-hidden="true" />
                    <b>{ar ? "الطالب لسه ماسلّمش الواجب" : "Not submitted yet"}</b>
                  </div>
                ) : (
                  <>
                    <div className="rv-answer">
                      <span className="rv-label">{ar ? "إجابة الطالب" : "Answer"}</span>
                      {sub.text ? <p>{sub.text}</p> : <p className="is-empty">{ar ? "من غير نص، المرفقات بس." : "No text, attachments only."}</p>}
                    </div>

                    {sub.attachments && sub.attachments.length > 0 && (
                      <div>
                        <span className="rv-label"><Paperclip size={13} /> {ar ? "المرفقات" : "Attachments"} ({sub.attachments.length})</span>
                        <div className="rv-files">
                          {sub.attachments.map((a, i) => {
                            const img = isImage(a.url, a.title);
                            return (
                              <a key={i} href={a.url} target="_blank" rel="noreferrer" className="rv-file" title={a.title}>
                                <span className="rv-file-thumb">
                                  {img ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={a.url} alt={a.title} loading="lazy" />
                                  ) : (
                                    <FileText size={28} aria-hidden="true" />
                                  )}
                                </span>
                                <span className="rv-file-name">{a.title || a.url}</span>
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="rv-grade">
                      <div className="rv-grade-row">
                        <div>
                          <label className="rv-label" htmlFor="rv-score">
                            {ar ? "الدرجة" : "Score"}{maxScore != null ? ` (/ ${maxScore})` : ""}
                          </label>
                          <NumberField
                            id="rv-score"
                            className="rv-score"
                            min={0}
                            max={maxScore ?? undefined}
                            step={0.5}
                            value={draft.score}
                            onChange={(e) => setDraft(current.student._id, { score: e.target.value })}
                          />
                        </div>
                        {maxScore != null && (
                          <div className="rv-quick" aria-label={ar ? "درجات سريعة" : "Quick scores"}>
                            {[0, 0.5, 0.75, 1].map((p) => {
                              const v = Math.round(maxScore * p * 2) / 2;
                              return (
                                <button
                                  key={p}
                                  type="button"
                                  className={draft.score === String(v) ? "is-active" : ""}
                                  onClick={() => setDraft(current.student._id, { score: String(v) })}
                                >
                                  {v}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="rv-label" htmlFor="rv-note">{ar ? "ملاحظة المدرس" : "Teacher note"}</label>
                        <TextArea
                          id="rv-note"
                          rows={3}
                          maxLength={2000}
                          counter
                          value={draft.note}
                          onChange={(e) => setDraft(current.student._id, { note: e.target.value })}
                        />
                      </div>

                      <div className="form-actions">
                        <button
                          type="button"
                          className="btn-pill-blue"
                          disabled={savingId === current.student._id}
                          onClick={() => save(current.student._id, true)}
                        >
                          {savingId === current.student._id ? (
                            <NotebookLoader variant="compact" label={t.common.saving} />
                          ) : (
                            <>
                              <CheckCircle2 size={16} />
                              <span>{ar ? "احفظ وروح للتالي" : "Save & next"}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={savingId === current.student._id}
                          onClick={() => save(current.student._id, false)}
                        >
                          <Save size={14} />
                          <span>{t.common.save}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}