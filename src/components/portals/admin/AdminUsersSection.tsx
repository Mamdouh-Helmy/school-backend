"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import { Copy, Edit3, Eye, EyeOff, KeyRound, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";

import { Select } from "@/components/shared/Select";
interface AdminUserItem {
  _id: string;
  username: string;
  name: string;
  role: "admin" | "teacher" | "controller" | "bus_supervisor" | "student";
  status: "active" | "suspended";
  permissions: string[];
}

const PERM_KEYS = ["media:upload", "materials:upload", "results:edit"] as const;

/* Same limits as the backend zod schema in /api/admin/users/[id]/reset-password */
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

type PwdState = "idle" | "loading" | "ready" | "unavailable" | "error";

export function AdminUsersSection({ currentUserId }: { currentUserId?: string }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [roleFilter, setRoleFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserItem | null>(null);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "teacher" | "controller" | "bus_supervisor">("teacher");
  const [status, setStatus] = useState<"active" | "suspended">("active");
  const [permissions, setPermissions] = useState<string[]>([]);

  // Account access modal (username + current password + new password)
  const [resetTarget, setResetTarget] = useState<AdminUserItem | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [resetErr, setResetErr] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [copiedUser, setCopiedUser] = useState(false);

  // Stored (decryptable) current password
  const [storedPwd, setStoredPwd] = useState<string | null>(null);
  const [pwdState, setPwdState] = useState<PwdState>("idle");
  const [showStored, setShowStored] = useState(false);
  const [copiedPwd, setCopiedPwd] = useState(false);

  const [credsModal, setCredsModal] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (roleFilter) qs.set("role", roleFilter);
      const res = await apiFetch<{ items: AdminUserItem[] }>(`/api/admin/users?${qs.toString()}`);
      setUsers(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }, [roleFilter, t.common.errorGeneric]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const resetForm = useCallback(() => {
    setEditing(null);
    setUsername("");
    setName("");
    setRole("teacher");
    setStatus("active");
    setPermissions([]);
  }, []);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    resetForm();
  }, [resetForm]);

  const closeReset = useCallback(() => {
    setResetTarget(null);
    setResetPwd("");
    setResetErr(null);
    setCopiedUser(false);
    setStoredPwd(null);
    setPwdState("idle");
    setShowStored(false);
    setCopiedPwd(false);
  }, []);

  function openCreate() {
    resetForm();
    setSuccess(null);
    setFormOpen(true);
  }

  function openEdit(u: AdminUserItem) {
    setSuccess(null);
    setEditing(u);
    setName(u.name);
    setStatus(u.status);
    setPermissions(u.permissions || []);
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

  useEffect(() => {
    if (!resetTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeReset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [resetTarget, closeReset]);

  // جلب كلمة المرور المخزنة أول ما المودال يفتح
  useEffect(() => {
    if (!resetTarget) return;
    let active = true;
    setPwdState("loading");
    setStoredPwd(null);
    setShowStored(false);
    apiFetch<{ password: string | null }>(`/api/admin/users/${resetTarget._id}/password`)
      .then((res) => {
        if (!active) return;
        if (res.password) {
          setStoredPwd(res.password);
          setPwdState("ready");
        } else {
          setPwdState("unavailable");
        }
      })
      .catch(() => {
        if (active) setPwdState("error");
      });
    return () => {
      active = false;
    };
  }, [resetTarget]);

  function togglePerm(p: string) {
    setPermissions((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      if (editing) {
        await apiFetch(`/api/admin/users/${editing._id}`, {
          method: "PATCH",
          body: JSON.stringify({ name, status, permissions }),
        });
        setSuccess(t.common.successSaved);
      } else {
        const res = await apiFetch<{ credentials: { username: string; password: string } }>("/api/admin/users", {
          method: "POST",
          body: JSON.stringify({ username: username.trim(), name, role, permissions }),
        });
        setCredsModal(res.credentials);
      }
      closeForm();
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  function openReset(u: AdminUserItem) {
    setError(null);
    setSuccess(null);
    setResetPwd("");
    setResetErr(null);
    setCopiedUser(false);
    setResetTarget(u);
  }

  // الباسورد اختياري: فاضي = بيتولّد عشوائي من السيرفر
  function validateNewPassword(p: string): string | null {
    if (!p) return null;
    if (p.length < PASSWORD_MIN) return t.admin.users.passwordMin;
    if (p.length > PASSWORD_MAX) return t.admin.users.passwordMax;
    return null;
  }

  async function submitReset(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget || resetting) return;

    const v = validateNewPassword(resetPwd);
    if (v) {
      setResetErr(v);
      return;
    }

    setResetErr(null);
    setResetting(true);
    try {
      const res = await apiFetch<{ credentials: { username: string; password: string } }>(
        `/api/admin/users/${resetTarget._id}/reset-password`,
        { method: "POST", body: JSON.stringify(resetPwd ? { password: resetPwd } : {}) }
      );
      closeReset();
      setCredsModal(res.credentials);
    } catch (err) {
      setResetErr(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setResetting(false);
    }
  }

  async function handleDelete(u: AdminUserItem) {
    const ok = await confirm({ message: t.admin.users.deleteConfirm, subject: `${u.name} (@${u.username})` });
    if (!ok) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/admin/users/${u._id}`, { method: "DELETE" });
      setSuccess(t.common.successSaved);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  const permLabels: Record<string, string> = {
    "media:upload": t.admin.users.permMediaUpload,
    "materials:upload": t.admin.users.permMaterialsUpload,
    "results:edit": t.admin.users.permResultsEdit,
  };

  const liveResetErr = resetPwd ? validateNewPassword(resetPwd) : null;

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.nav.users} ({users.length})</h2>
          <div className="filters-row">
            <Select className="form-select" style={{ width: "auto" }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">{t.common.all}</option>
              <option value="admin">{t.common.roleLabels.admin}</option>
              <option value="teacher">{t.common.roleLabels.teacher}</option>
              <option value="controller">{t.common.roleLabels.controller}</option>
              <option value="bus_supervisor">{t.common.roleLabels.bus_supervisor}</option>
              <option value="student">{t.common.roleLabels.student}</option>
            </Select>
            <button type="button" className="btn-pill-blue" onClick={openCreate}>
              <Plus size={16} />
              <span>{t.admin.users.addUser}</span>
            </button>
          </div>
        </div>

        {users.length === 0 ? (
          <div className="empty-state">{t.common.noData}</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table data-table--compact">
              <thead>
                <tr>
                  <th>{t.admin.users.username}</th>
                  <th>{t.admin.users.fullName}</th>
                  <th>{t.admin.users.role}</th>
                  <th>{t.common.status}</th>
                  <th>{t.common.actions}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  // الطلاب بيتمسحوا من قسم الطلاب، ومينفعش الأدمن يمسح نفسه
                  const canDelete = u.role !== "student" && u._id !== currentUserId;
                  return (
                    <tr key={u._id}>
                      <td><strong>@{u.username}</strong></td>
                      <td className="cell-wrap">{u.name}</td>
                      <td><span className="badge badge-blue">{t.common.roleLabels[u.role] ?? u.role}</span></td>
                      <td>
                        <span className={`badge ${u.status === "active" ? "badge-green" : "badge-rose"}`}>
                          {t.common[u.status]}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-outline btn-icon-sq"
                            title={t.common.edit}
                            aria-label={t.common.edit}
                            onClick={() => openEdit(u)}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-icon-sq"
                            title={ar ? "بيانات الدخول" : "Login details"}
                            aria-label={ar ? "بيانات الدخول" : "Login details"}
                            onClick={() => openReset(u)}
                          >
                            <KeyRound size={14} />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              className="btn-danger-soft btn-icon-sq"
                              title={t.common.delete}
                              aria-label={t.common.delete}
                              onClick={() => handleDelete(u)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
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

      {/* Add / Edit User */}
      {formOpen && (
        <div className="modal-backdrop">
          <div className="modal-box modal-box--form" role="dialog" aria-modal="true" aria-labelledby="user-form-title">
            <div className="modal-head">
              <h3 id="user-form-title" className="modal-title">
                {editing ? t.admin.users.editUser : t.admin.users.addUser}
              </h3>
              <button type="button" className="modal-close" onClick={closeForm} aria-label={t.common.close}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {!editing && (
                <div className="form-grid-2">
                  <div className="form-field">
                    <label className="form-label">{t.admin.users.username}</label>
                    <input type="text" required autoFocus pattern="^[a-zA-Z0-9._-]+$" className="form-input" value={username} onChange={(e) => setUsername(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">{t.admin.users.role}</label>
                    <Select className="form-select" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
                      <option value="teacher">{t.common.roleLabels.teacher}</option>
                      <option value="controller">{t.common.roleLabels.controller}</option>
                      <option value="bus_supervisor">{t.common.roleLabels.bus_supervisor}</option>
                      <option value="admin">{t.common.roleLabels.admin}</option>
                    </Select>
                  </div>
                </div>
              )}

              <div className="form-field">
                <label className="form-label">{t.admin.users.fullName}</label>
                <input type="text" required className="form-input" value={name} onChange={(e) => setName(e.target.value)} />
              </div>

              {editing && (
                <div className="form-field">
                  <label className="form-label">{t.common.status}</label>
                  <Select className="form-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                    <option value="active">{t.common.active}</option>
                    <option value="suspended">{t.common.suspended}</option>
                  </Select>
                </div>
              )}

              <div className="form-field">
                <label className="form-label">{t.admin.users.permissions}</label>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {PERM_KEYS.map((p) => (
                    <label key={p} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem" }}>
                      <input type="checkbox" checked={permissions.includes(p)} onChange={() => togglePerm(p)} />
                      <span>{permLabels[p]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeForm}>
                  {t.common.cancel}
                </button>
                <button type="submit" className="btn-pill-blue">
                  <Plus size={16} />
                  <span>{editing ? t.common.save : t.admin.users.addUser}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Login details + current password + create new password */}
      {resetTarget && (
        <div className="modal-backdrop">
          <div className="modal-box modal-box--form" role="dialog" aria-modal="true" aria-labelledby="reset-pwd-title">
            <div className="modal-head">
              <h3 id="reset-pwd-title" className="modal-title">
                {ar ? "بيانات دخول المستخدم" : "User login details"}
              </h3>
              <button type="button" className="modal-close" onClick={closeReset} aria-label={t.common.close}>
                <X size={20} />
              </button>
            </div>

            {/* الاسم + اسم المستخدم + كلمة المرور الحالية */}
            <div
              style={{
                background: "var(--paper-soft)",
                border: "1px solid var(--line)",
                borderRadius: 14,
                padding: "0.9rem 1rem",
                display: "grid",
                gap: "0.55rem",
                marginBottom: "0.85rem",
              }}
            >
              <div style={{ fontWeight: 800, color: "var(--navy)" }}>{resetTarget.name}</div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <div>
                  <strong>{t.admin.users.username}:</strong> <code dir="ltr">{resetTarget.username}</code>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: "0.25rem 0.6rem", fontSize: "0.78rem" }}
                  onClick={() => {
                    navigator.clipboard.writeText(resetTarget.username);
                    setCopiedUser(true);
                    setTimeout(() => setCopiedUser(false), 2000);
                  }}
                >
                  <Copy size={13} />
                  <span>{copiedUser ? t.common.copied : t.common.copy}</span>
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <div>
                  <strong>{t.admin.students.password}:</strong>{" "}
                  {pwdState === "loading" && <span style={{ color: "var(--muted)" }}>…</span>}
                  {pwdState === "ready" && storedPwd && (
                    <code dir="ltr">{showStored ? storedPwd : "•".repeat(Math.min(storedPwd.length, 12))}</code>
                  )}
                  {pwdState === "unavailable" && (
                    <span style={{ color: "var(--muted)", fontSize: "0.82rem" }}>
                      {ar ? "غير متاحة (حساب قديم) — اعمل كلمة مرور جديدة" : "Not available (legacy account) — set a new password"}
                    </span>
                  )}
                  {pwdState === "error" && (
                    <span style={{ color: "#dc2626", fontSize: "0.82rem" }}>
                      {ar ? "تعذّر تحميل كلمة المرور" : "Couldn't load the password"}
                    </span>
                  )}
                </div>
                {pwdState === "ready" && storedPwd && (
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "0.25rem 0.6rem", fontSize: "0.78rem" }}
                      onClick={() => setShowStored((s) => !s)}
                      aria-label={showStored ? (ar ? "إخفاء" : "Hide") : (ar ? "إظهار" : "Show")}
                    >
                      {showStored ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "0.25rem 0.6rem", fontSize: "0.78rem" }}
                      onClick={() => {
                        navigator.clipboard.writeText(storedPwd);
                        setCopiedPwd(true);
                        setTimeout(() => setCopiedPwd(false), 2000);
                      }}
                    >
                      <Copy size={13} />
                      <span>{copiedPwd ? t.common.copied : t.common.copy}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="alert-box alert-box--info">
              {ar
                ? "لو المستخدم نسي كلمة المرور تقدر تدّيله الحالية، أو تعمل له كلمة مرور جديدة من تحت."
                : "If the user forgot their password you can give them the current one, or set a new one below."}
            </div>

            <form onSubmit={submitReset} noValidate>
              {resetErr && <div className="alert-box alert-box--error" role="alert">{resetErr}</div>}

              <div className="form-field">
                <label className="form-label" htmlFor="reset-pwd">{t.admin.users.newPasswordLabel}</label>
                <input
                  id="reset-pwd"
                  type="password"
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX}
                  className="form-input"
                  placeholder={t.admin.users.newPasswordPlaceholder}
                  value={resetPwd}
                  onChange={(e) => {
                    setResetPwd(e.target.value);
                    setResetErr(null);
                  }}
                  aria-invalid={!!liveResetErr}
                />
                {liveResetErr ? (
                  <small style={{ color: "#dc2626" }} role="alert">{liveResetErr}</small>
                ) : (
                  <small style={{ color: "var(--muted)" }}>{t.admin.users.resetPasswordHint}</small>
                )}
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeReset}>
                  {t.common.close}
                </button>
                <button type="submit" className="btn-pill-blue" disabled={resetting || !!liveResetErr}>
                  <KeyRound size={16} />
                  <span>
                    {resetting
                      ? t.common.saving
                      : resetPwd
                        ? (ar ? "تعيين كلمة المرور" : "Set password")
                        : (ar ? "توليد كلمة مرور جديدة" : "Generate new password")}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {credsModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <h3 style={{ margin: 0, color: "var(--navy)" }}>{t.admin.users.credentialsTitle}</h3>
              <button type="button" onClick={() => setCredsModal(null)} style={{ border: "none", background: "transparent", cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>
            <div className="alert-box alert-box--info">{t.admin.users.credentialsWarning}</div>
            <div style={{ background: "var(--paper-soft)", border: "1px solid var(--line)", borderRadius: 14, padding: "1rem", display: "grid", gap: "0.5rem", marginBottom: "1rem" }}>
              <div><strong>{t.admin.users.username}:</strong> <code>{credsModal.username}</code></div>
              <div><strong>{t.admin.students.password}:</strong> <code>{credsModal.password}</code></div>
            </div>
            <div style={{ display: "flex", gap: "0.65rem", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  navigator.clipboard.writeText(`${credsModal.username} / ${credsModal.password}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                <Copy size={15} />
                <span>{copied ? t.common.copied : t.common.copy}</span>
              </button>
              <button type="button" className="btn-pill-blue" onClick={() => setCredsModal(null)}>{t.common.close}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}