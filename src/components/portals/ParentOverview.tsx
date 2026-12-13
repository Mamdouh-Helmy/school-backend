"use client";

import { ArrowLeft, ArrowRight, Award, Bus, ClipboardCheck, FileText, NotebookPen } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatDate } from "@/lib/api";

interface Props {
  student: {
    fullName: string;
    studentCode: string;
    guardianName?: string;
    schoolClass?: { name: string; grade: string };
  } | null;
  bus: { name: string; plate?: string; supervisor?: { name: string } } | null;
  summary: { percentage: number; max: number; grade: string } | null;
  homework: { _id: string; title: string; dueDate?: string; subject?: { name: string } }[];
  exams: { _id: string; title: string; date: string; subject?: { name: string } }[];
  attendance: { _id: string; date: string; trip: string; status: string; scannedAt: string }[];
  notes: { _id: string; type: string; content: string; createdAt: string; teacher?: { name: string } }[];
  onOpen: (tab: string) => void;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysUntil = (value: string) => Math.round((startOfDay(new Date(value)) - startOfDay(new Date())) / 86400000);
const scoreColor = (p: number) => (p >= 85 ? "#16a34a" : p >= 50 ? "#1b5cff" : "#e11d48");

type AgendaItem = { id: string; kind: "hw" | "exam"; title: string; subject?: string; date: string; days: number };

function Ring({ value, color }: { value: number | null; color: string }) {
  return (
    <div className="pp-ring pv-ring" style={{ ["--p" as string]: value ?? 0, ["--c" as string]: color }}>
      <div>
        <b>{value === null ? "—" : `${value}%`}</b>
      </div>
    </div>
  );
}

export function ParentOverview({ student, bus, summary, homework, exams, attendance, notes, onOpen }: Props) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const locale = ar ? "ar-EG" : "en-US";
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const time = (d?: string) => (d ? new Date(d).getTime() : 0);

  // الأجندة: الواجبات والامتحانات القادمة في قايمة واحدة مرتبة بالتاريخ
  const agenda: AgendaItem[] = [
    ...homework
      .filter((h) => h.dueDate && daysUntil(h.dueDate) >= 0)
      .map((h) => ({ id: `h-${h._id}`, kind: "hw" as const, title: h.title, subject: h.subject?.name, date: h.dueDate as string, days: daysUntil(h.dueDate as string) })),
    ...exams
      .filter((e) => daysUntil(e.date) >= 0)
      .map((e) => ({ id: `e-${e._id}`, kind: "exam" as const, title: e.title, subject: e.subject?.name, date: e.date, days: daysUntil(e.date) })),
  ].sort((a, b) => a.days - b.days || (a.kind === "exam" ? -1 : 1));

  const dueHomework = agenda.filter((a) => a.kind === "hw");
  const nextExam = agenda.find((a) => a.kind === "exam");
  const overdue = homework.filter((h) => h.dueDate && daysUntil(h.dueDate) < 0).length;

  const present = attendance.filter((a) => a.status === "present").length;
  const absent = attendance.filter((a) => a.status === "absent").length;
  const rate = present + absent ? Math.round((present / (present + absent)) * 100) : null;
  const sorted = [...attendance].sort((a, b) => time(b.scannedAt) - time(a.scannedAt));
  const recentTrips = sorted.slice(0, 5);
  const dots = sorted.slice(0, 20).reverse();
  const hasResult = !!summary && summary.max > 0;
  const latestNote = notes[0];

  const rel = (d: number) =>
    d === 0 ? (ar ? "النهاردة" : "Today") : d === 1 ? (ar ? "بكرة" : "Tomorrow") : ar ? `بعد ${d} يوم` : `in ${d} days`;

  const summaryLine = [
    dueHomework.length
      ? ar ? `عندك ${dueHomework.length} واجب مطلوب` : `${dueHomework.length} homework due`
      : ar ? "مفيش واجبات مطلوبة" : "No homework due",
    nextExam ? (ar ? `وأقرب امتحان ${rel(nextExam.days)}` : `next exam ${rel(nextExam.days)}`) : "",
  ]
    .filter(Boolean)
    .join(ar ? " " : ", ");

  const head = (title: string, tab: string) => (
    <div className="panel-head pv-head">
      <h3 className="panel-title">{title}</h3>
      <button type="button" className="po-link" onClick={() => onOpen(tab)}>
        {t.common.open} <Arrow size={14} />
      </button>
    </div>
  );
  const empty = (text: string) => <p className="po-empty">{text}</p>;

  return (
    <div className="pv">
      {/* ---------- الهيرو ---------- */}
      <section className="pv-hero">
        <div className="pv-hero-main">
          <span className="pv-avatar" aria-hidden="true">{Array.from(student?.fullName || "؟")[0]}</span>
          <div className="pv-hero-text">
            <small>{t.parent.welcome}</small>
            <h2 className="display-heading">{student?.fullName || "—"}</h2>
            <div className="pv-tags">
              <span>{student?.schoolClass ? `${student.schoolClass.grade} · ${student.schoolClass.name}` : "—"}</span>
              <span dir="ltr">{student?.studentCode || "—"}</span>
              {student?.guardianName && <span>{t.parent.guardian}: {student.guardianName}</span>}
            </div>
            <p className="pv-summary">{summaryLine}</p>
            {overdue > 0 && (
              <button type="button" className="pv-alert" onClick={() => onOpen("homework")}>
                {ar ? `${overdue} واجب متأخر` : `${overdue} overdue`} <Arrow size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="pv-bus">
          <Bus size={24} aria-hidden="true" />
          <div>
            <small>{t.parent.assignedBus}</small>
            <strong>{bus ? `${bus.name}${bus.plate ? ` (${bus.plate})` : ""}` : t.parent.noBusAssigned}</strong>
            {bus?.supervisor?.name && <small>{t.parent.busSupervisor}: {bus.supervisor.name}</small>}
          </div>
        </div>
      </section>

      {/* ---------- الأرقام ---------- */}
      <section className="pv-stats">
        <button type="button" className="pv-stat" onClick={() => onOpen("results")}>
          <Ring value={hasResult ? summary.percentage : null} color={hasResult ? scoreColor(summary.percentage) : "#1b5cff"} />
          <div>
            <strong>{t.parent.latestAvg}</strong>
            <small>{hasResult ? `${t.parent.overallGrade}: ${summary.grade}` : t.common.noData}</small>
          </div>
        </button>

        <button type="button" className="pv-stat" onClick={() => onOpen("attendance")}>
          <Ring value={rate} color="#16a34a" />
          <div>
            <strong>{ar ? "الحضور في الباص" : "Bus attendance"}</strong>
            <small>{ar ? `حضور ${present} · غياب ${absent}` : `${present} present · ${absent} absent`}</small>
          </div>
        </button>

        <button type="button" className="pv-stat pv-stat--note is-yellow" onClick={() => onOpen("homework")}>
          <FileText size={20} aria-hidden="true" />
          <b>{dueHomework.length}</b>
          <div>
            <strong>{ar ? "واجبات مطلوبة" : "Homework due"}</strong>
            <small>{dueHomework[0] ? `${ar ? "أقربها" : "Next"}: ${rel(dueHomework[0].days)}` : ar ? "كله تمام" : "All caught up"}</small>
          </div>
        </button>

        <button type="button" className="pv-stat pv-stat--note is-pink" onClick={() => onOpen("notes")}>
          <NotebookPen size={20} aria-hidden="true" />
          <b>{notes.length}</b>
          <div>
            <strong>{t.parent.notesCount}</strong>
            <small>{latestNote ? `${ar ? "آخرها" : "Latest"}: ${formatDate(latestNote.createdAt, lang)}` : t.common.noData}</small>
          </div>
        </button>
      </section>

      {/* ---------- الأجندة + الحضور ---------- */}
      <div className="pv-cols">
        <section className="panel-card pv-agenda">
          {head(ar ? "الجاي قريب" : "Coming up", "homework")}
          {agenda.length === 0
            ? empty(ar ? "مفيش واجبات أو امتحانات قادمة." : "No homework or exams coming up.")
            : (
              <ol className="pv-agenda-list">
                {agenda.slice(0, 7).map((a) => {
                  const d = new Date(a.date);
                  return (
                    <li key={a.id} className={`is-${a.kind}${a.days <= 1 ? " is-soon" : ""}`}>
                      <time className="pp-leaf" dateTime={a.date}>
                        <span>{d.toLocaleDateString(locale, { month: "short" })}</span>
                        <b>{d.toLocaleDateString(locale, { day: "numeric" })}</b>
                      </time>
                      <div className="pv-agenda-body">
                        <strong>{a.title}</strong>
                        <small>{a.subject || "—"}</small>
                      </div>
                      <div className="pv-agenda-end">
                        <span className={`badge ${a.kind === "exam" ? "badge-rose" : "badge-blue"}`}>
                          {a.kind === "exam" ? <Award size={12} /> : <FileText size={12} />}{" "}
                          {a.kind === "exam" ? (ar ? "امتحان" : "Exam") : ar ? "واجب" : "Homework"}
                        </span>
                        <small className={a.days <= 1 ? "is-hot" : undefined}>{rel(a.days)}</small>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
        </section>

        <section className="panel-card">
          {head(t.parent.nav.attendance, "attendance")}
          {!recentTrips.length ? empty(t.common.noData) : (
            <>
              <div className="pp-dots" aria-hidden="true" style={{ marginBottom: ".8rem" }}>
                {dots.map((a) => <i key={a._id} className={`is-${a.status}`} />)}
              </div>
              <div className="pv-trips">
                {recentTrips.map((a) => (
                  <div key={a._id} className="pv-trip">
                    <ClipboardCheck size={16} aria-hidden="true" className={`is-${a.status}`} />
                    <div>
                      <strong>{t.common.tripLabels[a.trip as keyof typeof t.common.tripLabels] ?? a.trip}</strong>
                      <small>{formatDate(a.scannedAt, lang)}</small>
                    </div>
                    <span className={`badge ${a.status === "present" ? "badge-green" : a.status === "absent" ? "badge-rose" : "badge-amber"}`}>
                      {t.common.attendanceStatusLabels[a.status as keyof typeof t.common.attendanceStatusLabels] ?? a.status}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* ---------- الملاحظات ---------- */}
      <section className="panel-card">
        {head(t.parent.nav.notes, "notes")}
        {!notes.length ? empty(t.common.noData) : (
          <div className="pv-notes">
            {notes.slice(0, 3).map((n) => (
              <blockquote key={n._id} className={`pv-note is-${n.type}`}>
                <span className="pv-note-type">
                  {t.common.noteTypeLabels[n.type as keyof typeof t.common.noteTypeLabels] ?? n.type}
                </span>
                <p>{n.content}</p>
                <small>{[n.teacher?.name, formatDate(n.createdAt, lang)].filter(Boolean).join(" · ")}</small>
              </blockquote>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}