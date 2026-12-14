"use client";

import { useEffect, useMemo, useState, useCallback, type ReactNode } from "react";
import {
  Award, BookOpen, Bus, CalendarDays, Clock, FileText, GraduationCap,
  Image as ImageIcon, LayoutDashboard, Megaphone, NotebookPen, Paperclip, RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate, formatDateTime } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { PortalShell, type PortalNavItem } from "@/components/shared/PortalShell";
import { AnnouncementsView } from "@/components/shared/AnnouncementsView";
import { MediaGalleryView } from "@/components/shared/MediaGalleryView";
import { Select } from "@/components/shared/Select";
import { ParentOverview } from "@/components/portals/ParentOverview";
import { HomeworkSubmitBox } from "@/components/portals/HomeworkSubmitBox";

interface StudentProfile {
  _id: string; studentCode: string; fullName: string;
  guardianName?: string; guardianPhone?: string; dateOfBirth?: string;
  schoolClass?: { _id: string; name: string; grade: string; year: string };
  bus?: { _id: string; name: string };
}
interface SubjectAssignment {
  _id: string;
  subject?: { _id: string; name: string; code?: string };
  teacher?: { _id: string; name: string };
}
interface BusDetails { _id: string; name: string; plate?: string; supervisor?: { name: string } }
interface TimetableRow {
  _id: string; day: number; period: number; startTime?: string; endTime?: string;
  subject?: { name: string }; teacher?: { name: string };
}
interface ExamScheduleRow {
  _id: string; title: string; date: string; term: string; maxScore: number;
  subject?: { name: string };
}
interface HomeworkSubmissionInfo {
  _id: string;
  text?: string;
  attachments?: { title: string; url: string }[];
  submittedAt: string;
  late: boolean;
  status: "submitted" | "graded";
  score: number | null;
  teacherNote?: string;
}
interface HomeworkRow {
  _id: string; title: string; description?: string; dueDate?: string; createdAt: string;
  maxScore?: number | null;
  subject?: { name: string }; teacher?: { name: string };
  attachments?: { title: string; url: string }[];
  submission?: HomeworkSubmissionInfo | null;
}
interface ResultRow {
  exam: string; subject: string; term: string; date: string;
  score: number; maxScore: number; percentage: number; grade: string;
}
interface AttendanceRow {
  _id: string; date: string; trip: string; status: string; scannedAt: string; note?: string;
}
interface NoteRow {
  _id: string; type: string; content: string; createdAt: string; teacher?: { name: string };
}
type Summary = { total: number; max: number; percentage: number; grade: string };

const NOTE_BADGES: Record<string, string> = {
  positive: "badge-green",
  academic: "badge-blue",
  behavioral: "badge-amber",
  follow_up: "badge-rose",
};

const SUBJECT_TINTS = ["#dbe8ff", "#ffe1ea", "#d6f5ea", "#fff3cf", "#efe3c8", "#e7defa", "#ffe6d1", "#d4f0f7"];
function tint(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SUBJECT_TINTS[h % SUBJECT_TINTS.length];
}

function attendanceBadgeClass(status: string) {
  if (status === "present") return "badge-green";
  if (status === "absent") return "badge-rose";
  return "badge-amber";
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysUntil = (value: string) => Math.round((startOfDay(new Date(value)) - startOfDay(new Date())) / 86400000);
const scoreColor = (p: number) => (p >= 85 ? "#16a34a" : p >= 50 ? "#1b5cff" : "#e11d48");

function PageHead({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="panel-head pp-head">
      <div>
        <h2 className="panel-title">{title}</h2>
        {hint && <p className="pp-hint">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function ParentPortal({ school }: { school: PublicSchoolInfo }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const locale = ar ? "ar-EG" : "en-US";
  const [activeTab, setActiveTab] = useState("overview");

  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [subjects, setSubjects] = useState<SubjectAssignment[]>([]);
  const [busInfo, setBusInfo] = useState<BusDetails | null>(null);
  const [timetable, setTimetable] = useState<TimetableRow[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<ExamScheduleRow[]>([]);
  const [homework, setHomework] = useState<HomeworkRow[]>([]);
  const [hwFilter, setHwFilter] = useState<"all" | "open" | "late" | "done">("all");
  const [editingHw, setEditingHw] = useState<string | null>(null);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [resultSummary, setResultSummary] = useState<Summary | null>(null);
  const [termFilter, setTermFilter] = useState("");
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [attFrom, setAttFrom] = useState("");
  const [attTo, setAttTo] = useState("");
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resultsQs = termFilter ? `?term=${encodeURIComponent(termFilter)}` : "";
      const attQs =
        attFrom || attTo
          ? `?${new URLSearchParams({ ...(attFrom && { from: attFrom }), ...(attTo && { to: attTo }) })}`
          : "";

      const [meRes, subjRes, ttRes, exRes, hwRes, resRes, attRes, notesRes] = await Promise.all([
        apiFetch<{ student: StudentProfile }>("/api/parent/me"),
        apiFetch<{ items: SubjectAssignment[]; bus: BusDetails | null }>("/api/parent/subjects"),
        apiFetch<{ items: TimetableRow[] }>("/api/parent/timetable"),
        apiFetch<{ items: ExamScheduleRow[] }>("/api/parent/exams"),
        apiFetch<{ items: HomeworkRow[] }>("/api/parent/homework"),
        apiFetch<{ items: ResultRow[]; summary: Summary }>(`/api/parent/results${resultsQs}`),
        apiFetch<{ items: AttendanceRow[] }>(`/api/parent/attendance${attQs}`),
        apiFetch<{ items: NoteRow[] }>("/api/parent/notes"),
      ]);
      setStudent(meRes.student);
      setSubjects(subjRes.items || []);
      setBusInfo(subjRes.bus || null);
      setTimetable(ttRes.items || []);
      setUpcomingExams(exRes.items || []);
      setHomework(hwRes.items || []);
      setResults(resRes.items || []);
      setResultSummary(resRes.summary || null);
      setAttendance(attRes.items || []);
      setNotes(notesRes.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [termFilter, attFrom, attTo, t.common.errorGeneric]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t.parent.nav.overview, icon: <LayoutDashboard size={18} /> },
    { id: "timetable", label: t.parent.nav.timetable, icon: <CalendarDays size={18} /> },
    { id: "subjects", label: t.parent.nav.subjects, icon: <BookOpen size={18} /> },
    { id: "homework", label: t.parent.nav.homework, icon: <FileText size={18} /> },
    { id: "results", label: t.parent.nav.results, icon: <Award size={18} /> },
    { id: "attendance", label: t.parent.nav.attendance, icon: <Bus size={18} /> },
    { id: "notes", label: t.parent.nav.notes, icon: <NotebookPen size={18} /> },
    { id: "announcements", label: t.parent.nav.announcements, icon: <Megaphone size={18} /> },
    { id: "media", label: t.parent.nav.media, icon: <ImageIcon size={18} /> },
  ];

  /* ---------------------------- derived data ---------------------------- */
  const uniqueTerms = Array.from(new Set(results.map((r) => r.term)));
  const noData = <p className="empty-state">{t.common.noData}</p>;
  const skeleton = (
    <div className="pp-skel-grid" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => <div key={i} className="pp-skel" />)}
    </div>
  );

  const grid = useMemo(() => {
    const days = Array.from(new Set(timetable.map((r) => r.day))).sort((a, b) => a - b);
    const periods = Array.from(new Set(timetable.map((r) => r.period))).sort((a, b) => a - b);
    const cell = new Map(timetable.map((r) => [`${r.day}-${r.period}`, r]));
    const timeOf = new Map<number, string>();
    for (const r of timetable) {
      if (!timeOf.has(r.period) && (r.startTime || r.endTime)) timeOf.set(r.period, `${r.startTime ?? ""}–${r.endTime ?? ""}`);
    }
    return { days, periods, cell, timeOf };
  }, [timetable]);
  const todayIdx = new Date().getDay();

  const bySubject = useMemo(() => {
    const m = new Map<string, { sum: number; n: number }>();
    for (const r of results) {
      const cur = m.get(r.subject) ?? { sum: 0, n: 0 };
      cur.sum += r.percentage;
      cur.n += 1;
      m.set(r.subject, cur);
    }
    return Array.from(m, ([name, v]) => ({ name, avg: Math.round((v.sum / v.n) * 10) / 10, n: v.n })).sort((a, b) => b.avg - a.avg);
  }, [results]);

  const hwState = (hw: HomeworkRow): "none" | "late" | "today" | "soon" | "ok" | "done" => {
    if (hw.submission) return "done";
    if (!hw.dueDate) return "none";
    const d = daysUntil(hw.dueDate);
    return d < 0 ? "late" : d === 0 ? "today" : d <= 2 ? "soon" : "ok";
  };
  const hwLabel = (hw: HomeworkRow) => {
    if (hw.submission) return hw.submission.late ? (ar ? "اتسلّم متأخر" : "Submitted late") : ar ? "تم التسليم" : "Submitted";
    if (!hw.dueDate) return "";
    const d = daysUntil(hw.dueDate);
    if (d < 0) return ar ? `متأخر ${-d} يوم` : `${-d}d overdue`;
    if (d === 0) return ar ? "التسليم النهاردة" : "Due today";
    if (d === 1) return ar ? "التسليم بكرة" : "Due tomorrow";
    return ar ? `باقي ${d} يوم` : `${d} days left`;
  };
  const shownHomework = homework.filter((hw) => {
    const st = hwState(hw);
    if (hwFilter === "late") return st === "late";
    if (hwFilter === "done") return st === "done";
    if (hwFilter === "open") return st !== "late" && st !== "done";
    return true;
  });

  const attCounts = useMemo(() => {
    const c = { present: 0, absent: 0, no_ride: 0 };
    for (const a of attendance) if (a.status in c) c[a.status as keyof typeof c] += 1;
    const total = c.present + c.absent + c.no_ride;
    return { ...c, total, rate: total ? Math.round((c.present / total) * 1000) / 10 : null };
  }, [attendance]);

  return (
    <PortalShell
      allowedRoles={["student"]}
      school={school}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {() => (
        <div>
          {error && <div className="alert-box alert-box--error">{error}</div>}

          {activeTab === "overview" &&
            (loading && !student ? (
              skeleton
            ) : (
              <ParentOverview
                student={student}
                bus={busInfo}
                summary={resultSummary}
                homework={homework}
                exams={upcomingExams}
                attendance={attendance}
                notes={notes}
                onOpen={setActiveTab}
              />
            ))}

          {/* ------------------------------ الجدول ------------------------------ */}
          {activeTab === "timetable" && (
            <>
              <div className="panel-card">
                <PageHead title={t.parent.classTimetable} hint={ar ? "اليوم الحالي متمّيز بالأصفر." : "Today is highlighted."}>
                  <button type="button" className="btn-outline" onClick={loadAll}>
                    <RefreshCw size={15} />
                    <span>{t.common.refresh}</span>
                  </button>
                </PageHead>
                {loading && timetable.length === 0 ? skeleton : timetable.length === 0 ? noData : (
                  <div className="pp-tt-scroll">
                    <div className="pp-tt" style={{ gridTemplateColumns: `76px repeat(${grid.days.length}, minmax(124px, 1fr))` }}>
                      <div className="pp-tt-corner" />
                      {grid.days.map((d) => (
                        <div key={d} className={`pp-tt-day${d === todayIdx ? " is-today" : ""}`}>
                          {t.common.days[d] ?? d}
                        </div>
                      ))}
                      {grid.periods.map((p) => (
                        <div key={p} style={{ display: "contents" }}>
                          <div className="pp-tt-period">
                            <b>#{p}</b>
                            {grid.timeOf.get(p) && <small dir="ltr">{grid.timeOf.get(p)}</small>}
                          </div>
                          {grid.days.map((d) => {
                            const row = grid.cell.get(`${d}-${p}`);
                            return row ? (
                              <div key={d} className={`pp-tt-cell${d === todayIdx ? " is-today" : ""}`} style={{ background: tint(row.subject?.name ?? "") }}>
                                <strong>{row.subject?.name || "—"}</strong>
                                {row.teacher?.name && <small>{row.teacher.name}</small>}
                              </div>
                            ) : (
                              <div key={d} className={`pp-tt-empty${d === todayIdx ? " is-today" : ""}`} />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="panel-card">
                <PageHead title={t.parent.upcomingExams} />
                {upcomingExams.length === 0 ? noData : (
                  <div className="pp-cards">
                    {upcomingExams.map((ex) => {
                      const left = daysUntil(ex.date);
                      const dt = new Date(ex.date);
                      return (
                        <div key={ex._id} className="pp-exam">
                          <div className="pp-leaf">
                            <span>{new Intl.DateTimeFormat(locale, { month: "short" }).format(dt)}</span>
                            <b>{new Intl.DateTimeFormat(locale, { day: "numeric" }).format(dt)}</b>
                          </div>
                          <div className="pp-exam-body">
                            <strong>{ex.title}</strong>
                            <small>{[ex.subject?.name, ex.term].filter(Boolean).join(" · ")}</small>
                            <div className="pp-exam-meta">
                              <span className="badge badge-slate">{t.parent.maxScore}: {ex.maxScore}</span>
                              <span className={`badge ${left <= 2 ? "badge-rose" : left <= 7 ? "badge-amber" : "badge-blue"}`}>
                                {left < 0 ? (ar ? "انتهى" : "Past") : left === 0 ? (ar ? "النهاردة" : "Today") : ar ? `بعد ${left} يوم` : `in ${left}d`}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ------------------------------ المواد ------------------------------ */}
          {activeTab === "subjects" && (
            <div className="panel-card">
              <PageHead title={t.parent.nav.subjects} hint={ar ? `${subjects.length} مادة هذا العام` : `${subjects.length} subjects this year`} />
              {loading && subjects.length === 0 ? skeleton : subjects.length === 0 ? noData : (
                <div className="pp-cards pp-cards--sm">
                  {subjects.map((item) => {
                    const name = item.subject?.name || "—";
                    return (
                      <div key={item._id} className="pp-subject">
                        <span className="pp-blob" style={{ background: tint(name) }} aria-hidden="true">
                          {Array.from(name)[0]}
                        </span>
                        <div className="pp-subject-body">
                          <strong>{name}</strong>
                          {item.subject?.code && <small className="code-chip">{item.subject.code}</small>}
                          <div className="pp-teacher">
                            <GraduationCap size={14} />
                            <span>{item.teacher?.name || "—"}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ----------------------------- الواجبات ----------------------------- */}
          {activeTab === "homework" && (
            <div className="panel-card">
              <PageHead title={t.parent.nav.homework}>
                <div className="pp-chips" role="tablist">
                  {([
                    ["all", ar ? "الكل" : "All"],
                    ["open", ar ? "الجاري" : "Open"],
                    ["late", ar ? "المتأخر" : "Overdue"],
                    ["done", ar ? "تم تسليمه" : "Submitted"],
                  ] as const).map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={hwFilter === id} className={`pp-chip${hwFilter === id ? " is-active" : ""}`} onClick={() => setHwFilter(id)}>
                      {label}
                    </button>
                  ))}
                </div>
              </PageHead>
              {loading && homework.length === 0 ? skeleton : shownHomework.length === 0 ? noData : (
                <div className="pp-stack">
                  {shownHomework.map((hw) => {
                    const st = hwState(hw);
                    const sub = hw.submission;
                    const graded = sub?.status === "graded";
                    return (
                      <article key={hw._id} className={`pp-hw is-${st}`}>
                        <div className="pp-hw-top">
                          <span className="pp-tag" style={{ background: tint(hw.subject?.name ?? "") }}>{hw.subject?.name || "—"}</span>
                          <span className={`pp-due is-${st}`}>
                            <Clock size={13} /> {hwLabel(hw)}
                            {hw.dueDate && ` · ${formatDate(hw.dueDate, lang)}`}
                          </span>
                        </div>
                        <h3>{hw.title}</h3>
                        {hw.description && <p>{hw.description}</p>}

                        {/* نتيجة التصحيح */}
                        {graded && (
                          <div className="pp-stat" style={{ marginTop: "0.6rem" }}>
                            <small>{ar ? "درجتك" : "Your score"}</small>
                            <b>{sub?.score}{hw.maxScore != null ? ` / ${hw.maxScore}` : ""}</b>
                          </div>
                        )}
                        {sub?.teacherNote && (
                          <p style={{ marginTop: "0.4rem", fontSize: "0.86rem" }}>
                            <strong>{ar ? "ملاحظة المدرس: " : "Teacher note: "}</strong>{sub.teacherNote}
                          </p>
                        )}

                        {/* التسليم */}
                        {!graded && (
                          <>
                            {sub && editingHw !== hw._id ? (
                              <button type="button" className="btn-outline" style={{ marginTop: "0.6rem" }} onClick={() => setEditingHw(hw._id)}>
                                {ar ? "تعديل التسليم" : "Edit submission"}
                              </button>
                            ) : editingHw === hw._id || !sub ? (
                              <HomeworkSubmitBox
                                homeworkId={hw._id}
                                initial={sub}
                                onDone={() => {
                                  setEditingHw(null);
                                  loadAll();
                                }}
                              />
                            ) : null}
                          </>
                        )}

                        <footer>
                          <small>{[hw.teacher?.name, formatDate(hw.createdAt, lang)].filter(Boolean).join(" · ")}</small>
                          {hw.attachments && hw.attachments.length > 0 && (
                            <div className="attachment-row">
                              {hw.attachments.map((att, idx) => (
                                <a key={idx} href={att.url} target="_blank" rel="noreferrer" className="attachment-chip" style={{ color: "var(--blue)" }}>
                                  <Paperclip size={13} />
                                  <span>{att.title}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ----------------------------- النتائج ----------------------------- */}
          {activeTab === "results" && (
            <>
              <div className="panel-card">
                <PageHead title={t.parent.nav.results}>
                  <Select className="form-select" style={{ width: "auto" }} value={termFilter} onChange={(e) => setTermFilter(e.target.value)}>
                    <option value="">{t.parent.allTerms}</option>
                    {uniqueTerms.map((tm) => (
                      <option key={tm} value={tm}>{tm}</option>
                    ))}
                  </Select>
                </PageHead>

                {resultSummary && resultSummary.max > 0 && (
                  <div className="pp-hero">
                    <div className="pp-ring" style={{ ["--p" as string]: Math.min(100, resultSummary.percentage), ["--c" as string]: scoreColor(resultSummary.percentage) }}>
                      <div>
                        <b>{resultSummary.percentage}%</b>
                        <small>{t.parent.percentage}</small>
                      </div>
                    </div>
                    <div className="pp-hero-side">
                      <div className="pp-stat"><small>{t.parent.overallGrade}</small><b>{resultSummary.grade}</b></div>
                      <div className="pp-stat"><small>{t.parent.totalScore}</small><b>{resultSummary.total} / {resultSummary.max}</b></div>
                      <div className="pp-stat"><small>{ar ? "عدد الامتحانات" : "Exams"}</small><b>{results.length}</b></div>
                    </div>
                  </div>
                )}

                {bySubject.length > 0 && (
                  <>
                    <h3 className="pp-h3">{ar ? "متوسط كل مادة" : "Average by subject"}</h3>
                    <div className="pp-bars">
                      {bySubject.map((s) => (
                        <div key={s.name} className="pp-bar-row">
                          <span>{s.name}</span>
                          <div className="pp-bar"><i style={{ width: `${Math.min(100, s.avg)}%`, background: scoreColor(s.avg) }} /></div>
                          <b>{s.avg}%</b>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="panel-card">
                <PageHead title={ar ? "تفاصيل الامتحانات" : "Exam details"} />
                {loading && results.length === 0 ? skeleton : results.length === 0 ? noData : (
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{t.parent.examTitle}</th>
                          <th>{t.parent.subject}</th>
                          <th>{t.controller.term}</th>
                          <th>{t.common.date}</th>
                          <th>{t.parent.score}</th>
                          <th style={{ width: "18%" }}>{t.parent.percentage}</th>
                          <th>{t.parent.overallGrade}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((r, i) => (
                          <tr key={`${r.exam}-${i}`}>
                            <td><strong>{r.exam}</strong></td>
                            <td>{r.subject}</td>
                            <td>{r.term}</td>
                            <td>{formatDate(r.date, lang)}</td>
                            <td><strong>{r.score}</strong> / {r.maxScore}</td>
                            <td>
                              <div className="pp-bar-row pp-bar-row--tight">
                                <div className="pp-bar"><i style={{ width: `${Math.min(100, r.percentage)}%`, background: scoreColor(r.percentage) }} /></div>
                                <b>{r.percentage}%</b>
                              </div>
                            </td>
                            <td><span className="badge badge-blue">{r.grade}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ----------------------------- الحضور ----------------------------- */}
          {activeTab === "attendance" && (
            <div className="panel-card">
              <PageHead title={t.parent.nav.attendance}>
                <div className="filters-row">
                  <input type="date" className="form-input" value={attFrom} onChange={(e) => setAttFrom(e.target.value)} aria-label={t.parent.filterFrom} />
                  <input type="date" className="form-input" value={attTo} onChange={(e) => setAttTo(e.target.value)} aria-label={t.parent.filterTo} />
                </div>
              </PageHead>

              {attendance.length > 0 && (
                <>
                  <div className="pp-tiles">
                    <div className="pp-tile is-green"><b>{attCounts.present}</b><small>{t.admin.attendance.presentCount}</small></div>
                    <div className="pp-tile is-rose"><b>{attCounts.absent}</b><small>{t.admin.attendance.absentCount}</small></div>
                    <div className="pp-tile is-amber"><b>{attCounts.no_ride}</b><small>{t.admin.attendance.noRideCount}</small></div>
                    <div className="pp-tile is-navy"><b>{attCounts.rate === null ? "—" : `${attCounts.rate}%`}</b><small>{ar ? "نسبة الركوب" : "Ride rate"}</small></div>
                  </div>
                  <div className="pp-dots" aria-hidden="true">
                    {attendance.slice(0, 30).reverse().map((a) => (
                      <i key={a._id} className={`is-${a.status}`} title={`${a.date} · ${t.common.attendanceStatusLabels[a.status] ?? a.status}`} />
                    ))}
                  </div>
                </>
              )}

              {loading && attendance.length === 0 ? skeleton : attendance.length === 0 ? noData : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t.common.date}</th>
                        <th>{t.bus.selectTrip}</th>
                        <th>{t.common.status}</th>
                        <th>{t.common.time}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.map((a) => (
                        <tr key={a._id}>
                          <td><strong>{a.date}</strong></td>
                          <td>{t.common.tripLabels[a.trip] ?? a.trip}</td>
                          <td>
                            <span className={`badge ${attendanceBadgeClass(a.status)}`}>
                              {t.common.attendanceStatusLabels[a.status] ?? a.status}
                            </span>
                          </td>
                          <td>{formatDateTime(a.scannedAt, lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ----------------------------- الملاحظات ----------------------------- */}
          {activeTab === "notes" && (
            <div className="panel-card">
              <PageHead title={t.parent.nav.notes} />
              {loading && notes.length === 0 ? skeleton : notes.length === 0 ? noData : (
                <ol className="pp-timeline">
                  {notes.map((n) => (
                    <li key={n._id} className={`is-${n.type}`}>
                      <span className="pp-pin" aria-hidden="true" />
                      <div className="pp-note">
                        <div className="pp-note-top">
                          <span className={`badge ${NOTE_BADGES[n.type] ?? "badge-slate"}`}>{t.common.noteTypeLabels[n.type] ?? n.type}</span>
                          <small>{formatDateTime(n.createdAt, lang)}</small>
                        </div>
                        <p>{n.content}</p>
                        <small className="pp-by">{t.admin.academics.teacher}: {n.teacher?.name || "—"}</small>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {activeTab === "announcements" && <AnnouncementsView />}
          {activeTab === "media" && <MediaGalleryView />}
        </div>
      )}
    </PortalShell>
  );
}