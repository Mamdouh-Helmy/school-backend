"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Copy, Edit3, Eye, EyeOff, KeyRound, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { bare, words } from "@/lib/search";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { Check, SearchField, TextField } from "@/components/shared/Fields";
import { NotebookLoader } from "@/components/shared/NotebookLoader";
import { pulseLoading } from "@/lib/loadingBus";
import { isSuperAdminUser } from "@/lib/roles";
import { ProfileModal } from "./ProfileModal";

interface User {
  _id: string;
  username: string;
  name: string;
  role: "admin" | "teacher" | "controller" | "bus_supervisor" | "student";
  superAdmin?: boolean;
  status: "active" | "suspended";
  permissions: string[];
}

type Creds = { username: string; password: string };

const ROLES = ["admin", "teacher", "controller", "bus_supervisor", "student"] as const;
const ROLE_HUES: Record<string, string> = { admin: "#ffd9e4", teacher: "#dbe8ff", controller: "#e5dcff", bus_supervisor: "#ffe47e", student: "#d6f5ea" };
const PERM_KEYS = ["media:upload", "materials:upload", "results:edit"] as const;
/* نفس حدود الباك إند */
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;
const EMPTY = { username: "", name: "", role: "teacher", status: "active", permissions: [] as string[] };

const styles = `
.sx-search{min-height:54px;margin-bottom:.8rem;padding-inline:1.1rem .7rem;border:2px solid var(--navy);border-radius:999px;box-shadow:4px 4px 0 var(--navy)}
.sx-search:focus-within{border-color:var(--navy);box-shadow:4px 4px 0 var(--accent)}
.sx-search .ui-field-input{font:700 1rem var(--f-body);color:var(--navy)}
.sx-search .ui-field-btn{width:34px;height:34px}
.sx-filters{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin-bottom:1rem}
.sx-chip{padding:.4rem .95rem;font:800 .8rem var(--f-body);color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:999px;cursor:pointer}
.sx-chip.is-on{background:var(--navy);border-color:var(--navy);color:#fff}
.sx-list{display:grid;gap:.55rem;margin:0;padding:0;list-style:none;transition:opacity .15s}
.sx-list.is-loading{opacity:.55}
.sx-row{display:grid;grid-template-columns:46px minmax(0,1.6fr) minmax(0,1fr) auto auto;gap:.9rem;align-items:center;padding:.7rem .9rem;background:#fff;border:1px solid var(--line);border-inline-start:6px solid var(--c);border-radius:16px}
.sx-row:hover{border-color:var(--navy);border-inline-start-color:var(--c)}
.sx-av{display:grid;place-items:center;width:46px;height:46px;font:800 1.1rem var(--f-display);color:var(--navy);background:var(--c);border-radius:50%}
.sx-name{padding:0;border:0;background:none;font:800 .98rem var(--f-body);color:var(--navy);text-align:start;cursor:pointer;overflow-wrap:anywhere}
.sx-name mark{background:#ffe47e;color:inherit;border-radius:4px}
.sx-sub{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-top:.2rem;font-size:.76rem;font-weight:700;color:var(--muted)}
.sx-actions{display:flex;gap:.35rem}
.sx-actions button{display:grid;place-items:center;width:36px;height:36px;padding:0;border-radius:50%;cursor:pointer}
.sx-pager{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between;margin-top:1.1rem;font-size:.82rem;font-weight:700;color:var(--muted)}
.sx-pages{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center}
.sx-pages button{display:grid;place-items:center;min-width:36px;height:36px;font:800 .82rem var(--f-body);color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:10px;cursor:pointer}
.sx-pages button.is-on{background:var(--accent);border-color:var(--navy)}
.sx-pages button:disabled{opacity:.4;cursor:not-allowed}
.sx-size{display:flex;gap:.5rem;align-items:center}
.sx-perms{display:grid;gap:.45rem}
@media(max-width:720px){
  .sx-row{grid-template-columns:46px minmax(0,1fr) auto}
  .sx-info,.sx-actions{grid-column:1/-1}
  .sx-pager{justify-content:center}
}
`;

/** يعلّم الكلمات المطابقة للبحث في الاسم */
function Highlight({ text, term }: { text: string; term: string }) {
  const tokens = words(term).map(bare);
  return (
    <>
      {text.split(/(\s+)/).map((part, i) => {
        const w = words(part)[0];
        return w && tokens.some((t) => bare(w).includes(t)) ? <mark key={i}>{part}</mark> : part;
      })}
    </>
  );
}

export function AdminUsersSection({
  currentUserId,
  currentUserIsSuperAdmin = false,
}: {
  currentUserId?: string;
  currentUserIsSuperAdmin?: boolean;
}) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const L = (a: string, e: string) => (ar ? a : e);
  const fmt = (n: number) => n.toLocaleString(ar ? "ar-EG" : "en-US");
  const confirm = useConfirm();

  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [form, setForm] = useState(EMPTY);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [resetErr, setResetErr] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  // undefined = بيتحمّل، null = غير متاحة، false = خطأ
  const [storedPwd, setStoredPwd] = useState<string | null | false | undefined>(undefined);
  const [showStored, setShowStored] = useState(false);

  const [creds, setCreds] = useState<Creds | null>(null);
  const [copied, setCopied] = useState("");
  const [profileId, setProfileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fail = useCallback(
    (err: unknown) => setError(err instanceof Error ? err.message : t.common.errorGeneric),
    [t.common.errorGeneric]
  );
  const reload = () => setVersion((v) => v + 1);
  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const closeForm = useCallback(() => setFormOpen(false), []);
  const closeReset = useCallback(() => setResetTarget(null), []);

  function copy(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 2000);
  }

  function search(value: string) {
    setQ(value);
    setPage(1);
  }

  useEffect(() => {
    const value = q.trim();
    const id = setTimeout(() => setTerm(value), value ? 200 : 0);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (term) qs.set("q", term);
    if (roleFilter) qs.set("role", roleFilter);
    setLoading(true);
    apiFetch<{ items: User[]; total: number }>(`/api/admin/users?${qs}`, { signal: ctrl.signal, cache: "no-store" })
      .then((res) => {
        setUsers(res.items || []);
        setTotal(res.total || 0);
        setError(null);
        if (!res.items?.length && page > 1) setPage(Math.max(1, Math.ceil(res.total / limit)));
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) fail(err);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [page, limit, term, roleFilter, version, fail]);

  useEffect(() => {
    if (!formOpen && !resetTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      closeForm();
      closeReset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formOpen, resetTarget, closeForm, closeReset]);

  useEffect(() => {
    if (!resetTarget) return;
    let active = true;
    apiFetch<{ password: string | null }>(`/api/admin/users/${resetTarget._id}/password`)
      .then((res) => active && setStoredPwd(res.password || null))
      .catch(() => active && setStoredPwd(false));
    return () => {
      active = false;
    };
  }, [resetTarget]);

  function openForm(u: User | null) {
    pulseLoading(
      "fetch",
      u
        ? L("جاري فتح بيانات المستخدم...", "Opening user editor...")
        : L("جاري فتح نموذج إضافة مستخدم...", "Opening add user form..."),
      320
    );
    setSuccess(null);
    setEditing(u);
    setForm(u ? { username: u.username, name: u.name, role: u.role, status: u.status, permissions: u.permissions || [] } : EMPTY);
    setFormOpen(true);
  }

  function openReset(u: User) {
    setError(null);
    setSuccess(null);
    setResetPwd("");
    setResetErr(null);
    setStoredPwd(undefined);
    setShowStored(false);
    setCopied("");
    setResetTarget(u);
  }

  function togglePerm(p: string) {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(p) ? f.permissions.filter((x) => x !== p) : [...f.permissions, p],
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    const { username, name, role, status, permissions } = form;
    try {
      if (editing) {
        await apiFetch(`/api/admin/users/${editing._id}`, {
          method: "PATCH",
          loadingLabel: L("جاري حفظ بيانات المستخدم...", "Saving user details..."),
          body: JSON.stringify({ name, status, permissions }),
        });
        setSuccess(t.common.successSaved);
      } else {
        const res = await apiFetch<{ credentials: Creds }>("/api/admin/users", {
          method: "POST",
          loadingLabel: L("جاري إنشاء حساب المستخدم...", "Creating user account..."),
          body: JSON.stringify({ username: username.trim(), name, role, permissions }),
        });
        setCreds(res.credentials);
      }
      closeForm();
      reload();
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  }

  // فاضي = السيرفر بيولّد كلمة مرور عشوائية
  const pwdError = !resetPwd
    ? null
    : resetPwd.length < PASSWORD_MIN
      ? t.admin.users.passwordMin
      : resetPwd.length > PASSWORD_MAX
        ? t.admin.users.passwordMax
        : null;

  async function submitReset(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget || resetting || pwdError) return;
    setResetErr(null);
    setResetting(true);
    try {
      const res = await apiFetch<{ credentials: Creds }>(`/api/admin/users/${resetTarget._id}/reset-password`, {
        method: "POST",
        loadingLabel: L("جاري تحديث كلمة المرور...", "Updating password..."),
        body: JSON.stringify(resetPwd ? { password: resetPwd } : {}),
      });
      closeReset();
      setCreds(res.credentials);
    } catch (err) {
      setResetErr(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setResetting(false);
    }
  }

  async function handleDelete(u: User) {
    if (!(await confirm({ message: t.admin.users.deleteConfirm, subject: `${u.name} (@${u.username})` }))) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/admin/users/${u._id}`, {
        method: "DELETE",
        loadingLabel: L("جاري حذف المستخدم...", "Deleting user..."),
      });
      setSuccess(t.common.successSaved);
      reload();
    } catch (err) {
      fail(err);
    }
  }

  const permLabels: Record<string, string> = {
    "media:upload": t.admin.users.permMediaUpload,
    "materials:upload": t.admin.users.permMaterialsUpload,
    "results:edit": t.admin.users.permResultsEdit,
  };

  const pages = Math.max(1, Math.ceil(total / limit));
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const Prev = ar ? ChevronRight : ChevronLeft;
  const Next = ar ? ChevronLeft : ChevronRight;

  return (
    <div>
      <style>{styles}</style>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.nav.users} ({fmt(total)})</h2>
          <button type="button" className="btn-pill-blue" onClick={() => openForm(null)}>
            <Plus size={16} />
            <span>{t.admin.users.addUser}</span>
          </button>
        </div>

        <SearchField
          className="sx-search"
          autoComplete="off"
          value={q}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && search("")}
          placeholder={L("ابحث بالاسم أو اسم المستخدم...", "Search by name or username...")}
          aria-label={L("بحث عن مستخدم", "Search users")}
        />

        <div className="sx-filters">
          {["", ...ROLES].map((r) => (
            <button
              key={r}
              type="button"
              className={`sx-chip ${roleFilter === r ? "is-on" : ""}`}
              aria-pressed={roleFilter === r}
              onClick={() => {
                setRoleFilter(r);
                setPage(1);
              }}
            >
              {r ? t.common.roleLabels[r as User["role"]] : t.common.all}
            </button>
          ))}
        </div>

        {users.length === 0 ? (
          loading ? (
            <NotebookLoader variant="card" label={L("جاري تحميل المستخدمين...", "Loading users...")} />
          ) : (
            <div className="empty-state">
              {term
                ? L(`مفيش مستخدم مطابق لـ «${term}». جرّب جزء من الاسم أو اختار «الكل».`, `No match for “${term}”. Try part of the name or choose All.`)
                : t.common.noData}
            </div>
          )
        ) : (
          <>
            {loading && (
              <NotebookLoader variant="inline" label={L("جاري تحديث قائمة المستخدمين...", "Updating users list...")} />
            )}
            <ul className={`sx-list ${loading ? "is-loading" : ""}`} aria-busy={loading}>
              {users.map((u) => {
                const isTargetSuper = isSuperAdminUser(u);
                const canManageTarget = !isTargetSuper || currentUserIsSuperAdmin;
                return (
                <li key={u._id} className="sx-row" style={{ "--c": ROLE_HUES[u.role] } as React.CSSProperties}>
                  <span className="sx-av" aria-hidden="true">{Array.from(u.name)[0]}</span>
                  <div>
                    <button type="button" className="sx-name" onClick={() => setProfileId(u._id)}>
                      <Highlight text={u.name} term={term} />
                    </button>
                    <div className="sx-sub">
                      <span className="code-chip">@{u.username}</span>
                      {isTargetSuper && <span className="badge badge-amber">{L("مدير مخصص", "Super Admin")}</span>}
                    </div>
                  </div>
                  <div className="sx-info"><span className="badge badge-blue">{t.common.roleLabels[u.role] ?? u.role}</span></div>
                  <span className={`badge ${u.status === "active" ? "badge-green" : "badge-rose"}`}>{t.common[u.status]}</span>
                  <div className="sx-actions">
                    {canManageTarget && (
                      <>
                        <button type="button" className="btn-outline" title={t.common.edit} aria-label={t.common.edit} onClick={() => openForm(u)}>
                          <Edit3 size={15} />
                        </button>
                        <button type="button" className="btn-outline" title={L("بيانات الدخول", "Login details")} aria-label={L("بيانات الدخول", "Login details")} onClick={() => openReset(u)}>
                          <KeyRound size={15} />
                        </button>
                      </>
                    )}
                    {/* الطلاب بيتمسحوا من قسم الطلاب، ومينفعش الأدمن يمسح نفسه أو مدير مخصص */}
                    {u.role !== "student" && u._id !== currentUserId && !isTargetSuper && (
                      <button type="button" className="btn-danger-soft" title={t.common.delete} aria-label={t.common.delete} onClick={() => handleDelete(u)}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </li>
                );
              })}
            </ul>
          </>
        )}

        {total > 0 && (
          <nav className="sx-pager" aria-label={L("الصفحات", "Pagination")}>
            <span>
              {L("عرض", "Showing")} {fmt(Math.min((page - 1) * limit + 1, total))}–{fmt(Math.min(page * limit, total))} {L("من", "of")} {fmt(total)}
            </span>
            <div className="sx-pages">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={t.common.prev}><Prev size={16} /></button>
              {numbers.map((n, i) => (
                <span key={n} className="sx-pages">
                  {i > 0 && n - numbers[i - 1] > 1 && "…"}
                  <button type="button" className={n === page ? "is-on" : ""} aria-current={n === page ? "page" : undefined} onClick={() => setPage(n)}>{fmt(n)}</button>
                </span>
              ))}
              <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label={t.common.next}><Next size={16} /></button>
            </div>
            <div className="sx-size">
              <span>{L("في الصفحة", "Per page")}</span>
              <Select className="form-select" style={{ width: 90 }} value={String(limit)} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}>
                {[10, 25, 50].map((n) => <option key={n} value={String(n)}>{fmt(n)}</option>)}
              </Select>
            </div>
          </nav>
        )}
      </div>

      {formOpen && (
        <div className="modal-backdrop">
          <div className="modal-box modal-box--form" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h3 className="modal-title">{editing ? t.admin.users.editUser : t.admin.users.addUser}</h3>
              <button type="button" className="modal-close" onClick={closeForm} aria-label={t.common.close}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {!editing && (
                <div className="form-grid-2">
                  <div className="form-field">
                    <label className="form-label" htmlFor="us-username">{t.admin.users.username}</label>
                    <TextField id="us-username" required autoFocus dir="ltr" pattern="^[a-zA-Z0-9._-]+$" value={form.username} onChange={(e) => set("username", e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">{t.admin.users.role}</label>
                    <Select className="form-select" value={form.role} onChange={(e) => set("role", e.target.value)}>
                      {(["teacher", "controller", "bus_supervisor", "admin"] as const).map((r) => (
                        <option key={r} value={r}>{t.common.roleLabels[r]}</option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}
              <div className="form-field">
                <label className="form-label" htmlFor="us-name">{t.admin.users.fullName}</label>
                <TextField id="us-name" required value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              {editing && (
                <div className="form-field">
                  <label className="form-label">{t.common.status}</label>
                  <Select className="form-select" value={form.status} onChange={(e) => set("status", e.target.value)}>
                    <option value="active">{t.common.active}</option>
                    <option value="suspended">{t.common.suspended}</option>
                  </Select>
                </div>
              )}
              <div className="form-field">
                <span className="form-label">{t.admin.users.permissions}</span>
                <div className="sx-perms">
                  {PERM_KEYS.map((p) => (
                    <Check key={p} checked={form.permissions.includes(p)} onChange={() => togglePerm(p)}>
                      {permLabels[p]}
                    </Check>
                  ))}
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeForm}>{t.common.cancel}</button>
                <button type="submit" className="btn-pill-blue" disabled={saving}>
                  {saving ? <NotebookLoader variant="compact" label={t.common.saving} /> : editing ? t.common.save : t.admin.users.addUser}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="modal-backdrop">
          <div className="modal-box modal-box--form" role="dialog" aria-modal="true">
            <div className="modal-head">
              <h3 className="modal-title">{L("بيانات دخول المستخدم", "User login details")}</h3>
              <button type="button" className="modal-close" onClick={closeReset} aria-label={t.common.close}><X size={20} /></button>
            </div>

            <p><strong>{resetTarget.name}</strong></p>
            <div className="panel-head">
              <div><strong>{t.admin.users.username}:</strong> <code dir="ltr">{resetTarget.username}</code></div>
              <button type="button" className="btn-outline" onClick={() => copy("user", resetTarget.username)}>
                <Copy size={13} /> <span>{copied === "user" ? t.common.copied : t.common.copy}</span>
              </button>
            </div>
            <div className="panel-head">
              <div>
                <strong>{t.admin.students.password}:</strong>{" "}
                {storedPwd === undefined && "…"}
                {storedPwd === null && L("غير متاحة (حساب قديم)، اعمل كلمة مرور جديدة", "Not available (legacy account), set a new password")}
                {storedPwd === false && L("تعذّر تحميل كلمة المرور", "Couldn't load the password")}
                {storedPwd && <code dir="ltr">{showStored ? storedPwd : "•".repeat(Math.min(storedPwd.length, 12))}</code>}
              </div>
              {storedPwd && (
                <div className="sx-actions">
                  <button type="button" className="btn-outline" onClick={() => setShowStored((s) => !s)} aria-label={showStored ? L("إخفاء", "Hide") : L("إظهار", "Show")}>
                    {showStored ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button type="button" className="btn-outline" onClick={() => copy("pwd", storedPwd)} aria-label={t.common.copy} title={copied === "pwd" ? t.common.copied : t.common.copy}>
                    <Copy size={14} />
                  </button>
                </div>
              )}
            </div>

            <div className="alert-box alert-box--info">
              {L("لو المستخدم نسي كلمة المرور تقدر تدّيله الحالية، أو تعمل له كلمة مرور جديدة من تحت.", "If the user forgot their password, give them the current one or set a new one below.")}
            </div>

            <form onSubmit={submitReset} noValidate>
              {resetErr && <div className="alert-box alert-box--error" role="alert">{resetErr}</div>}
              <div className="form-field">
                <label className="form-label" htmlFor="reset-pwd">{t.admin.users.newPasswordLabel}</label>
                <TextField
                  id="reset-pwd"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX}
                  placeholder={t.admin.users.newPasswordPlaceholder}
                  value={resetPwd}
                  onChange={(e) => { setResetPwd(e.target.value); setResetErr(null); }}
                  aria-invalid={!!pwdError}
                />
                <small style={{ color: pwdError ? "#dc2626" : "var(--muted)" }}>{pwdError ?? t.admin.users.resetPasswordHint}</small>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeReset}>{t.common.close}</button>
                <button type="submit" className="btn-pill-blue" disabled={resetting || !!pwdError}>
                  {resetting ? (
                    <NotebookLoader variant="compact" label={t.common.saving} />
                  ) : (
                    <>
                      <KeyRound size={16} />
                      <span>{resetPwd ? L("تعيين كلمة المرور", "Set password") : L("توليد كلمة مرور جديدة", "Generate new password")}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {creds && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-head">
              <h3 className="modal-title">{t.admin.users.credentialsTitle}</h3>
              <button type="button" className="modal-close" onClick={() => setCreds(null)} aria-label={t.common.close}><X size={20} /></button>
            </div>
            <div className="alert-box alert-box--info">{t.admin.users.credentialsWarning}</div>
            <p><strong>{t.admin.users.username}:</strong> <code>{creds.username}</code></p>
            <p><strong>{t.admin.students.password}:</strong> <code>{creds.password}</code></p>
            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => copy("creds", `${creds.username} / ${creds.password}`)}>
                <Copy size={15} /> <span>{copied === "creds" ? t.common.copied : t.common.copy}</span>
              </button>
              <button type="button" className="btn-pill-blue" onClick={() => setCreds(null)}>{t.common.close}</button>
            </div>
          </div>
        </div>
      )}

      {profileId && <ProfileModal userId={profileId} onClose={() => setProfileId(null)} />}
    </div>
  );
}