"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import { Copy, Edit3, Plus, Printer, QrCode, RefreshCw, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";

import { Select } from "@/components/shared/Select";
export interface AdminClassOption {
  _id: string;
  name: string;
  grade: string;
  year: string;
}

export interface AdminBusOption {
  _id: string;
  name: string;
  plate?: string;
}

interface AdminStudentItem {
  _id: string;
  studentCode: string;
  fullName: string;
  guardianName?: string;
  guardianPhone?: string;
  dateOfBirth?: string;
  status: "active" | "suspended";
  schoolClass?: { _id: string; name: string; grade: string };
  bus?: { _id: string; name: string } | null;
}

const PAGE_SIZE = 25;

export function AdminStudentsSection() {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const [students, setStudents] = useState<AdminStudentItem[]>([]);
  const [classes, setClasses] = useState<AdminClassOption[]>([]);
  const [buses, setBuses] = useState<AdminBusOption[]>([]);
  const [q, setQ] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Form (بيظهر في مودال)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStudentItem | null>(null);
  const [fullName, setFullName] = useState("");
  const [schoolClass, setSchoolClass] = useState("");
  const [bus, setBus] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [status, setStatus] = useState<"active" | "suspended">("active");

  // Modals
  const [credentialsModal, setCredentialsModal] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrStudent, setQrStudent] = useState<AdminStudentItem | null>(null);
  const [qrBust, setQrBust] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (q.trim()) qs.set("q", q.trim());
      if (filterClass) qs.set("schoolClass", filterClass);

      const [stRes, clsRes, busRes] = await Promise.all([
        apiFetch<{ items: AdminStudentItem[]; total: number }>(`/api/admin/students?${qs.toString()}`),
        apiFetch<{ items: AdminClassOption[] }>("/api/admin/classes"),
        apiFetch<{ items: AdminBusOption[] }>("/api/admin/buses"),
      ]);
      setStudents(stRes.items || []);
      setTotal(stRes.total || 0);
      const clsList = clsRes.items || [];
      setClasses(clsList);
      setBuses(busRes.items || []);
      if (clsList.length > 0 && !schoolClass) setSchoolClass(clsList[0]._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }, [page, q, filterClass, schoolClass, t.common.errorGeneric]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = useCallback(() => {
    setEditing(null);
    setFullName("");
    setBus("");
    setGuardianName("");
    setGuardianPhone("");
    setDateOfBirth("");
    setStatus("active");
  }, []);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    resetForm();
  }, [resetForm]);

  function openCreate() {
    resetForm();
    setSuccess(null);
    setFormOpen(true);
  }

  function openEdit(st: AdminStudentItem) {
    setSuccess(null);
    setEditing(st);
    setFullName(st.fullName);
    setSchoolClass(st.schoolClass?._id || "");
    setBus(st.bus?._id || "");
    setGuardianName(st.guardianName || "");
    setGuardianPhone(st.guardianPhone || "");
    setStatus(st.status);
    setFormOpen(true);
  }

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeForm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formOpen, closeForm]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      if (editing) {
        await apiFetch(`/api/admin/students/${editing._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            fullName,
            schoolClass,
            bus: bus || null,
            guardianName: guardianName || undefined,
            guardianPhone: guardianPhone || undefined,
            status,
          }),
        });
        setSuccess(t.common.successSaved);
      } else {
        const res = await apiFetch<{ student: AdminStudentItem; credentials: { username: string; password: string } }>(
          "/api/admin/students",
          {
            method: "POST",
            body: JSON.stringify({
              fullName,
              schoolClass,
              ...(bus && { bus }),
              ...(guardianName && { guardianName }),
              ...(guardianPhone && { guardianPhone }),
              ...(dateOfBirth && { dateOfBirth }),
            }),
          }
        );
        setCredentialsModal(res.credentials);
      }
      closeForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function handleDelete(st: AdminStudentItem) {
    const ok = await confirm({ message: t.common.confirmDelete, subject: `${st.fullName} (${st.studentCode})` });
    if (!ok) return;
    try {
      await apiFetch(`/api/admin/students/${st._id}`, { method: "DELETE" });
      setSuccess(t.common.successSaved);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function handleRegenerateQr(id: string) {
    try {
      await apiFetch(`/api/admin/students/${id}/qr`, { method: "POST" });
      setQrBust((n) => n + 1);
      setSuccess(t.common.successSaved);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.nav.students} ({total})</h2>
          <div className="filters-row">
            <input
              type="search"
              className="form-input"
              placeholder={t.common.search}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
            <Select
              className="form-select"
              style={{ width: "auto" }}
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t.common.all}</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <button type="button" className="btn-pill-blue" onClick={openCreate}>
              <Plus size={16} />
              <span>{t.admin.students.addStudent}</span>
            </button>
          </div>
        </div>

        {students.length === 0 ? (
          <div className="empty-state">{t.common.noData}</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table data-table--compact">
              <thead>
                <tr>
                  <th>{t.admin.students.fullName}</th>
                  <th>{t.parent.studentCode}</th>
                  <th>{t.admin.students.classLabel}</th>
                  <th>{t.admin.students.busLabel}</th>
                  <th>{t.common.status}</th>
                  <th>{t.common.actions}</th>
                </tr>
              </thead>
              <tbody>
                {students.map((st) => (
                  <tr key={st._id}>
                    <td className="cell-wrap">
                      <div className="stu-cell">
                        <span className="stu-avatar" aria-hidden="true">{Array.from(st.fullName)[0]}</span>
                        <div>
                          <div className="stu-name">{st.fullName}</div>
                          {st.guardianPhone && <small className="stu-sub">{st.guardianPhone}</small>}
                        </div>
                      </div>
                    </td>
                    <td><span className="code-chip">{st.studentCode}</span></td>
                    <td>{st.schoolClass ? `${st.schoolClass.grade} · ${st.schoolClass.name}` : "—"}</td>
                    <td>{st.bus?.name || "—"}</td>
                    <td>
                      <span className={`badge ${st.status === "active" ? "badge-green" : "badge-rose"}`}>
                        {t.common[st.status]}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-outline btn-chip"
                          onClick={() => {
                            setQrStudent(st);
                            setQrBust((n) => n + 1);
                          }}
                        >
                          <QrCode size={14} />
                          <span>{t.admin.students.viewQr}</span>
                        </button>
                        <button
                          type="button"
                          className="btn-outline btn-icon-sq"
                          title={t.common.edit}
                          aria-label={t.common.edit}
                          onClick={() => openEdit(st)}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-danger-soft btn-icon-sq"
                          title={t.common.delete}
                          aria-label={t.common.delete}
                          onClick={() => handleDelete(st)}
                        >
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

        {total > PAGE_SIZE && (
          <div className="pager">
            <span className="pager-info">
              {t.common.page} {page} {t.common.of} {totalPages}
            </span>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="button" className="btn-outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                {t.common.prev}
              </button>
              <button type="button" className="btn-outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                {t.common.next}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Student */}
      {formOpen && (
        <div className="modal-backdrop">
          <div className="modal-box modal-box--form" role="dialog" aria-modal="true" aria-labelledby="student-form-title">
            <div className="modal-head">
              <h3 id="student-form-title" className="modal-title">
                {editing ? t.admin.students.editStudent : t.admin.students.addStudent}
              </h3>
              <button type="button" className="modal-close" onClick={closeForm} aria-label={t.common.close}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label className="form-label">{t.admin.students.fullName}</label>
                <input type="text" required minLength={3} autoFocus className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">{t.admin.students.classLabel}</label>
                  <Select className="form-select" required value={schoolClass} onChange={(e) => setSchoolClass(e.target.value)}>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.grade} · {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="form-field">
                  <label className="form-label">{t.admin.students.busLabel}</label>
                  <Select className="form-select" value={bus} onChange={(e) => setBus(e.target.value)}>
                    <option value="">{t.admin.students.noBus}</option>
                    {buses.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">{t.admin.students.guardianName}</label>
                  <input type="text" className="form-input" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label">{t.admin.students.guardianPhone}</label>
                  <input type="tel" inputMode="tel" className="form-input" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
                </div>
              </div>

              {!editing ? (
                <div className="form-field">
                  <label className="form-label">{t.admin.students.dob}</label>
                  <input type="date" className="form-input" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
                </div>
              ) : (
                <div className="form-field">
                  <label className="form-label">{t.common.status}</label>
                  <Select className="form-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                    <option value="active">{t.common.active}</option>
                    <option value="suspended">{t.common.suspended}</option>
                  </Select>
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeForm}>
                  {t.common.cancel}
                </button>
                <button type="submit" className="btn-pill-blue">
                  <Plus size={16} />
                  <span>{editing ? t.common.save : t.admin.students.addStudent}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-time Credentials Modal */}
      {credentialsModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <h3 style={{ margin: 0, color: "var(--navy)" }}>{t.admin.students.credentialsTitle}</h3>
              <button type="button" onClick={() => setCredentialsModal(null)} style={{ border: "none", background: "transparent", cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>
            <div className="alert-box alert-box--info">{t.admin.students.credentialsWarning}</div>
            <div style={{ background: "var(--paper-soft)", border: "1px solid var(--line)", borderRadius: 14, padding: "1rem", display: "grid", gap: "0.5rem", marginBottom: "1rem" }}>
              <div>
                <strong>{t.admin.students.username}:</strong> <code>{credentialsModal.username}</code>
              </div>
              <div>
                <strong>{t.admin.students.password}:</strong> <code>{credentialsModal.password}</code>
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.65rem", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  navigator.clipboard.writeText(`${credentialsModal.username} / ${credentialsModal.password}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                <Copy size={15} />
                <span>{copied ? t.common.copied : t.common.copy}</span>
              </button>
              <button type="button" className="btn-pill-blue" onClick={() => setCredentialsModal(null)}>
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Smart ID Modal */}
      {qrStudent && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ textAlign: "center" }}>
            <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h3 style={{ margin: 0, color: "var(--navy)" }}>{t.admin.students.qrTitle}</h3>
              <button type="button" onClick={() => setQrStudent(null)} style={{ border: "none", background: "transparent", cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ border: "2px solid var(--navy)", borderRadius: 20, padding: "1.5rem", display: "inline-block", marginBottom: "1rem" }}>
              <div style={{ fontWeight: 800, fontSize: "1.1rem", color: "var(--navy)", marginBottom: "0.25rem" }}>
                {qrStudent.fullName}
              </div>
              <div style={{ fontSize: "0.86rem", color: "var(--blue)", fontWeight: 700, marginBottom: "0.75rem" }}>
                {qrStudent.studentCode} · {qrStudent.schoolClass?.name}
              </div>
              <img
                src={`/api/admin/students/${qrStudent._id}/qr?v=${qrBust}`}
                alt={qrStudent.studentCode}
                width={220}
                height={220}
                style={{ borderRadius: 12 }}
              />
            </div>

            <p className="no-print" style={{ fontSize: "0.82rem", color: "var(--muted)", margin: "0 0 1rem" }}>
              {t.admin.students.qrHint}
            </p>

            <div className="no-print" style={{ display: "flex", gap: "0.65rem", justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn-pill-blue" onClick={() => window.print()}>
                <Printer size={16} />
                <span>{t.common.print}</span>
              </button>
              <button type="button" className="btn-outline" onClick={() => handleRegenerateQr(qrStudent._id)}>
                <RefreshCw size={15} />
                <span>{t.admin.students.regenerateQr}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}