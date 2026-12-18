// admin/AdminOpsSection.tsx  (استبدال)
// حذف سجل حضور + فلاتر وصفحات، PDF للنتيجة، أجهزة مرتبطة بتفاصيل حقيقية (موديل + GPS)، سجل عمليات مفهوم
"use client";

import { Fragment, useEffect, useState, useCallback, type FormEvent } from "react";
import {
  Check, ChevronDown, ChevronUp, Edit3, FileText, Lock, MapPin, Monitor, Plus,
  RefreshCw, RotateCcw, Smartphone, Tablet, Trash2, Unlock,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate, formatDateTime } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { parseUserAgent } from "@/lib/userAgent";
import { openReportWindow, renderReport, type Cell } from "@/lib/printReport";
import {
  actionLabel, actionTone, entityLabel, logChanges, logTarget, prettify, type LogItem,
} from "@/lib/auditLabels";

import { Select } from "@/components/shared/Select";
import { DateField, DateTimeField, SearchField, TextField } from "@/components/shared/Fields";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

function Pager({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage: (p: number) => void }) {
  const { t } = useLanguage();
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total <= limit) return null;
  return (
    <div className="pager">
      <span className="pager-info">
        {t.common.page} {page} {t.common.of} {pages}
      </span>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button type="button" className="btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t.common.prev}</button>
        <button type="button" className="btn-outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t.common.next}</button>
      </div>
    </div>
  );
}

const place = (...parts: (string | undefined)[]) => parts.filter(Boolean).join("، ");

export function AdminBusesSection() {
  const { lang, t } = useLanguage();
  const confirm = useConfirm();
  const [buses, setBuses] = useState<{ _id: string; name: string; plate?: string; active: boolean; supervisor?: { _id: string; name: string } }[]>([]);
  const [supervisors, setSupervisors] = useState<{ _id: string; name: string; username: string }[]>([]);
  const [scanLogs, setScanLogs] = useState<{ _id: string; result: string; trip?: string; createdAt: string; bus?: { name: string }; student?: { fullName: string; studentCode: string }; supervisor?: { name: string } }[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [supervisor, setSupervisor] = useState("");
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, uRes, sRes] = await Promise.all([
        apiFetch<{ items: typeof buses }>("/api/admin/buses"),
        apiFetch<{ items: typeof supervisors }>("/api/admin/users?role=bus_supervisor&limit=100"),
        apiFetch<{ items: typeof scanLogs }>("/api/admin/scan-logs?limit=50"),
      ]);
      setBuses(bRes.items || []);
      setSupervisors(uRes.items || []);
      setScanLogs(sRes.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setPlate("");
    setSupervisor("");
    setActive(true);
  }

  const fail = (err: unknown) => setError(err instanceof Error ? err.message : t.common.errorGeneric);

  async function saveBus(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      if (editingId) {
        await apiFetch(`/api/admin/buses/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify({ name, plate, supervisor: supervisor || null, active }),
        });
      } else {
        await apiFetch("/api/admin/buses", {
          method: "POST",
          body: JSON.stringify({ name, ...(plate && { plate }), ...(supervisor && { supervisor }) }),
        });
      }
      resetForm();
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteBus(b: { _id: string; name: string }) {
    if (!(await confirm({ message: t.admin.buses.deleteBusConfirm, subject: b.name }))) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/admin/buses/${b._id}`, { method: "DELETE" });
      if (editingId === b._id) resetForm();
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteScanLog(id: string) {
    if (!(await confirm(t.common.confirmDelete))) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/scan-logs/${id}`, { method: "DELETE" });
      setScanLogs((rows) => rows.filter((r) => r._id !== id));
    } catch (err) {
      fail(err);
    }
  }

  async function pruneScanLogs() {
    if (!(await confirm({ message: t.admin.buses.pruneLogsConfirm }))) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/admin/scan-logs/prune", { method: "POST", body: JSON.stringify({ olderThanDays: 30 }) });
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 290px), 1fr))", gap: "1.25rem" }}>
        <div className="panel-card">
          <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
            {editingId ? t.admin.buses.editBus : t.admin.buses.addBus}
          </h2>
          <form onSubmit={saveBus}>
            <div className="form-field">
              <label className="form-label" htmlFor="bus-name">{t.admin.buses.busName}</label>
              <TextField id="bus-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="bus-plate">{t.admin.buses.plate}</label>
              <TextField id="bus-plate" value={plate} onChange={(e) => setPlate(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">{t.admin.buses.supervisor}</label>
              <Select className="form-select" value={supervisor} onChange={(e) => setSupervisor(e.target.value)}>
                <option value="">{t.admin.buses.noSupervisor}</option>
                {supervisors.map((s) => (
                  <option key={s._id} value={s._id}>{s.name} (@{s.username})</option>
                ))}
              </Select>
            </div>
            {editingId && (
              <div className="form-field">
                <label className="form-label">{t.common.status}</label>
                <Select className="form-select" value={active ? "1" : "0"} onChange={(e) => setActive(e.target.value === "1")}>
                  <option value="1">{t.common.active}</option>
                  <option value="0">{t.common.suspended}</option>
                </Select>
              </div>
            )}
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <button type="submit" className="btn-pill-blue">
                <Plus size={15} /> {editingId ? t.common.save : t.admin.buses.addBus}
              </button>
              {editingId && <button type="button" className="btn-outline" onClick={resetForm}>{t.common.cancel}</button>}
            </div>
          </form>
        </div>

        <div className="panel-card">
          <h2 className="panel-title" style={{ marginBottom: "1rem" }}>{t.admin.nav.buses}</h2>
          {loading && buses.length === 0 ? (
            <NotebookLoader variant="card" label={t.common.loading} />
          ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.admin.buses.busName}</th>
                  <th>{t.admin.buses.plate}</th>
                  <th>{t.admin.buses.supervisor}</th>
                  <th>{t.common.status}</th>
                  <th>{t.common.actions}</th>
                </tr>
              </thead>
              <tbody>
                {buses.map((b) => (
                  <tr key={b._id}>
                    <td><strong>{b.name}</strong></td>
                    <td>{b.plate || "—"}</td>
                    <td>{b.supervisor?.name || "—"}</td>
                    <td>
                      <span className={`badge ${b.active ? "badge-green" : "badge-slate"}`}>
                        {b.active ? t.common.active : t.common.suspended}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "0.35rem" }}>
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ padding: "0.3rem 0.55rem" }}
                          aria-label={t.common.edit}
                          onClick={() => {
                            setEditingId(b._id);
                            setName(b.name);
                            setPlate(b.plate ?? "");
                            setSupervisor(b.supervisor?._id ?? "");
                            setActive(b.active);
                          }}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button type="button" className="btn-danger-soft" style={{ padding: "0.3rem 0.55rem" }} aria-label={t.common.delete} onClick={() => deleteBus(b)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.buses.scanLogsTitle}</h2>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className="btn-danger-soft" onClick={pruneScanLogs}>
              <Trash2 size={15} /> {t.admin.buses.pruneLogs}
            </button>
            <button type="button" className="btn-outline" onClick={load}><RefreshCw size={15} /> {t.common.refresh}</button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.common.date}</th>
                <th>{t.admin.buses.busName}</th>
                <th>{t.admin.students.fullName}</th>
                <th>{t.admin.buses.supervisor}</th>
                <th>{t.common.status}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {scanLogs.map((log) => (
                <tr key={log._id}>
                  <td>{formatDateTime(log.createdAt, lang)}</td>
                  <td>{log.bus?.name || "—"}</td>
                  <td>{log.student ? `${log.student.fullName} (${log.student.studentCode})` : "—"}</td>
                  <td>{log.supervisor?.name || "—"}</td>
                  <td>
                    <span className={`badge ${log.result === "ok" ? "badge-green" : "badge-rose"}`}>
                      {t.common.scanResultLabels[log.result] ?? log.result}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="btn-danger-soft" style={{ padding: "0.3rem 0.55rem" }} aria-label={t.common.delete} onClick={() => deleteScanLog(log._id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Attendance (مع خيار الحذف + فلاتر + صفحات)                          */
/* ------------------------------------------------------------------ */

interface AttendanceItem {
  _id: string;
  date: string;
  trip: string;
  status: string;
  scannedAt: string;
  manual?: boolean;
  note?: string;
  student?: { fullName: string; studentCode: string };
  bus?: { name: string };
  supervisor?: { name: string };
}

const ATT_LIMIT = 25;

export function AdminAttendanceSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();

  const [date, setDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tripFilter, setTripFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<AttendanceItem[]>([]);
  const [summary, setSummary] = useState({ present: 0, absent: 0, no_ride: 0 });
  const [students, setStudents] = useState<{ _id: string; fullName: string; studentCode: string }[]>([]);

  const [overrideStudent, setOverrideStudent] = useState("");
  const [overrideTrip, setOverrideTrip] = useState<"morning_pickup" | "afternoon_dropoff">("morning_pickup");
  const [overrideStatus, setOverrideStatus] = useState<"present" | "absent" | "no_ride">("present");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(ATT_LIMIT) });
      if (date) qs.set("date", date);
      if (statusFilter) qs.set("status", statusFilter);
      if (tripFilter) qs.set("trip", tripFilter);
      const res = await apiFetch<{ items: AttendanceItem[]; total: number; summary: typeof summary }>(`/api/admin/attendance?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
      setSummary(res.summary || { present: 0, absent: 0, no_ride: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [date, statusFilter, tripFilter, page, t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    apiFetch<{ items: typeof students }>("/api/admin/students?limit=100")
      .then((res) => {
        setStudents(res.items || []);
        if (res.items?.length) setOverrideStudent((prev) => prev || res.items[0]._id);
      })
      .catch(() => { });
  }, []);

  async function submitOverride(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/admin/attendance", {
        method: "POST",
        body: JSON.stringify({
          student: overrideStudent,
          ...(date && { date }),
          trip: overrideTrip,
          status: overrideStatus,
        }),
      });
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function removeRecord(a: AttendanceItem) {
    const subject = `${a.student?.fullName ?? "—"} · ${t.common.tripLabels[a.trip] ?? a.trip} · ${a.date}`;
    if (!(await confirm({ message: t.common.confirmDelete, subject }))) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/admin/attendance/${a._id}`, { method: "DELETE" });
      setSuccess(t.common.successSaved);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}
      <div className="kpi-grid">
        <div className="kpi-card"><div><div className="kpi-label">{t.admin.attendance.presentCount}</div><div className="kpi-value">{summary.present}</div></div></div>
        <div className="kpi-card"><div><div className="kpi-label">{t.admin.attendance.absentCount}</div><div className="kpi-value">{summary.absent}</div></div></div>
        <div className="kpi-card"><div><div className="kpi-label">{t.admin.attendance.noRideCount}</div><div className="kpi-value">{summary.no_ride}</div></div></div>
      </div>

      <div className="panel-card">
        <h3 className="panel-title" style={{ marginBottom: "0.85rem" }}>{t.admin.attendance.manualOverride}</h3>
        <form onSubmit={submitOverride} className="toolbar-row">
          <Select className="form-select" style={{ width: "auto", minWidth: 200 }} value={overrideStudent} onChange={(e) => setOverrideStudent(e.target.value)}>
            {students.map((s) => (
              <option key={s._id} value={s._id}>{s.fullName} ({s.studentCode})</option>
            ))}
          </Select>
          <Select className="form-select" style={{ width: "auto" }} value={overrideTrip} onChange={(e) => setOverrideTrip(e.target.value as typeof overrideTrip)}>
            <option value="morning_pickup">{t.common.tripLabels.morning_pickup}</option>
            <option value="afternoon_dropoff">{t.common.tripLabels.afternoon_dropoff}</option>
          </Select>
          <Select className="form-select" style={{ width: "auto" }} value={overrideStatus} onChange={(e) => setOverrideStatus(e.target.value as typeof overrideStatus)}>
            <option value="present">{t.admin.attendance.presentCount}</option>
            <option value="absent">{t.admin.attendance.absentCount}</option>
            <option value="no_ride">{t.admin.attendance.noRideCount}</option>
          </Select>
          <button type="submit" className="btn-pill-blue">{t.common.save}</button>
        </form>
      </div>

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.nav.attendance} ({total})</h2>
          <div className="filters-row">
            <DateField
              style={{ width: 190 }}
              value={date}
              placeholder={ar ? "النهاردة" : "Today"}
              title={date ? undefined : ar ? "فاضي = النهاردة" : "Empty = today"}
              aria-label={t.common.date}
              onChange={(e) => { setDate(e.target.value); setPage(1); }}
            />
            <Select className="form-select" style={{ width: "auto" }} value={tripFilter} onChange={(e) => { setTripFilter(e.target.value); setPage(1); }}>
              <option value="">{t.bus.selectTrip}: {t.common.all}</option>
              <option value="morning_pickup">{t.common.tripLabels.morning_pickup}</option>
              <option value="afternoon_dropoff">{t.common.tripLabels.afternoon_dropoff}</option>
            </Select>
            <Select className="form-select" style={{ width: "auto" }} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">{t.common.status}: {t.common.all}</option>
              <option value="present">{t.admin.attendance.presentCount}</option>
              <option value="absent">{t.admin.attendance.absentCount}</option>
              <option value="no_ride">{t.admin.attendance.noRideCount}</option>
            </Select>
          </div>
        </div>
        {!date && (
          <p style={{ margin: "0 0 0.75rem", fontSize: "0.8rem", color: "var(--muted)" }}>
            {ar ? "معروض: سجلات النهاردة. اختار تاريخ لعرض يوم تاني." : "Showing today's records. Pick a date to see another day."}
          </p>
        )}
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.common.date}</th>
                <th>{t.admin.students.fullName}</th>
                <th>{t.admin.buses.busName}</th>
                <th>{t.bus.selectTrip}</th>
                <th>{t.common.status}</th>
                <th>{t.common.time}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <tr><td colSpan={7}><NotebookLoader variant="inline" label={t.common.loading} /></td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: "center", color: "var(--muted)" }}>{t.common.noData}</td></tr>
              ) : null}
              {items.map((a) => (
                <tr key={a._id}>
                  <td>{a.date}</td>
                  <td>{a.student ? `${a.student.fullName} (${a.student.studentCode})` : "—"}</td>
                  <td>{a.bus?.name || "—"}</td>
                  <td>{t.common.tripLabels[a.trip] ?? a.trip}</td>
                  <td>
                    <span className={`badge ${a.status === "present" ? "badge-green" : a.status === "absent" ? "badge-rose" : "badge-amber"}`}>
                      {t.common.attendanceStatusLabels[a.status]}
                    </span>
                    {a.manual && <small style={{ display: "block", color: "var(--muted)" }}>{ar ? "يدوي" : "Manual"}</small>}
                    {a.note && <small style={{ display: "block", color: "var(--muted)", overflowWrap: "anywhere" }}>{a.note}</small>}
                  </td>
                  <td>{formatDateTime(a.scannedAt, lang)}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-danger-soft btn-icon-sq"
                      title={t.common.delete}
                      aria-label={t.common.delete}
                      onClick={() => removeRecord(a)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager page={page} total={total} limit={ATT_LIMIT} onPage={setPage} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Exams (مع تحميل PDF منظم)                                           */
/* ------------------------------------------------------------------ */

interface ExamItem {
  _id: string;
  title: string;
  term: string;
  date: string;
  maxScore: number;
  status: "open" | "approved";
  releaseAt?: string;
  schoolClass?: { name: string };
  subject?: { name: string };
}

interface ExamResultRow {
  student: { _id: string; fullName: string; studentCode: string };
  score: number | null;
  percentage: number | null;
  grade: string | null;
  status: string | null;
}

export function AdminExamsSection({ school }: { school?: PublicSchoolInfo }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [releaseInputs, setReleaseInputs] = useState<Record<string, string>>({});
  const [inspected, setInspected] = useState<{ title: string; rows: ExamResultRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: ExamItem[] }>("/api/controller/exams");
      setExams(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  async function approveExam(id: string) {
    setError(null);
    setSuccess(null);
    try {
      const ra = releaseInputs[id];
      await apiFetch(`/api/admin/exams/${id}/approve`, {
        method: "POST",
        body: JSON.stringify(ra ? { releaseAt: new Date(ra).toISOString() } : {}),
      });
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function reopenExam(id: string) {
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/admin/exams/${id}/reopen`, { method: "POST" });
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function inspect(id: string, title: string) {
    try {
      const res = await apiFetch<{ rows: ExamResultRow[] }>(`/api/controller/exams/${id}/results`);
      setInspected({ title, rows: res.rows || [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function exportPdf(ex: ExamItem) {
    // لازم نفتح النافذة قبل أي await عشان المتصفح ميعتبرهاش popup مزعج
    const win = openReportWindow(lang);
    if (!win) {
      setError(ar ? "اسمح للنوافذ المنبثقة (Pop-ups) عشان يتحمل الـ PDF." : "Please allow pop-ups to download the PDF.");
      return;
    }
    setError(null);
    try {
      const res = await apiFetch<{ rows: ExamResultRow[] }>(`/api/controller/exams/${ex._id}/results`);
      const rows = res.rows || [];
      const scored = rows.filter((r) => r.score !== null);
      const pcts = scored.map((r) => r.percentage ?? 0);
      const avg = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
      const passed = pcts.filter((p) => p >= 50).length;

      const gradeCount = new Map<string, number>();
      for (const r of scored) gradeCount.set(r.grade ?? "—", (gradeCount.get(r.grade ?? "—") ?? 0) + 1);

      const statusTone = (s: string | null) => (s === "approved" ? "good" : s === "submitted" ? "info" : "warn") as "good" | "info" | "warn";

      renderReport(win, {
        lang,
        title: `${ar ? "كشف نتيجة" : "Result sheet"}: ${ex.title}`,
        subtitle: [ex.schoolClass?.name, ex.subject?.name, ex.term].filter(Boolean).join(" · "),
        schoolName: school ? (ar ? school.schoolName : school.schoolNameEn) : undefined,
        meta: [
          { label: t.controller.class, value: ex.schoolClass?.name ?? "—" },
          { label: t.controller.subject, value: ex.subject?.name ?? "—" },
          { label: t.controller.term, value: ex.term },
          { label: t.controller.examDate, value: formatDate(ex.date, lang) },
          { label: t.controller.maxScore, value: String(ex.maxScore) },
          { label: t.common.status, value: t.common.examStatusLabels[ex.status] },
          { label: t.admin.exams.releaseAt, value: ex.releaseAt ? formatDateTime(ex.releaseAt, lang) : "—" },
        ],
        sections: [
          {
            title: ar ? "ملخص النتائج" : "Summary",
            kpis: [
              { label: ar ? "عدد الطلاب" : "Students", value: rows.length },
              { label: ar ? "تم رصد درجاتهم" : "Scored", value: scored.length },
              { label: ar ? "المتوسط" : "Average", value: `${avg.toFixed(1)}%` },
              { label: ar ? "أعلى نسبة" : "Highest", value: pcts.length ? `${Math.max(...pcts)}%` : "—", tone: "good" },
              { label: ar ? "أقل نسبة" : "Lowest", value: pcts.length ? `${Math.min(...pcts)}%` : "—", tone: "bad" },
              { label: ar ? "نسبة النجاح (≥50%)" : "Pass rate (≥50%)", value: pcts.length ? `${Math.round((passed / pcts.length) * 100)}%` : "—" },
              { label: ar ? "ناجحون" : "Passed", value: passed, tone: "good" },
              { label: ar ? "راسبون" : "Failed", value: pcts.length - passed, tone: pcts.length - passed ? "bad" : undefined },
            ],
          },
          {
            title: ar ? "توزيع التقديرات" : "Grade distribution",
            table: {
              headers: [t.parent.overallGrade, ar ? "عدد الطلاب" : "Students"],
              rows: Array.from(gradeCount.entries()).map(([g, n]) => [g, n]),
            },
          },
          {
            title: ar ? "درجات الطلاب" : "Student scores",
            table: {
              headers: ["#", t.parent.studentCode, t.admin.students.fullName, t.parent.score, t.parent.percentage, t.parent.overallGrade, t.common.status],
              rows: rows.map((r, i): Cell[] => [
                i + 1,
                r.student.studentCode,
                r.student.fullName,
                r.score !== null ? `${r.score} / ${ex.maxScore}` : "—",
                r.percentage !== null ? `${r.percentage}%` : "—",
                r.grade ?? "—",
                r.status ? { text: t.common.resultStatusLabels[r.status] ?? r.status, tone: statusTone(r.status) } : "—",
              ]),
            },
          },
        ],
      });
    } catch (err) {
      win.close();
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.nav.exams}</h2>
          <button type="button" className="btn-outline" onClick={load}><RefreshCw size={15} /> {t.common.refresh}</button>
        </div>

        {loading && exams.length === 0 ? (
          <NotebookLoader variant="card" label={t.common.loading} />
        ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.controller.examTitle}</th>
                <th>{t.controller.class}</th>
                <th>{t.controller.subject}</th>
                <th>{t.common.status}</th>
                <th>{t.admin.exams.releaseAt}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((ex) => (
                <tr key={ex._id}>
                  <td>
                    <strong>{ex.title}</strong>
                    <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{ex.term} · {formatDate(ex.date, lang)}</div>
                  </td>
                  <td>{ex.schoolClass?.name}</td>
                  <td>{ex.subject?.name}</td>
                  <td>
                    <span className={`badge ${ex.status === "approved" ? "badge-green" : "badge-amber"}`}>
                      {t.common.examStatusLabels[ex.status]}
                    </span>
                  </td>
                  <td>
                    {ex.status === "open" ? (
                      <DateTimeField
                        style={{ minWidth: 280 }}
                        aria-label={t.admin.exams.releaseAt}
                        value={releaseInputs[ex._id] ?? ""}
                        onChange={(e) => setReleaseInputs((p) => ({ ...p, [ex._id]: e.target.value }))}
                      />
                    ) : (
                      <span>{ex.releaseAt ? formatDateTime(ex.releaseAt, lang) : "—"}</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      <button type="button" className="btn-outline" onClick={() => inspect(ex._id, ex.title)}>
                        {t.admin.exams.inspectResults}
                      </button>
                      {ex.status === "open" ? (
                        <button type="button" className="btn-pill-blue" style={{ padding: "0.45rem 0.9rem", fontSize: "0.8rem" }} onClick={() => approveExam(ex._id)}>
                          <Lock size={14} /> {t.admin.exams.approve}
                        </button>
                      ) : (
                        <button type="button" className="btn-outline" onClick={() => reopenExam(ex._id)}>
                          <Unlock size={14} /> {t.admin.exams.reopen}
                        </button>
                      )}
                      <button type="button" className="btn-outline" onClick={() => exportPdf(ex)} title={ar ? "تحميل كشف النتيجة PDF" : "Download result sheet as PDF"}>
                        <FileText size={14} /> PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {inspected && (
        <div className="panel-card">
          <div className="panel-head">
            <h3 className="panel-title">{inspected.title}</h3>
            <button type="button" className="btn-outline" onClick={() => setInspected(null)}>{t.common.close}</button>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.parent.studentCode}</th>
                  <th>{t.admin.students.fullName}</th>
                  <th>{t.parent.score}</th>
                  <th>{t.parent.percentage}</th>
                  <th>{t.parent.overallGrade}</th>
                  <th>{t.common.status}</th>
                </tr>
              </thead>
              <tbody>
                {inspected.rows.map((r) => (
                  <tr key={r.student._id}>
                    <td><strong>{r.student.studentCode}</strong></td>
                    <td>{r.student.fullName}</td>
                    <td>{r.score ?? "—"}</td>
                    <td>{r.percentage !== null ? `${r.percentage}%` : "—"}</td>
                    <td>{r.grade ?? "—"}</td>
                    <td>{r.status ? <span className="badge badge-blue">{t.common.resultStatusLabels[r.status]}</span> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminNotesSection() {
  const { lang, t } = useLanguage();
  const [notes, setNotes] = useState<{ _id: string; type: string; content: string; visibleToParent: boolean; createdAt: string; student?: { fullName: string; studentCode: string }; teacher?: { name: string } }[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = typeFilter ? `?limit=100&type=${typeFilter}` : "?limit=100";
      const res = await apiFetch<{ items: typeof notes }>(`/api/admin/notes${qs}`);
      setNotes(res.items || []);
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    load().catch(() => { });
  }, [load]);

  return (
    <div className="panel-card">
      <div className="panel-head">
        <h2 className="panel-title">{t.admin.nav.notes}</h2>
        <Select className="form-select" style={{ width: "auto" }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">{t.common.all}</option>
          <option value="academic">{t.common.noteTypeLabels.academic}</option>
          <option value="behavioral">{t.common.noteTypeLabels.behavioral}</option>
          <option value="positive">{t.common.noteTypeLabels.positive}</option>
          <option value="follow_up">{t.common.noteTypeLabels.follow_up}</option>
        </Select>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t.admin.students.fullName}</th>
              <th>{t.admin.academics.teacher}</th>
              <th>{t.teacher.noteType}</th>
              <th>{t.teacher.noteContent}</th>
              <th>{t.common.date}</th>
            </tr>
          </thead>
          <tbody>
            {loading && notes.length === 0 ? (
              <tr><td colSpan={5}><NotebookLoader variant="inline" label={t.common.loading} /></td></tr>
            ) : notes.length === 0 ? (
              <tr><td colSpan={5} style={{ textAlign: "center", color: "var(--muted)" }}>{t.common.noData}</td></tr>
            ) : null}
            {notes.map((n) => (
              <tr key={n._id}>
                <td>{n.student ? `${n.student.fullName} (${n.student.studentCode})` : "—"}</td>
                <td>{n.teacher?.name || "—"}</td>
                <td><span className="badge badge-blue">{t.common.noteTypeLabels[n.type]}</span></td>
                <td style={{ maxWidth: 320 }}>{n.content}</td>
                <td>{formatDateTime(n.createdAt, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Devices (الطالب، الجهاز + الموديل، IP، لوكيشن GPS/تقريبي، آخر دخول)   */
/* ------------------------------------------------------------------ */

type GeoSource = "gps" | "header" | "ip" | "none";

interface DeviceItem {
  _id: string;
  status: "active" | "revoked";
  boundAt: string;
  revokedAt?: string;
  userAgent?: string;

  // الجهاز
  deviceModel?: string;
  deviceModelApprox?: boolean;
  screen?: string;

  // مكان الربط
  ip?: string;
  country?: string;
  city?: string;
  region?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  geoSource?: GeoSource;

  // آخر دخول
  lastLoginAt?: string;
  lastIp?: string;
  lastCountry?: string;
  lastCity?: string;
  lastRegion?: string;
  lastLat?: number;
  lastLng?: number;
  lastAccuracy?: number;
  lastGeoSource?: GeoSource;
  loginCount?: number;

  user?: { _id: string; name: string; username: string };
  revokedBy?: { name: string } | null;
  student?: { studentCode: string; fullName: string; guardianName?: string; guardianPhone?: string; schoolClass?: { name: string; grade: string } } | null;
}

const DEV_LIMIT = 20;

/** سطر اللوكيشن: المدينة + رابط الخريطة (لو فيه إحداثيات) + بادج الدقة */
function LocationLine({
  city, country, lat, lng, accuracy, source, ar,
}: {
  city?: string;
  country?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  source?: GeoSource;
  ar: boolean;
}) {
  const label = place(city, country);
  const hasCoords = lat != null && lng != null;

  if (!label && !hasCoords) {
    return <div style={{ color: "var(--muted)" }}>{ar ? "الموقع غير متاح" : "Location unavailable"}</div>;
  }

  const precise = source === "gps";
  return (
    <div style={{ color: "var(--muted)", display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap" }}>
      <MapPin size={12} />
      <span>{label || (ar ? "إحداثيات فقط" : "Coordinates only")}</span>
      {hasCoords && (
        <a
          href={`https://www.google.com/maps?q=${lat},${lng}`}
          target="_blank"
          rel="noreferrer"
          style={{ color: "var(--blue)", fontWeight: 700 }}
        >
          {ar ? "الخريطة" : "Map"}
          {accuracy ? ` (±${accuracy}m)` : ""}
        </a>
      )}
      <span
        className={`badge ${precise ? "badge-green" : "badge-amber"}`}
        title={
          precise
            ? ar ? "مصدرها GPS / واي فاي الجهاز" : "From the device GPS / Wi-Fi"
            : ar ? "مبنية على الـ IP (ممكن تكون موقع شركة الاتصالات)" : "Derived from the IP (may be the carrier's location)"
        }
      >
        {precise ? (ar ? "دقيق (GPS)" : "Precise (GPS)") : ar ? "تقريبي (IP)" : "Approx (IP)"}
      </span>
    </div>
  );
}

export function AdminDevicesSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [summary, setSummary] = useState({ active: 0, revoked: 0, total: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [qDebounced, setQDebounced] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => { setQDebounced(q.trim()); setPage(1); }, 350);
    return () => clearTimeout(id);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(DEV_LIMIT) });
      if (status) qs.set("status", status);
      if (qDebounced) qs.set("q", qDebounced);
      const res = await apiFetch<{ items: DeviceItem[]; total: number; summary: typeof summary }>(`/api/admin/devices?${qs.toString()}`);
      setDevices(res.items || []);
      setTotal(res.total || 0);
      setSummary(res.summary || { active: 0, revoked: 0, total: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [page, status, qDebounced, t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  async function unbind(d: DeviceItem) {
    if (!d.user?._id) return;
    const ok = await confirm({
      message: t.admin.devices.unbindConfirm,
      subject: d.student ? `${d.student.fullName} (${d.student.studentCode})` : d.user.name,
      tone: "neutral",
      confirmLabel: t.admin.devices.unbindDevice,
    });
    if (!ok) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/admin/devices/${d.user._id}/reset`, { method: "POST" });
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  const DevIcon = ({ type }: { type: "mobile" | "tablet" | "desktop" }) =>
    type === "mobile" ? <Smartphone size={16} /> : type === "tablet" ? <Tablet size={16} /> : <Monitor size={16} />;

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card"><div><div className="kpi-label">{ar ? "أجهزة مرتبطة حالياً" : "Active bindings"}</div><div className="kpi-value">{summary.active}</div></div></div>
        <div className="kpi-card"><div><div className="kpi-label">{ar ? "أجهزة تم فكها" : "Revoked bindings"}</div><div className="kpi-value">{summary.revoked}</div></div></div>
        <div className="kpi-card"><div><div className="kpi-label">{ar ? "الإجمالي" : "Total"}</div><div className="kpi-value">{summary.total}</div></div></div>
      </div>

      <div className="panel-card">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{t.admin.devices.title}</h2>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>{t.admin.devices.subtitle}</p>
          </div>
          <div className="filters-row">
            <SearchField placeholder={ar ? "ابحث بالاسم أو رقم الطالب..." : "Search name or student ID..."} value={q} onChange={(e) => setQ(e.target.value)} />
            <Select className="form-select" style={{ width: "auto" }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">{t.common.status}: {t.common.all}</option>
              <option value="active">{ar ? "مرتبط" : "Active"}</option>
              <option value="revoked">{ar ? "مفكوك" : "Revoked"}</option>
            </Select>
            <button type="button" className="btn-outline" onClick={load}><RefreshCw size={15} /> {t.common.refresh}</button>
          </div>
        </div>

        {error && <div className="alert-box alert-box--error">{error}</div>}
        {success && <div className="alert-box alert-box--success">{success}</div>}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "الطالب" : "Student"}</th>
                <th>{t.common.status}</th>
                <th>{ar ? "الجهاز" : "Device"}</th>
                <th>{ar ? "الربط (IP / الموقع)" : "Binding (IP / location)"}</th>
                <th>{ar ? "آخر دخول" : "Last sign-in"}</th>
                <th>{t.admin.devices.boundAt}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading && devices.length === 0 ? (
                <tr><td colSpan={7}><NotebookLoader variant="inline" label={t.common.loading} /></td></tr>
              ) : devices.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: "center", color: "var(--muted)" }}>{t.common.noData}</td></tr>
              ) : null}
              {devices.map((d) => {
                const info = parseUserAgent(d.userAgent);
                // الموديل المخزّن (Client Hints على أندرويد / تخمين من الشاشة على آيفون) أدق من الـ User-Agent
                const model = d.deviceModel ?? info.model;
                const approx = d.deviceModel ? d.deviceModelApprox : info.modelApprox;
                const fallbackName =
                  info.type === "desktop" ? (ar ? "كمبيوتر" : "Desktop")
                  : info.type === "tablet" ? (ar ? "تابلت" : "Tablet")
                  : ar ? "موبايل" : "Mobile";
                return (
                  <tr key={d._id}>
                    <td>
                      <strong>{d.student?.fullName || d.user?.name || "—"}</strong>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)" }} dir="ltr">
                        @{d.user?.username}{d.student ? ` · ${d.student.studentCode}` : ""}
                      </div>
                      {d.student?.schoolClass && (
                        <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{d.student.schoolClass.grade} · {d.student.schoolClass.name}</div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${d.status === "active" ? "badge-green" : "badge-slate"}`}>
                        {d.status === "active" ? <Check size={12} /> : null} {d.status === "active" ? (ar ? "مرتبط" : "Active") : ar ? "مفكوك" : "Revoked"}
                      </span>
                    </td>
                    <td title={d.userAgent}>
                      <div style={{ display: "flex", gap: "0.45rem", alignItems: "flex-start" }}>
                        <DevIcon type={info.type} />
                        <div style={{ fontSize: "0.82rem" }}>
                          <strong
                            title={approx ? (ar ? "تخمين من أبعاد الشاشة (أبل مش بتبعت الموديل بالظبط)" : "Estimated from screen size (Apple doesn't expose the exact model)") : undefined}
                          >
                            {model ? `${model}${approx ? " ~" : ""}` : fallbackName}
                          </strong>
                          <div style={{ color: "var(--muted)" }}>{info.browser}</div>
                          <div style={{ color: "var(--muted)" }}>{info.os}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: "0.82rem" }}>
                      <div dir="ltr" style={{ textAlign: ar ? "right" : "left" }}>{d.ip || "—"}</div>
                      <LocationLine
                        city={d.city}
                        country={d.country}
                        lat={d.lat}
                        lng={d.lng}
                        accuracy={d.accuracy}
                        source={d.geoSource}
                        ar={ar}
                      />
                    </td>
                    <td style={{ fontSize: "0.82rem" }}>
                      {d.lastLoginAt ? (
                        <>
                          <div>{formatDateTime(d.lastLoginAt, lang)}</div>
                          <div dir="ltr" style={{ color: "var(--muted)", textAlign: ar ? "right" : "left" }}>{d.lastIp || "—"}</div>
                          <LocationLine
                            city={d.lastCity}
                            country={d.lastCountry}
                            lat={d.lastLat}
                            lng={d.lastLng}
                            accuracy={d.lastAccuracy}
                            source={d.lastGeoSource}
                            ar={ar}
                          />
                          {!!d.loginCount && <small style={{ color: "var(--muted)" }}>{ar ? `${d.loginCount} مرة دخول` : `${d.loginCount} sign-ins`}</small>}
                        </>
                      ) : (
                        <span style={{ color: "var(--muted)" }}>—</span>
                      )}
                    </td>
                    <td style={{ fontSize: "0.82rem" }}>
                      <div>{formatDateTime(d.boundAt, lang)}</div>
                      {d.revokedAt && (
                        <div style={{ color: "#be123c" }}>
                          {t.admin.devices.revokedAt}: {formatDateTime(d.revokedAt, lang)}
                          {d.revokedBy?.name ? ` · ${d.revokedBy.name}` : ""}
                        </div>
                      )}
                    </td>
                    <td>
                      {d.status === "active" && d.user?._id && (
                        <button type="button" className="btn-danger-soft" onClick={() => unbind(d)}>
                          <RotateCcw size={14} /> {t.admin.devices.unbindDevice}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager page={page} total={total} limit={DEV_LIMIT} onPage={setPage} />
        <p style={{ margin: "0.75rem 0 0", fontSize: "0.74rem", color: "var(--muted)" }}>
          {ar
            ? "«دقيق (GPS)» = موقع الجهاز نفسه بعد موافقة المستخدم. «تقريبي (IP)» = مبني على عنوان الإنترنت وممكن يكون موقع شركة الاتصالات، وبيظهر لو المستخدم رفض إذن الموقع. موديل الآيفون تخمين من حجم الشاشة (~). الأجهزة القديمة هتظهر بياناتها بعد أول دخول جديد."
            : "“Precise (GPS)” = the device's own location after the user's permission. “Approx (IP)” = derived from the IP (may be the carrier's location), used when permission is denied. iPhone models are estimated from screen size (~). Older bindings fill in after their next sign-in."}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Activity logs (مين عمل إيه، من أي جهاز / IP، وإيه اللي اتغيّر)         */
/* ------------------------------------------------------------------ */

const LOG_LIMIT = 25;
const SECURITY_ACTIONS = "login_failed,device_rejected,device_bound,device_reset";
const NON_CHANGE_ACTIONS = "login,login_failed,device_bound,device_rejected";

export function AdminLogsSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actions, setActions] = useState<string[]>([]);
  const [entities, setEntities] = useState<string[]>([]);
  const [tab, setTab] = useState<"all" | "logins" | "security" | "changes">("all");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [actorQ, setActorQ] = useState("");
  const [actorDebounced, setActorDebounced] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => { setActorDebounced(actorQ.trim()); setPage(1); }, 350);
    return () => clearTimeout(id);
  }, [actorQ]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(LOG_LIMIT) });
      if (tab === "logins") qs.set("action", "login");
      else if (tab === "security") qs.set("action", SECURITY_ACTIONS);
      else if (tab === "changes") qs.set("exclude", NON_CHANGE_ACTIONS);
      if (actionFilter) qs.set("action", actionFilter);
      if (entityFilter) qs.set("entity", entityFilter);
      if (actorDebounced) qs.set("actorQ", actorDebounced);
      if (from) qs.set("from", new Date(`${from}T00:00:00`).toISOString());
      if (to) qs.set("to", new Date(`${to}T23:59:59.999`).toISOString());
      const res = await apiFetch<{ items: LogItem[]; total: number; actions: string[]; entities: string[] }>(`/api/admin/logs?${qs.toString()}`);
      setLogs(res.items || []);
      setTotal(res.total || 0);
      setActions(res.actions || []);
      setEntities(res.entities || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [page, tab, actionFilter, entityFilter, actorDebounced, from, to, t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  const tabs: { id: typeof tab; label: string }[] = [
    { id: "all", label: ar ? "الكل" : "All" },
    { id: "logins", label: ar ? "عمليات الدخول" : "Sign-ins" },
    { id: "security", label: ar ? "الأمان والأجهزة" : "Security & devices" },
    { id: "changes", label: ar ? "التعديلات" : "Changes" },
  ];

  const tones: Record<string, string> = { green: "badge-green", rose: "badge-rose", blue: "badge-blue", amber: "badge-amber", slate: "badge-slate" };

  return (
    <div className="panel-card">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{t.admin.nav.logs} ({total})</h2>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>
            {ar ? "مين دخل، مين عمل إيه، ومن أي جهاز وعنوان IP." : "Who signed in, who did what, and from which device / IP."}
          </p>
        </div>
        <button type="button" className="btn-outline" onClick={load}><RefreshCw size={15} /> {t.common.refresh}</button>
      </div>

      {error && <div className="alert-box alert-box--error">{error}</div>}

      <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginBottom: "0.85rem" }}>
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            className={tab === tb.id ? "btn-pill-blue" : "btn-outline"}
            style={{ padding: "0.4rem 0.95rem", fontSize: "0.82rem" }}
            onClick={() => { setTab(tb.id); setActionFilter(""); setPage(1); }}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div className="filters-row" style={{ marginBottom: "1rem", flexWrap: "wrap" }}>
        <SearchField style={{ width: 220 }} placeholder={ar ? "المنفّذ (الاسم / اسم المستخدم)" : "Actor (name / username)"} value={actorQ} onChange={(e) => setActorQ(e.target.value)} />
        <Select className="form-select" style={{ width: "auto" }} value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}>
          <option value="">{t.admin.logs.action}: {t.common.all}</option>
          {actions.map((a) => (
            <option key={a} value={a}>{actionLabel(a, lang)}</option>
          ))}
        </Select>
        <Select className="form-select" style={{ width: "auto" }} value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}>
          <option value="">{t.admin.logs.entity}: {t.common.all}</option>
          {entities.map((e) => (
            <option key={e} value={e}>{entityLabel(e, lang)}</option>
          ))}
        </Select>
        <DateField style={{ width: 190 }} value={from} max={to || undefined} placeholder={t.parent.filterFrom} aria-label={t.parent.filterFrom} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <DateField style={{ width: 190 }} value={to} min={from || undefined} placeholder={t.parent.filterTo} aria-label={t.parent.filterTo} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t.admin.logs.timestamp}</th>
              <th>{t.admin.logs.actor}</th>
              <th>{t.admin.logs.action}</th>
              <th>{ar ? "على" : "Target"}</th>
              <th>{t.admin.logs.details}</th>
              <th>{ar ? "الجهاز / IP" : "Device / IP"}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && logs.length === 0 ? (
              <tr><td colSpan={7}><NotebookLoader variant="inline" label={t.common.loading} /></td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: "center", color: "var(--muted)" }}>{t.common.noData}</td></tr>
            ) : null}
            {logs.map((l) => {
              const changes = logChanges(l, lang);
              const target = logTarget(l);
              const info = l.userAgent ? parseUserAgent(l.userAgent) : null;
              const open = expanded === l._id;
              return (
                <Fragment key={l._id}>
                  <tr>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.82rem" }}>{formatDateTime(l.createdAt, lang)}</td>
                    <td>
                      {l.actor ? (
                        <>
                          <strong>{l.actor.name}</strong>
                          <div style={{ fontSize: "0.74rem", color: "var(--muted)" }} dir="ltr">@{l.actor.username}</div>
                          <span className="badge badge-blue">{t.common.roleLabels[l.actor.role] ?? l.actor.role}</span>
                        </>
                      ) : (
                        <span style={{ color: "var(--muted)" }}>{ar ? "النظام" : "System"}</span>
                      )}
                    </td>
                    <td><span className={`badge ${tones[actionTone(l.action)]}`}>{actionLabel(l.action, lang)}</span></td>
                    <td style={{ fontSize: "0.84rem" }}>
                      <div style={{ color: "var(--muted)" }}>{entityLabel(l.entity, lang)}</div>
                      {target && <strong>{target}</strong>}
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      {changes.length === 0 ? (
                        "—"
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
                          {changes.slice(0, 4).map((c) => (
                            <span key={c.key} style={{ fontSize: "0.74rem", background: "var(--paper-soft)", borderRadius: 8, padding: "0.15rem 0.5rem" }}>
                              <b>{c.label}:</b> {c.from !== undefined ? `${c.from} ← ` : ""}{c.to ?? ""}
                            </span>
                          ))}
                          {changes.length > 4 && <small style={{ color: "var(--muted)" }}>+{changes.length - 4}</small>}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: "0.78rem" }} title={l.userAgent}>
                      <div dir="ltr" style={{ textAlign: ar ? "right" : "left" }}>{l.ip || "—"}</div>
                      {info && <div style={{ color: "var(--muted)" }}>{info.browser} · {info.os}</div>}
                    </td>
                    <td>
                      <button type="button" className="btn-outline btn-icon-sq" onClick={() => setExpanded(open ? null : l._id)} aria-label={ar ? "تفاصيل" : "Details"}>
                        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={7} style={{ background: "var(--paper-soft)" }}>
                        <div style={{ display: "grid", gap: "0.5rem", fontSize: "0.8rem" }}>
                          <div><b>{t.admin.logs.action}:</b> <code>{l.action}</code> · <b>{t.admin.logs.entity}:</b> <code>{l.entity}</code>{l.entityId ? <> · <b>ID:</b> <code>{l.entityId}</code></> : null}</div>
                          {l.userAgent && <div dir="ltr" style={{ color: "var(--muted)", textAlign: ar ? "right" : "left" }}>{l.userAgent}</div>}
                          {changes.length > 0 && (
                            <ul style={{ margin: 0, paddingInlineStart: "1.1rem" }}>
                              {changes.map((c) => (
                                <li key={c.key}>
                                  <b>{c.label}</b>: {c.from !== undefined && <><s style={{ color: "#be123c" }}>{c.from}</s> → </>}<span style={{ color: "#15803d" }}>{c.to ?? ""}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {(l.before !== undefined || l.after !== undefined || l.meta !== undefined) && (
                            <pre dir="ltr" style={{ margin: 0, fontSize: "0.72rem", maxHeight: 220, overflow: "auto", background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "0.6rem", textAlign: "left" }}>
                              {JSON.stringify({ before: l.before, after: l.after, meta: l.meta }, null, 2)}
                            </pre>
                          )}
                          <small style={{ color: "var(--muted)" }}>{prettify(l.action)}</small>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} limit={LOG_LIMIT} onPage={setPage} />
    </div>
  );
}