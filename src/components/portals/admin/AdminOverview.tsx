// src/components/portals/admin/AdminOverview.tsx  (جديد) — النظرة العامة التفصيلية + تقرير PDF شامل
"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  GraduationCap,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  UserX,
  Users,
  Bus as BusIcon,
  Gauge,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { actionLabel, actionTone, entityLabel, logTarget, type LogItem } from "@/lib/auditLabels";
import { openReportWindow, renderReport, type Cell } from "@/lib/printReport";
import { NotebookLoader, NotebookSkeletonGrid } from "@/components/shared/NotebookLoader";

interface Att {
  present: number;
  absent: number;
  no_ride: number;
}

interface BusRow {
  _id: string;
  name: string;
  plate?: string;
  active: boolean;
  supervisor: string | null;
  students: number;
  today: Att;
}

interface ClassRow {
  _id: string;
  name: string;
  grade: string;
  students: number;
  results: number;
  average: number | null;
  passRate: number | null;
}

interface AdminStats {
  generatedAt: string;
  today: string;
  students: number;
  teachers: number;
  boundDevices: number;
  presentToday: number;
  logins7d: number;
  rejectedDeviceAttempts7d: number;
  totals: {
    studentsActive: number;
    studentsSuspended: number;
    staff: Record<string, { total: number; active: number }>;
    classes: number;
    subjects: number;
    buses: number;
    busesActive: number;
    busesWithoutSupervisor: number;
    studentsWithoutBus: number;
    studentsWithoutDevice: number;
    devicesActive: number;
    devicesRevoked: number;
  };
  attendance: {
    today: Att & { morning: Att; afternoon: Att; recorded: number; expected: number; uniquePresent: number; absentTotal: number };
    last7: (Att & { date: string })[];
    absentToday: { _id: string; trip: string; student: { fullName: string; studentCode: string } | null; schoolClass: string | null; bus: string | null }[];
  };
  exams: {
    open: number;
    approved: number;
    pendingApproval: number;
    pendingList: { _id: string; title: string; term: string; date: string; subject: string; schoolClass: string; submitted: number }[];
    upcomingRelease: { _id: string; title: string; releaseAt: string }[];
  };
  security: {
    logins7d: number;
    failedLogins7d: number;
    rejectedDevices7d: number;
    lockedAccounts: number;
    daily: { date: string; logins: number; failed: number }[];
  };
  classes: ClassRow[];
  content: { announcements: number; scheduledAnnouncements: number; albums: number; media: number; notes7d: number; homework7d: number };
  buses: BusRow[];
  results: {
    approvedCount: number;
    average: number;
    passRate: number | null;
    distribution: { excellent: number; good: number; pass: number; fail: number };
  };
  subjects: { name: string; average: number; count: number }[];
  recentActivity: LogItem[];
  recentLogins: LogItem[];
}

const COLORS = { present: "#16a34a", absent: "#e11d48", no_ride: "#d97706" } as const;
const sum = (a: Att) => a.present + a.absent + a.no_ride;
const ratio = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const pctText = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v}%`);
const toneForPct = (p: number | null) => (p === null ? "badge-slate" : p >= 85 ? "badge-green" : p >= 50 ? "badge-blue" : "badge-rose");

/* ---------------------------- small pieces ---------------------------- */

function Donut({ a, centerLabel }: { a: Att; centerLabel: string }) {
  const total = sum(a);
  const p = total ? (a.present / total) * 100 : 0;
  const ab = total ? (a.absent / total) * 100 : 0;
  const rate = ratio(a.present, total);
  return (
    <div
      className={`ov-donut${total ? "" : " is-empty"}`}
      style={{ ["--p" as string]: p, ["--a" as string]: ab }}
      role="img"
      aria-label={`${centerLabel}: ${pctText(rate)}`}
    >
      <div>
        <b>{pctText(rate)}</b>
        <small>{centerLabel}</small>
      </div>
    </div>
  );
}

function StackedBar({ a }: { a: Att }) {
  const total = sum(a);
  return (
    <div className="ov-stack">
      {total > 0 &&
        (["present", "absent", "no_ride"] as const).map((k) =>
          a[k] ? <i key={k} style={{ width: `${(a[k] / total) * 100}%`, background: COLORS[k] }} /> : null
        )}
    </div>
  );
}

function Meter({ label, value, max, color, right }: { label: ReactNode; value: number; max: number; color: string; right: ReactNode }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="ov-meter">
      <span>{label}</span>
      <div className="ov-bar">
        <i style={{ width: `${w}%`, background: color }} />
      </div>
      <b>{right}</b>
    </div>
  );
}

function KV({ rows }: { rows: { label: string; value: ReactNode; tone?: "bad" | "good" | "warn" }[] }) {
  return (
    <div className="ov-list">
      {rows.map((r) => (
        <div className="ov-item" key={r.label}>
          <span style={{ color: "var(--ink-2)" }}>{r.label}</span>
          <strong className={r.tone ? `tone-${r.tone}` : undefined}>{r.value}</strong>
        </div>
      ))}
    </div>
  );
}

function Spark({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(1, ...values);
  const w = 120;
  const h = 36;
  const pts = values.map((v, i) => `${(i / Math.max(values.length - 1, 1)) * w},${h - 4 - (v / max) * (h - 8)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ------------------------------ main view ------------------------------ */

export function AdminOverview({
  school,
  userName,
  isSuperAdmin = false,
  onNavigate,
}: {
  school: PublicSchoolInfo;
  userName: string;
  isSuperAdmin?: boolean;
  onNavigate: (tab: string) => void;
}) {
  const { t, lang } = useLanguage();
  const ar = lang === "ar";
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const locale = ar ? "ar-EG" : "en-US";

  const [s, setS] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        setS(await apiFetch<AdminStats>("/api/admin/stats", { silent }));
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.errorGeneric);
      } finally {
        setLoading(false);
      }
    },
    [t.common.errorGeneric]
  );

  useEffect(() => {
    load();
    const id = setInterval(() => load(true), 60_000);
    return () => clearInterval(id);
  }, [load]);

  const todayLabel = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const weekday = (d: string) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const roleName = (r: string) => t.common.roleLabels[r] ?? r;
  const tripName = (k: string) => t.common.tripLabels[k] ?? k;
  const displayName = ar ? school.schoolName : school.schoolNameEn;
  const tones: Record<string, string> = { green: "badge-green", rose: "badge-rose", blue: "badge-blue", amber: "badge-amber", slate: "badge-slate" };

  /* ----------------------------- PDF report ----------------------------- */
  function downloadReport() {
    if (!s) return;
    const win = openReportWindow(lang);
    if (!win) {
      setReportError(ar ? "اسمح للنوافذ المنبثقة (Pop-ups) عشان يتحمل التقرير." : "Please allow pop-ups to download the report.");
      return;
    }
    setReportError(null);

    const at = s.attendance.today;
    const total = sum(at);
    const staffRows: Cell[][] = Object.entries(s.totals.staff).map(([r, v]) => [roleName(r), v.total, v.active]);
    const rd = s.results.distribution;
    const rdMax = Math.max(1, rd.excellent, rd.good, rd.pass, rd.fail);

    renderReport(win, {
      lang,
      title: ar ? "التقرير الشامل للمدرسة" : "School overview report",
      subtitle: `${todayLabel} · ${formatDateTime(s.generatedAt, lang)}`,
      schoolName: displayName,
      meta: [{ label: ar ? "العام الدراسي" : "Academic year", value: school.academicYear || "—" }],
      sections: [
        {
          title: ar ? "ملخص عام" : "Summary",
          kpis: [
            { label: t.admin.stats.students, value: s.totals.studentsActive },
            { label: ar ? "طلاب موقوفون" : "Suspended students", value: s.totals.studentsSuspended, tone: s.totals.studentsSuspended ? "warn" : undefined },
            { label: ar ? "الفصول" : "Classes", value: s.totals.classes },
            { label: ar ? "المواد" : "Subjects", value: s.totals.subjects },
            { label: ar ? "الباصات (نشطة / الكل)" : "Buses (active / total)", value: `${s.totals.busesActive} / ${s.totals.buses}` },
            { label: ar ? "طلاب بدون باص" : "Students without a bus", value: s.totals.studentsWithoutBus, tone: s.totals.studentsWithoutBus ? "warn" : undefined },
            { label: ar ? "أجهزة مرتبطة" : "Active devices", value: s.totals.devicesActive },
            { label: ar ? "طلاب بدون جهاز" : "Students without a device", value: s.totals.studentsWithoutDevice },
          ],
        },
        {
          title: ar ? "حضور الباص اليوم" : "Today's bus attendance",
          note: ar
            ? `نسبة الركوب = الراكبين ÷ إجمالي السجلات. المسجّل ${total} من ${at.expected} متوقع (رحلتين لكل طالب مسجل على باص).`
            : `Ride rate = present ÷ recorded. ${total} recorded of ${at.expected} expected (two trips per bussed student).`,
          kpis: [
            { label: ar ? "نسبة الركوب" : "Ride rate", value: pctText(ratio(at.present, total)), tone: "good" },
            { label: t.admin.attendance.presentCount, value: at.present, tone: "good" },
            { label: t.admin.attendance.absentCount, value: at.absent, tone: at.absent ? "bad" : undefined },
            { label: t.admin.attendance.noRideCount, value: at.no_ride, tone: at.no_ride ? "warn" : undefined },
          ],
          table: {
            headers: [ar ? "الرحلة" : "Trip", t.admin.attendance.presentCount, t.admin.attendance.absentCount, t.admin.attendance.noRideCount],
            rows: [
              [tripName("morning_pickup"), at.morning.present, at.morning.absent, at.morning.no_ride],
              [tripName("afternoon_dropoff"), at.afternoon.present, at.afternoon.absent, at.afternoon.no_ride],
            ],
          },
        },
        ...(s.attendance.absentToday.length
          ? [
              {
                title: ar ? "الغائبون اليوم" : "Absent today",
                table: {
                  headers: [ar ? "الطالب" : "Student", t.parent.studentCode, ar ? "الفصل" : "Class", ar ? "الباص" : "Bus", ar ? "الرحلة" : "Trip"],
                  rows: s.attendance.absentToday.map((a): Cell[] => [a.student?.fullName ?? "—", a.student?.studentCode ?? "—", a.schoolClass ?? "—", a.bus ?? "—", tripName(a.trip)]),
                },
              },
            ]
          : []),
        {
          title: ar ? "الحضور آخر 7 أيام" : "Attendance — last 7 days",
          table: {
            headers: [t.common.date, t.admin.attendance.presentCount, t.admin.attendance.absentCount, t.admin.attendance.noRideCount, ar ? "نسبة الركوب" : "Ride rate"],
            rows: s.attendance.last7.map((d): Cell[] => [d.date, d.present, d.absent, d.no_ride, pctText(ratio(d.present, sum(d)))]),
          },
        },
        ...(s.buses.length
          ? [
              {
                title: ar ? "الباصات اليوم" : "Buses today",
                table: {
                  headers: [ar ? "الباص" : "Bus", ar ? "المشرف" : "Supervisor", ar ? "طلاب مسجلين" : "Assigned", t.admin.attendance.presentCount, t.admin.attendance.absentCount, t.admin.attendance.noRideCount],
                  rows: s.buses.map((b): Cell[] => [b.plate ? `${b.name} (${b.plate})` : b.name, b.supervisor ?? "—", b.students, b.today.present, b.today.absent, b.today.no_ride]),
                },
              },
            ]
          : []),
        {
          title: ar ? "الامتحانات والنتائج" : "Exams & results",
          kpis: [
            { label: ar ? "امتحانات مفتوحة" : "Open exams", value: s.exams.open },
            { label: ar ? "امتحانات معتمدة" : "Approved exams", value: s.exams.approved, tone: "good" },
            { label: ar ? "منتظرة الاعتماد" : "Awaiting approval", value: s.exams.pendingApproval, tone: s.exams.pendingApproval ? "warn" : undefined },
            { label: ar ? "متوسط الدرجات المعتمدة" : "Approved average", value: s.results.approvedCount ? `${s.results.average}%` : "—" },
            { label: ar ? "نسبة النجاح" : "Pass rate", value: pctText(s.results.passRate), tone: "good" },
            { label: ar ? "درجات معتمدة" : "Approved scores", value: s.results.approvedCount },
          ],
          bars: [
            { label: ar ? "ممتاز (85%+)" : "Excellent (85%+)", value: rd.excellent, max: rdMax, tone: "good" },
            { label: ar ? "جيد (65–84%)" : "Good (65–84%)", value: rd.good, max: rdMax },
            { label: ar ? "مقبول (50–64%)" : "Pass (50–64%)", value: rd.pass, max: rdMax, tone: "warn" },
            { label: ar ? "راسب (أقل من 50%)" : "Fail (<50%)", value: rd.fail, max: rdMax, tone: "bad" },
          ],
        },
        ...(s.exams.pendingList.length
          ? [
              {
                title: ar ? "امتحانات منتظرة الاعتماد" : "Exams awaiting approval",
                table: {
                  headers: [ar ? "الامتحان" : "Exam", ar ? "الفصل" : "Class", ar ? "المادة" : "Subject", "Term", ar ? "درجات مرسلة" : "Submitted"],
                  rows: s.exams.pendingList.map((e): Cell[] => [e.title, e.schoolClass, e.subject, e.term, e.submitted]),
                },
              },
            ]
          : []),
        {
          title: ar ? "الفصول: الطلاب والأداء" : "Classes: students & performance",
          table: {
            headers: [ar ? "الصف" : "Grade", ar ? "الفصل" : "Class", ar ? "الطلاب" : "Students", ar ? "المتوسط" : "Average", ar ? "النجاح" : "Pass rate"],
            rows: s.classes.map((c): Cell[] => [c.grade, c.name, c.students, pctText(c.average), pctText(c.passRate)]),
          },
        },
        ...(s.subjects.length
          ? [
              {
                title: ar ? "أداء المواد (النتائج المعتمدة)" : "Subject performance (approved)",
                bars: s.subjects.map((x) => ({
                  label: x.name,
                  value: x.average,
                  max: 100,
                  display: `${x.average}%`,
                  tone: (x.average >= 85 ? "good" : x.average >= 50 ? undefined : "bad") as "good" | "bad" | undefined,
                })),
              },
            ]
          : []),
        {
          title: ar ? "الموظفون" : "Staff",
          table: { headers: [ar ? "الدور" : "Role", ar ? "الإجمالي" : "Total", ar ? "النشط" : "Active"], rows: staffRows },
        },
        ...(isSuperAdmin
          ? [
              {
                title: ar ? "الأمان والأجهزة" : "Security & devices",
                kpis: [
                  { label: t.admin.stats.logins7d, value: s.security.logins7d },
                  { label: ar ? "دخول فاشل (7 أيام)" : "Failed sign-ins (7d)", value: s.security.failedLogins7d, tone: s.security.failedLogins7d ? ("warn" as const) : undefined },
                  { label: t.admin.stats.rejectedDevices7d, value: s.security.rejectedDevices7d, tone: s.security.rejectedDevices7d ? ("bad" as const) : undefined },
                  { label: ar ? "حسابات مقفولة" : "Locked accounts", value: s.security.lockedAccounts, tone: s.security.lockedAccounts ? ("bad" as const) : undefined },
                  { label: ar ? "أجهزة مفكوكة" : "Revoked devices", value: s.totals.devicesRevoked },
                  { label: ar ? "ملاحظات (7 أيام)" : "Notes (7d)", value: s.content.notes7d },
                ],
              },
              {
                title: ar ? "آخر العمليات" : "Recent activity",
                table: {
                  headers: [t.common.date, ar ? "المنفّذ" : "Actor", ar ? "العملية" : "Action", ar ? "على" : "Target"],
                  rows: s.recentActivity.map((l): Cell[] => [
                    formatDateTime(l.createdAt, lang),
                    l.actor ? `${l.actor.name} (@${l.actor.username ?? ""})` : ar ? "النظام" : "System",
                    { text: actionLabel(l.action, lang), tone: actionTone(l.action) === "rose" ? "bad" : actionTone(l.action) === "green" ? "good" : "info" },
                    [entityLabel(l.entity, lang), logTarget(l)].filter(Boolean).join(" · "),
                  ]),
                },
              },
            ]
          : []),
      ],
    });
  }

  /* ------------------------------ states ------------------------------ */

  const welcome = (
    <section className="ov-welcome">
      <div>
        <h2>{ar ? `أهلاً، ${userName}` : `Welcome back, ${userName}`}</h2>
        <p>{ar ? "صورة كاملة ومحدّثة عن المدرسة النهاردة." : "A complete, live picture of your school today."}</p>
      </div>
      <div className="ov-toolbar">
        <span className="ov-date">
          <CalendarDays size={16} /> {todayLabel}
        </span>
        <button type="button" className="btn-outline" onClick={() => load()} disabled={loading} aria-label={ar ? "تحديث" : "Refresh"}>
          <RefreshCw size={15} className={loading ? "ov-spin" : undefined} /> <span>{t.common.refresh}</span>
        </button>
        <button type="button" className="btn-pill-blue" onClick={downloadReport} disabled={!s}>
          <Download size={15} /> <span>{ar ? "تقرير PDF شامل" : "Full PDF report"}</span>
        </button>
      </div>
    </section>
  );

  if (!s) {
    return (
      <>
        {welcome}
        {error ? (
          <div className="alert-box alert-box--error" role="alert">
            {error}{" "}
            <button type="button" className="btn-outline" style={{ marginInlineStart: 8 }} onClick={() => load()}>
              {ar ? "حاول تاني" : "Retry"}
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "1rem" }}>
            <NotebookLoader
              variant="inline"
              label={ar ? "جاري تجهيز ملخص المدرسة..." : "Preparing school overview..."}
            />
            <NotebookSkeletonGrid count={6} />
          </div>
        )}
      </>
    );
  }

  /* --------------------------- derived numbers --------------------------- */

  const at = s.attendance.today;
  const recorded = sum(at);
  const rideRate = ratio(at.present, recorded);
  const coverage = at.expected > 0 ? Math.min(100, Math.round((recorded / at.expected) * 100)) : null;
  const staffEntries = Object.entries(s.totals.staff);
  const staffActive = staffEntries.reduce((a, [, v]) => a + v.active, 0);
  const staffTotal = staffEntries.reduce((a, [, v]) => a + v.total, 0);
  const rd = s.results.distribution;
  const rdMax = Math.max(1, rd.excellent, rd.good, rd.pass, rd.fail);
  const weekMax = Math.max(1, ...s.attendance.last7.map(sum));
  const maxClass = Math.max(1, ...s.classes.map((c) => c.students));
  const maxLogin = Math.max(1, ...s.security.daily.map((d) => d.logins));

  type Alert = { key: string; tone: "bad" | "warn" | "info"; text: string; tab: string; icon: ReactNode };
  const alerts: Alert[] = [];
  if (s.security.lockedAccounts > 0)
    alerts.push({ key: "lock", tone: "bad", tab: "users", icon: <ShieldAlert size={15} />, text: ar ? `${s.security.lockedAccounts} حساب مقفول` : `${s.security.lockedAccounts} locked account(s)` });
  if (isSuperAdmin && s.security.rejectedDevices7d > 0)
    alerts.push({ key: "rej", tone: "bad", tab: "logs", icon: <Smartphone size={15} />, text: ar ? `${s.security.rejectedDevices7d} محاولة دخول من جهاز غير مسموح (7 أيام)` : `${s.security.rejectedDevices7d} rejected device attempt(s) (7d)` });
  if (isSuperAdmin && s.exams.pendingApproval > 0)
    alerts.push({ key: "exam", tone: "warn", tab: "exams", icon: <Award size={15} />, text: ar ? `${s.exams.pendingApproval} امتحان منتظر اعتمادك` : `${s.exams.pendingApproval} exam(s) awaiting approval` });
  if (isSuperAdmin && s.security.failedLogins7d > 0)
    alerts.push({ key: "fail", tone: "warn", tab: "logs", icon: <AlertTriangle size={15} />, text: ar ? `${s.security.failedLogins7d} دخول فاشل (7 أيام)` : `${s.security.failedLogins7d} failed sign-in(s) (7d)` });
  if (s.totals.busesWithoutSupervisor > 0)
    alerts.push({ key: "sup", tone: "warn", tab: "buses", icon: <BusIcon size={15} />, text: ar ? `${s.totals.busesWithoutSupervisor} باص نشط بدون مشرف` : `${s.totals.busesWithoutSupervisor} active bus(es) without a supervisor` });
  if (at.absent > 0)
    alerts.push({ key: "abs", tone: "info", tab: "attendance", icon: <UserX size={15} />, text: ar ? `${at.absent} تسجيل غياب النهاردة` : `${at.absent} absence record(s) today` });
  if (s.totals.studentsWithoutBus > 0)
    alerts.push({ key: "nobus", tone: "info", tab: "students", icon: <BusIcon size={15} />, text: ar ? `${s.totals.studentsWithoutBus} طالب بدون باص` : `${s.totals.studentsWithoutBus} student(s) without a bus` });
  if (isSuperAdmin && s.totals.studentsWithoutDevice > 0)
    alerts.push({ key: "nodev", tone: "info", tab: "devices", icon: <Smartphone size={15} />, text: ar ? `${s.totals.studentsWithoutDevice} طالب لسه ماربطش جهاز` : `${s.totals.studentsWithoutDevice} student(s) with no bound device` });

  const kpis = [
    { label: t.admin.stats.students, value: s.totals.studentsActive, sub: ar ? `موقوفون: ${s.totals.studentsSuspended}` : `Suspended: ${s.totals.studentsSuspended}`, icon: <GraduationCap size={20} /> },
    { label: ar ? "الكادر (نشط)" : "Staff (active)", value: staffActive, sub: ar ? `من ${staffTotal} · مدرسين ${s.teachers}` : `of ${staffTotal} · teachers ${s.teachers}`, icon: <Users size={20} /> },
    { label: ar ? "نسبة الركوب اليوم" : "Ride rate today", value: pctText(rideRate), sub: ar ? `${at.present} راكب من ${recorded} سجل` : `${at.present} of ${recorded} records`, icon: <Gauge size={20} /> },
    { label: ar ? "غياب اليوم" : "Absences today", value: at.absent, sub: ar ? `لم يركبوا: ${at.no_ride}` : `Did not ride: ${at.no_ride}`, icon: <UserX size={20} />, alert: at.absent > 0 },
    { label: ar ? "تغطية التسجيل" : "Recording coverage", value: pctText(coverage), sub: ar ? `${recorded} من ${at.expected} متوقع` : `${recorded} of ${at.expected} expected`, icon: <ClipboardCheck size={20} /> },
    { label: ar ? "متوسط الدرجات" : "Average score", value: s.results.approvedCount ? `${s.results.average}%` : "—", sub: ar ? `نجاح ${pctText(s.results.passRate)} · ${s.results.approvedCount} درجة` : `Pass ${pctText(s.results.passRate)} · ${s.results.approvedCount} scores`, icon: <Award size={20} /> },
    ...(isSuperAdmin
      ? [
          { label: ar ? "نتائج منتظرة الاعتماد" : "Awaiting approval", value: s.exams.pendingApproval, sub: ar ? `مفتوحة ${s.exams.open} · معتمدة ${s.exams.approved}` : `Open ${s.exams.open} · approved ${s.exams.approved}`, icon: <Award size={20} />, alert: s.exams.pendingApproval > 0 },
          { label: ar ? "أجهزة مرتبطة" : "Bound devices", value: s.totals.devicesActive, sub: ar ? `بدون جهاز: ${s.totals.studentsWithoutDevice} · مفكوك ${s.totals.devicesRevoked}` : `Unbound: ${s.totals.studentsWithoutDevice} · revoked ${s.totals.devicesRevoked}`, icon: <Smartphone size={20} /> },
          { label: ar ? "عمليات دخول (7 أيام)" : "Sign-ins (7 days)", value: s.security.logins7d, sub: ar ? `فاشل: ${s.security.failedLogins7d}` : `Failed: ${s.security.failedLogins7d}`, icon: <Activity size={20} />, alert: s.security.failedLogins7d > 0 },
        ]
      : []),
  ];

  const quick = [
    { id: "students", label: t.admin.students.addStudent, primary: true },
    { id: "academics", label: t.admin.nav.academics },
    ...(isSuperAdmin ? [{ id: "exams", label: t.admin.nav.exams }] : []),
    { id: "reports", label: ar ? "التقارير والنتائج" : "Reports & results" },
    ...(isSuperAdmin ? [{ id: "devices", label: t.admin.nav.devices }] : []),
    { id: "announcements", label: t.admin.announcements.addAnnouncement },
  ];

  const head = (title: string, tab?: string, label?: string) => (
    <div className="panel-head">
      <h2 className="panel-title">{title}</h2>
      {tab && (
        <button type="button" className="btn-outline" onClick={() => onNavigate(tab)}>
          {label ?? t.common.open} <Arrow size={14} />
        </button>
      )}
    </div>
  );

  return (
    <>
      {welcome}
      {reportError && <div className="alert-box alert-box--error">{reportError}</div>}
      {error && <div className="alert-box alert-box--error">{error}</div>}

      {/* يحتاج انتباهك */}
      <div className="ov-attn" role="list" aria-label={ar ? "يحتاج انتباهك" : "Needs attention"}>
        {alerts.length === 0 ? (
          <span className="ov-chip is-ok" role="listitem">
            <CheckCircle2 size={15} /> {ar ? "كل حاجة تمام، مفيش حاجة محتاجة انتباه دلوقتي" : "All clear. Nothing needs your attention right now."}
          </span>
        ) : (
          alerts.map((a) => (
            <button key={a.key} type="button" role="listitem" className={`ov-chip is-${a.tone}`} onClick={() => onNavigate(a.tab)}>
              {a.icon} <span>{a.text}</span>
            </button>
          ))
        )}
      </div>

      <div className="kpi-grid">
        {kpis.map((k) => (
          <div className={`kpi-card${k.alert ? " is-alert" : ""}`} key={k.label}>
            <div style={{ minWidth: 0 }}>
              <div className="kpi-label">{k.label}</div>
              <div className="kpi-value">{k.value}</div>
              <div className="kpi-sub">{k.sub}</div>
            </div>
            <div className="kpi-icon-box">{k.icon}</div>
          </div>
        ))}
      </div>

      {/* الحضور */}
      <div className="ov-grid-2">
        <div className="panel-card">
          {head(ar ? "حضور الباص اليوم" : "Today's bus attendance", "attendance")}
          <div className="ov-today">
            <Donut a={at} centerLabel={ar ? "نسبة الركوب" : "ride rate"} />
            <div className="ov-today-side">
              {(
                [
                  [tripName("morning_pickup"), at.morning],
                  [tripName("afternoon_dropoff"), at.afternoon],
                ] as [string, Att][]
              ).map(([label, a]) => (
                <div key={label}>
                  <div className="ov-row-head">
                    <strong>{label}</strong>
                    <span>{sum(a)}</span>
                  </div>
                  <StackedBar a={a} />
                  <div className="ov-legend">
                    <span style={{ color: COLORS.present }}>● {t.admin.attendance.presentCount}: {a.present}</span>
                    <span style={{ color: COLORS.absent }}>● {t.admin.attendance.absentCount}: {a.absent}</span>
                    <span style={{ color: COLORS.no_ride }}>● {t.admin.attendance.noRideCount}: {a.no_ride}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="ov-foot">
            {ar
              ? `طلاب مختلفون ركبوا اليوم: ${at.uniquePresent} · نسبة الركوب = الراكبين ÷ إجمالي السجلات.`
              : `Distinct students who rode today: ${at.uniquePresent} · ride rate = present ÷ recorded.`}
          </p>
        </div>

        <div className="panel-card">
          {head(ar ? "الحضور آخر 7 أيام" : "Attendance — last 7 days")}
          <div className="ov-week">
            {s.attendance.last7.map((d) => {
              const tot = sum(d);
              const isToday = d.date === s.today;
              return (
                <div key={d.date} className={`ov-week-col${isToday ? " is-today" : ""}`} title={`${d.date} · ${t.admin.attendance.presentCount} ${d.present} / ${t.admin.attendance.absentCount} ${d.absent} / ${t.admin.attendance.noRideCount} ${d.no_ride}`}>
                  <small>{tot}</small>
                  <div className="ov-week-bar" style={{ height: `${(tot / weekMax) * 100}%`, minHeight: tot ? 4 : 2 }}>
                    {(["present", "absent", "no_ride"] as const).map((k) => (d[k] ? <i key={k} style={{ height: `${(d[k] / tot) * 100}%`, background: COLORS[k] }} /> : null))}
                  </div>
                  <b>{pctText(ratio(d.present, tot))}</b>
                  <small>{weekday(d.date)}</small>
                </div>
              );
            })}
          </div>
          <div className="ov-legend" style={{ marginTop: ".6rem" }}>
            <span style={{ color: COLORS.present }}>● {t.admin.attendance.presentCount}</span>
            <span style={{ color: COLORS.absent }}>● {t.admin.attendance.absentCount}</span>
            <span style={{ color: COLORS.no_ride }}>● {t.admin.attendance.noRideCount}</span>
            <span style={{ color: "var(--muted)" }}>{ar ? "النسبة تحت العمود = نسبة الركوب" : "% under each bar = ride rate"}</span>
          </div>
        </div>
      </div>

      {/* الغياب + الامتحانات */}
      <div className="ov-grid-2">
        <div className="panel-card">
          {head(ar ? `الغائبون اليوم (${at.absent})` : `Absent today (${at.absent})`, "attendance")}
          {s.attendance.absentToday.length === 0 ? (
            <p className="ov-empty">{ar ? "مفيش غياب مسجل النهاردة." : "No absences recorded today."}</p>
          ) : (
            <div className="ov-list">
              {s.attendance.absentToday.map((a) => (
                <div className="ov-item" key={a._id}>
                  <div style={{ minWidth: 0 }}>
                    <strong>{a.student?.fullName ?? "—"}</strong>
                    <small className="ov-sub">
                      {[a.student?.studentCode, a.schoolClass, a.bus].filter(Boolean).join(" · ")}
                    </small>
                  </div>
                  <span className="badge badge-rose">{tripName(a.trip)}</span>
                </div>
              ))}
              {at.absent > s.attendance.absentToday.length && (
                <small className="ov-sub" style={{ textAlign: "center" }}>
                  {ar ? `و ${at.absent - s.attendance.absentToday.length} آخرين...` : `and ${at.absent - s.attendance.absentToday.length} more...`}
                </small>
              )}
            </div>
          )}
        </div>

        <div className="panel-card">
          {head(ar ? "الامتحانات" : "Exams", isSuperAdmin ? "exams" : undefined)}
          <KV
            rows={[
              { label: ar ? "مفتوحة" : "Open", value: s.exams.open },
              { label: ar ? "معتمدة" : "Approved", value: s.exams.approved, tone: "good" },
              { label: ar ? "منتظرة اعتمادك" : "Awaiting your approval", value: s.exams.pendingApproval, tone: s.exams.pendingApproval ? "bad" : undefined },
            ]}
          />
          {s.exams.pendingList.length > 0 && (
            <>
              <h3 className="ov-h3">{ar ? "جاهزة للاعتماد" : "Ready for approval"}</h3>
              <div className="ov-list">
                {s.exams.pendingList.map((e) => (
                  isSuperAdmin ? (
                    <button type="button" key={e._id} className="ov-item ov-item--btn" onClick={() => onNavigate("exams")}>
                      <div style={{ minWidth: 0, textAlign: "start" }}>
                        <strong>{e.title}</strong>
                        <small className="ov-sub">{[e.schoolClass, e.subject, e.term].join(" · ")}</small>
                      </div>
                      <span className="badge badge-amber">{ar ? `${e.submitted} درجة` : `${e.submitted} scores`}</span>
                    </button>
                  ) : (
                    <div key={e._id} className="ov-item">
                      <div style={{ minWidth: 0, textAlign: "start" }}>
                        <strong>{e.title}</strong>
                        <small className="ov-sub">{[e.schoolClass, e.subject, e.term].join(" · ")}</small>
                      </div>
                      <span className="badge badge-amber">{ar ? `${e.submitted} درجة` : `${e.submitted} scores`}</span>
                    </div>
                  )
                ))}
              </div>
            </>
          )}
          {s.exams.upcomingRelease.length > 0 && (
            <>
              <h3 className="ov-h3">{ar ? "نتائج هتتنشر قريب" : "Results scheduled to release"}</h3>
              <div className="ov-list">
                {s.exams.upcomingRelease.map((e) => (
                  <div className="ov-item" key={e._id}>
                    <strong>{e.title}</strong>
                    <small className="ov-sub">{formatDateTime(e.releaseAt, lang)}</small>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* النتائج */}
      <div className="ov-grid-2">
        <div className="panel-card">
          {head(ar ? "توزيع الدرجات المعتمدة" : "Approved score distribution", "reports", ar ? "التقارير" : "Reports")}
          {s.results.approvedCount === 0 ? (
            <p className="ov-empty">{ar ? "لسه مفيش نتائج معتمدة." : "No approved results yet."}</p>
          ) : (
            <div className="ov-list" style={{ gap: ".8rem" }}>
              <Meter label={ar ? "ممتاز (85%+)" : "Excellent (85%+)"} value={rd.excellent} max={rdMax} color="#16a34a" right={rd.excellent} />
              <Meter label={ar ? "جيد (65–84%)" : "Good (65–84%)"} value={rd.good} max={rdMax} color="#1b5cff" right={rd.good} />
              <Meter label={ar ? "مقبول (50–64%)" : "Pass (50–64%)"} value={rd.pass} max={rdMax} color="#d97706" right={rd.pass} />
              <Meter label={ar ? "راسب (أقل من 50%)" : "Fail (<50%)"} value={rd.fail} max={rdMax} color="#e11d48" right={rd.fail} />
            </div>
          )}
          <p className="ov-foot">
            {ar
              ? `المتوسط ${s.results.approvedCount ? s.results.average + "%" : "—"} · نسبة النجاح ${pctText(s.results.passRate)} · من ${s.results.approvedCount} درجة (الدرجة ÷ الدرجة النهائية للامتحان).`
              : `Average ${s.results.approvedCount ? s.results.average + "%" : "—"} · pass rate ${pctText(s.results.passRate)} · ${s.results.approvedCount} scores (score ÷ exam max).`}
          </p>
        </div>

        <div className="panel-card">
          {head(ar ? "أداء المواد" : "Subject performance")}
          {s.subjects.length === 0 ? (
            <p className="ov-empty">{ar ? "لسه مفيش نتائج معتمدة." : "No approved results yet."}</p>
          ) : (
            <div className="ov-list" style={{ gap: ".7rem" }}>
              {s.subjects.slice(0, 8).map((x) => (
                <Meter key={x.name} label={x.name} value={x.average} max={100} color={x.average >= 85 ? "#16a34a" : x.average >= 50 ? "#1b5cff" : "#e11d48"} right={`${x.average}%`} />
              ))}
              {s.subjects.length > 8 && <small className="ov-sub">{ar ? `+${s.subjects.length - 8} مواد في التقرير الكامل` : `+${s.subjects.length - 8} more in the full report`}</small>}
            </div>
          )}
        </div>
      </div>

      {/* الفصول */}
      <div className="panel-card">
        {head(ar ? "الفصول: الطلاب والأداء" : "Classes: students & performance", "academics")}
        {s.classes.length === 0 ? (
          <p className="ov-empty">{t.common.noData}</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.admin.academics.grade}</th>
                  <th>{t.admin.students.classLabel}</th>
                  <th>{ar ? "عدد الطلاب" : "Students"}</th>
                  <th style={{ width: "26%" }} />
                  <th>{ar ? "متوسط الدرجات" : "Average"}</th>
                  <th>{ar ? "نسبة النجاح" : "Pass rate"}</th>
                </tr>
              </thead>
              <tbody>
                {s.classes.map((c) => (
                  <tr key={c._id}>
                    <td>{c.grade}</td>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.students}</td>
                    <td>
                      <div className="ov-bar"><i style={{ width: `${(c.students / maxClass) * 100}%`, background: "var(--blue)" }} /></div>
                    </td>
                    <td><span className={`badge ${toneForPct(c.average)}`}>{pctText(c.average)}</span></td>
                    <td>{pctText(c.passRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* الباصات */}
      <div className="panel-card">
        {head(ar ? "الباصات اليوم" : "Buses today", "buses")}
        {s.buses.length === 0 ? (
          <p className="ov-empty">{t.common.noData}</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{ar ? "الباص" : "Bus"}</th>
                  <th>{ar ? "المشرف" : "Supervisor"}</th>
                  <th>{ar ? "طلاب مسجلين" : "Assigned"}</th>
                  <th>{t.admin.attendance.presentCount}</th>
                  <th>{t.admin.attendance.absentCount}</th>
                  <th>{t.admin.attendance.noRideCount}</th>
                  <th style={{ width: "18%" }}>{ar ? "نسبة الركوب" : "Ride rate"}</th>
                </tr>
              </thead>
              <tbody>
                {s.buses.map((b) => {
                  const r = ratio(b.today.present, sum(b.today));
                  return (
                    <tr key={b._id}>
                      <td>
                        <strong>{b.name}</strong> {b.plate && <small style={{ color: "var(--muted)" }}>({b.plate})</small>}
                        {!b.active && <span className="badge badge-slate" style={{ marginInlineStart: 6 }}>{ar ? "غير نشط" : "Inactive"}</span>}
                      </td>
                      <td>{b.supervisor ?? (b.active ? <span className="badge badge-amber">{ar ? "بدون مشرف" : "No supervisor"}</span> : "—")}</td>
                      <td>{b.students}</td>
                      <td style={{ color: COLORS.present, fontWeight: 800 }}>{b.today.present}</td>
                      <td style={{ color: COLORS.absent, fontWeight: 800 }}>{b.today.absent}</td>
                      <td style={{ color: COLORS.no_ride, fontWeight: 800 }}>{b.today.no_ride}</td>
                      <td>
                        <div className="ov-rate">
                          <div className="ov-bar"><i style={{ width: `${r ?? 0}%`, background: COLORS.present }} /></div>
                          <b>{pctText(r)}</b>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* الأمان + الكادر والمحتوى */}
      <div className={isSuperAdmin ? "ov-grid-2" : undefined}>
        {isSuperAdmin && (
          <div className="panel-card">
            {head(ar ? "الأمان والأجهزة" : "Security & devices", "logs", ar ? "السجل" : "Logs")}
            <div className="ov-spark">
              <div>
                <small>{ar ? "عمليات الدخول يوم بيوم" : "Sign-ins per day"}</small>
                <Spark values={s.security.daily.map((d) => d.logins)} color="#1b5cff" />
              </div>
              <div>
                <small>{ar ? "الدخول الفاشل" : "Failed sign-ins"}</small>
                <Spark values={s.security.daily.map((d) => d.failed)} color="#e11d48" />
              </div>
            </div>
            <p className="ov-foot" style={{ marginTop: 0 }}>
              {ar ? `أعلى يوم دخول: ${maxLogin} عملية.` : `Peak day: ${maxLogin} sign-ins.`}
            </p>
            <KV
              rows={[
                { label: ar ? "أجهزة مرتبطة" : "Active devices", value: s.totals.devicesActive },
                { label: ar ? "أجهزة مفكوكة" : "Revoked devices", value: s.totals.devicesRevoked },
                { label: ar ? "طلاب بدون جهاز مرتبط" : "Students without a device", value: s.totals.studentsWithoutDevice, tone: s.totals.studentsWithoutDevice ? "warn" : undefined },
                { label: ar ? "دخول فاشل (7 أيام)" : "Failed sign-ins (7d)", value: s.security.failedLogins7d, tone: s.security.failedLogins7d ? "bad" : undefined },
                { label: t.admin.stats.rejectedDevices7d, value: s.security.rejectedDevices7d, tone: s.security.rejectedDevices7d ? "bad" : undefined },
                { label: ar ? "حسابات مقفولة حالياً" : "Locked accounts now", value: s.security.lockedAccounts, tone: s.security.lockedAccounts ? "bad" : undefined },
              ]}
            />
          </div>
        )}

        <div className="panel-card">
          {head(ar ? "الكادر والمحتوى" : "Staff & content", "users", t.admin.nav.users)}
          <h3 className="ov-h3" style={{ marginTop: 0 }}>{ar ? "الموظفون (نشط / الكل)" : "Staff (active / total)"}</h3>
          <KV rows={staffEntries.map(([r, v]) => ({ label: roleName(r), value: `${v.active} / ${v.total}` }))} />
          <h3 className="ov-h3">{ar ? "المحتوى" : "Content"}</h3>
          <KV
            rows={[
              { label: ar ? "الإعلانات (مجدولة)" : "Announcements (scheduled)", value: `${s.content.announcements} (${s.content.scheduledAnnouncements})` },
              { label: ar ? "الألبومات / الملفات" : "Albums / files", value: `${s.content.albums} / ${s.content.media}` },
              { label: ar ? "ملاحظات (7 أيام)" : "Notes (7d)", value: s.content.notes7d },
              { label: ar ? "واجبات (7 أيام)" : "Homework (7d)", value: s.content.homework7d },
              { label: ar ? "الباصات (نشطة / الكل)" : "Buses (active / total)", value: `${s.totals.busesActive} / ${s.totals.buses}` },
              { label: ar ? "الفصول / المواد" : "Classes / subjects", value: `${s.totals.classes} / ${s.totals.subjects}` },
            ]}
          />
        </div>
      </div>

      {/* آخر الدخول + آخر العمليات (للمديرين المخصصين فقط) */}
      {isSuperAdmin && (
      <div className="ov-grid-2">
        <div className="panel-card">
          {head(ar ? "آخر عمليات الدخول" : "Recent sign-ins", "logs")}
          <div className="ov-list">
            {s.recentLogins.length === 0 && <p className="ov-empty">{t.common.noData}</p>}
            {s.recentLogins.map((l) => (
              <div className="ov-item" key={l._id}>
                <div style={{ minWidth: 0 }}>
                  <strong>{l.actor?.name ?? "—"}</strong> <span className="badge badge-blue">{l.actor ? roleName(l.actor.role) : "—"}</span>
                  {l.ip && <small className="ov-sub" dir="ltr" style={{ textAlign: ar ? "right" : "left" }}>{l.ip}</small>}
                </div>
                <small className="ov-sub" style={{ whiteSpace: "nowrap" }}>{formatDateTime(l.createdAt, lang)}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-card">
          {head(ar ? "آخر العمليات" : "Recent activity", "logs")}
          <div className="ov-list">
            {s.recentActivity.length === 0 && <p className="ov-empty">{t.common.noData}</p>}
            {s.recentActivity.map((l) => (
              <div className="ov-item ov-item--col" key={l._id}>
                <div className="ov-row-head">
                  <span className={`badge ${tones[actionTone(l.action)]}`}>{actionLabel(l.action, lang)}</span>
                  <small className="ov-sub" style={{ whiteSpace: "nowrap" }}>{formatDateTime(l.createdAt, lang)}</small>
                </div>
                <div style={{ color: "var(--ink-2)" }}>
                  <strong>{l.actor?.name ?? (ar ? "النظام" : "System")}</strong>
                  {logTarget(l) && <> · {logTarget(l)}</>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      <div className="panel-card">
        <h2 className="panel-title" style={{ marginBottom: "1rem" }}>{ar ? "اختصارات سريعة" : "Quick actions"}</h2>
        <div className="quick-actions">
          {quick.map((q) => (
            <button key={q.id} type="button" className={`qa-btn${q.primary ? " is-primary" : ""}`} onClick={() => onNavigate(q.id)}>
              <span>{q.label}</span>
              <Arrow size={16} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}