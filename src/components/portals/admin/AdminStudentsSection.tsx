"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Copy, Edit3, Plus, Printer, QrCode, RefreshCw, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { bare, words } from "@/lib/search";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { DateField, SearchField, TextField } from "@/components/shared/Fields";
import { NotebookLoader } from "@/components/shared/NotebookLoader";
import { pulseLoading } from "@/lib/loadingBus";
import { ProfileModal } from "./ProfileModal";

export interface AdminClassOption { _id: string; name: string; grade: string; year: string }
export interface AdminBusOption { _id: string; name: string; plate?: string }

interface Student {
  _id: string;
  user: string;
  studentCode: string;
  fullName: string;
  guardianName?: string;
  guardianPhone?: string;
  status: "active" | "suspended";
  schoolClass?: { _id: string; name: string; grade: string };
  bus?: { _id: string; name: string } | null;
}

type Creds = { username: string; password: string };

const EMPTY = { fullName: "", schoolClass: "", bus: "", guardianName: "", guardianPhone: "", dateOfBirth: "", status: "active" };
const HUES = ["#ffe47e", "#ffd9e4", "#d6f5ea", "#dbe8ff", "#efe3c8", "#e5dcff"];
const hue = (s: string) => HUES[Array.from(s).reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];

const styles = `
.sx-search{min-height:54px;margin-bottom:.8rem;padding-inline:1.1rem .7rem;border:2px solid var(--navy);border-radius:999px;box-shadow:4px 4px 0 var(--navy)}
.sx-search:focus-within{border-color:var(--navy);box-shadow:4px 4px 0 var(--accent)}
.sx-search .ui-field-input{font:700 1rem var(--f-body);color:var(--navy)}
.sx-search .ui-field-btn{width:34px;height:34px}
.sx-filters{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin-bottom:1rem}
.sx-class-select{width:min(240px,100%)}
.sx-bus{width:min(210px,100%)}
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
.sx-qr{display:inline-block;max-width:100%;margin-bottom:1rem;padding:1.5rem;border:2px solid var(--navy);border-radius:20px}
.sx-qr img{max-width:100%;height:auto}
@media(max-width:720px){
  .sx-row{grid-template-columns:46px minmax(0,1fr) auto}
  .sx-info,.sx-actions{grid-column:1/-1}
  .sx-class-select,.sx-bus{width:100%;margin:0}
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

export function AdminStudentsSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const L = (a: string, e: string) => (ar ? a : e);
  const fmt = (n: number) => n.toLocaleString(ar ? "ar-EG" : "en-US");
  const confirm = useConfirm();

  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<AdminClassOption[]>([]);
  const [buses, setBuses] = useState<AdminBusOption[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterBus, setFilterBus] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [form, setForm] = useState(EMPTY);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [creds, setCreds] = useState<Creds | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrStudent, setQrStudent] = useState<Student | null>(null);
  const [qrBust, setQrBust] = useState(0);
  const [qrLoading, setQrLoading] = useState(false);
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

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: AdminClassOption[] }>("/api/admin/classes"),
      apiFetch<{ items: AdminBusOption[] }>("/api/admin/buses"),
    ])
      .then(([c, b]) => {
        setClasses(c.items || []);
        setBuses(b.items || []);
      })
      .catch(fail);
  }, [fail]);

  // تأخير بسيط أثناء الكتابة، والمسح يرجّع النتائج فورًا
  useEffect(() => {
    const value = q.trim();
    const id = setTimeout(() => setTerm(value), value ? 200 : 0);
    return () => clearTimeout(id);
  }, [q]);

  // أي طلب قديم بيتلغي أول ما يبدأ طلب جديد
  useEffect(() => {
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (term) qs.set("q", term);
    if (filterClass) qs.set("schoolClass", filterClass);
    if (filterBus) qs.set("bus", filterBus);
    setLoading(true);
    apiFetch<{ items: Student[]; total: number }>(`/api/admin/students?${qs}`, { signal: ctrl.signal, cache: "no-store" })
      .then((res) => {
        setStudents(res.items || []);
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
  }, [page, limit, term, filterClass, filterBus, version, fail]);

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeForm();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formOpen, closeForm]);

  function search(value: string) {
    setQ(value);
    setPage(1);
  }

  function openForm(st: Student | null) {
    pulseLoading(
      "fetch",
      st
        ? L("جاري فتح بيانات الطالب...", "Opening student editor...")
        : L("جاري فتح نموذج إضافة طالب...", "Opening add student form..."),
      320
    );
    setSuccess(null);
    setEditing(st);
    setForm(
      st
        ? {
            fullName: st.fullName,
            schoolClass: st.schoolClass?._id || "",
            bus: st.bus?._id || "",
            guardianName: st.guardianName || "",
            guardianPhone: st.guardianPhone || "",
            dateOfBirth: "",
            status: st.status,
          }
        : { ...EMPTY, schoolClass: filterClass || classes[0]?._id || "" }
    );
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    const { fullName, schoolClass, bus, guardianName, guardianPhone, dateOfBirth, status } = form;
    try {
      if (editing) {
        await apiFetch(`/api/admin/students/${editing._id}`, {
          method: "PATCH",
          loadingLabel: L("جاري حفظ بيانات الطالب...", "Saving student details..."),
          body: JSON.stringify({ fullName, schoolClass, bus: bus || null, guardianName, guardianPhone, status }),
        });
        setSuccess(t.common.successSaved);
      } else {
        const res = await apiFetch<{ credentials: Creds }>("/api/admin/students", {
          method: "POST",
          loadingLabel: L("جاري إضافة الطالب وتجهيز حسابه...", "Adding student & creating account..."),
          body: JSON.stringify({
            fullName,
            schoolClass,
            ...(bus && { bus }),
            ...(guardianName && { guardianName }),
            ...(guardianPhone && { guardianPhone }),
            ...(dateOfBirth && { dateOfBirth }),
          }),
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

  async function handleDelete(st: Student) {
    if (!(await confirm({ message: t.common.confirmDelete, subject: `${st.fullName} (${st.studentCode})` }))) return;
    try {
      await apiFetch(`/api/admin/students/${st._id}`, {
        method: "DELETE",
        loadingLabel: L("جاري حذف الطالب...", "Deleting student..."),
      });
      setSuccess(t.common.successSaved);
      reload();
    } catch (err) {
      fail(err);
    }
  }

  async function regenerateQr(id: string) {
    try {
      setQrLoading(true);
      await apiFetch(`/api/admin/students/${id}/qr`, {
        method: "POST",
        loadingLabel: L("جاري تحديث رمز الـ QR...", "Regenerating QR code..."),
      });
      setQrBust((n) => n + 1);
      setSuccess(t.common.successSaved);
    } catch (err) {
      setQrLoading(false);
      fail(err);
    }
  }

  const pages = Math.max(1, Math.ceil(total / limit));
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const Prev = ar ? ChevronRight : ChevronLeft;
  const Next = ar ? ChevronLeft : ChevronRight;
  const todayISO = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <style>{styles}</style>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{t.admin.nav.students} ({fmt(total)})</h2>
          <button type="button" className="btn-pill-blue" onClick={() => openForm(null)}>
            <Plus size={16} />
            <span>{t.admin.students.addStudent}</span>
          </button>
        </div>

        <SearchField
          className="sx-search"
          autoComplete="off"
          value={q}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && search("")}
          placeholder={L("اسم الطالب، الكود، ولي الأمر أو رقم التليفون...", "Name, ID, guardian or phone...")}
          aria-label={L("بحث عن طالب", "Search students")}
        />

        <div className="sx-filters">
          <div className="sx-class-select">
            <Select
              className="form-select"
              aria-label={t.admin.students.classLabel}
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{L("كل الفصول", "All classes")}</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.grade ? `${c.grade} · ${c.name}` : c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sx-bus">
            <Select
              className="form-select"
              aria-label={t.admin.students.busLabel}
              value={filterBus}
              onChange={(e) => {
                setFilterBus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{L("كل الباصات", "All buses")}</option>
              {buses.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </Select>
          </div>
        </div>

        {students.length === 0 ? (
          loading ? (
            <NotebookLoader variant="card" label={L("جاري تحميل قائمة الطلاب...", "Loading students...")} />
          ) : (
            <div className="empty-state">
              {term
                ? L(`مفيش طالب مطابق لـ «${term}». جرّب جزء من الاسم أو اختار «الكل».`, `No match for “${term}”. Try part of the name or choose All.`)
                : t.common.noData}
            </div>
          )
        ) : (
          <>
            {loading && (
              <NotebookLoader variant="inline" label={L("جاري تحديث قائمة الطلاب...", "Updating students list...")} />
            )}
            <ul className={`sx-list ${loading ? "is-loading" : ""}`} aria-busy={loading}>
              {students.map((st) => (
                <li key={st._id} className="sx-row" style={{ "--c": hue(st.schoolClass?.name ?? "") } as React.CSSProperties}>
                  <span className="sx-av" aria-hidden="true">{Array.from(st.fullName)[0]}</span>
                  <div>
                    <button type="button" className="sx-name" onClick={() => setProfileId(st.user)}>
                      <Highlight text={st.fullName} term={term} />
                    </button>
                    <div className="sx-sub">
                      <span className="code-chip">{st.studentCode}</span>
                      {st.guardianPhone && <a href={`tel:${st.guardianPhone}`} dir="ltr">{st.guardianPhone}</a>}
                    </div>
                  </div>
                  <div className="sx-info">
                    <strong>{st.schoolClass ? `${st.schoolClass.grade} · ${st.schoolClass.name}` : "—"}</strong>
                    <div className="sx-sub">{st.bus?.name || t.admin.students.noBus}</div>
                  </div>
                  <span className={`badge ${st.status === "active" ? "badge-green" : "badge-rose"}`}>{t.common[st.status]}</span>
                  <div className="sx-actions">
                    <button type="button" className="btn-outline" title={t.admin.students.viewQr} aria-label={t.admin.students.viewQr} onClick={() => { setQrLoading(true); setQrStudent(st); setQrBust((n) => n + 1); }}>
                      <QrCode size={16} />
                    </button>
                    <button type="button" className="btn-outline" title={t.common.edit} aria-label={t.common.edit} onClick={() => openForm(st)}>
                      <Edit3 size={15} />
                    </button>
                    <button type="button" className="btn-danger-soft" title={t.common.delete} aria-label={t.common.delete} onClick={() => handleDelete(st)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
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
              <h3 className="modal-title">{editing ? t.admin.students.editStudent : t.admin.students.addStudent}</h3>
              <button type="button" className="modal-close" onClick={closeForm} aria-label={t.common.close}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label className="form-label" htmlFor="stu-name">{t.admin.students.fullName}</label>
                <TextField id="stu-name" required minLength={3} autoFocus value={form.fullName} onChange={(e) => set("fullName", e.target.value)} />
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">{t.admin.students.classLabel}</label>
                  <Select className="form-select" required value={form.schoolClass} onChange={(e) => set("schoolClass", e.target.value)}>
                    {classes.map((c) => <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>)}
                  </Select>
                </div>
                <div className="form-field">
                  <label className="form-label">{t.admin.students.busLabel}</label>
                  <Select className="form-select" value={form.bus} onChange={(e) => set("bus", e.target.value)}>
                    <option value="">{t.admin.students.noBus}</option>
                    {buses.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </Select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="stu-guardian">{t.admin.students.guardianName}</label>
                  <TextField id="stu-guardian" value={form.guardianName} onChange={(e) => set("guardianName", e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="stu-phone">{t.admin.students.guardianPhone}</label>
                  <TextField id="stu-phone" type="tel" inputMode="tel" dir="ltr" value={form.guardianPhone} onChange={(e) => set("guardianPhone", e.target.value)} />
                </div>
              </div>
              {editing ? (
                <div className="form-field">
                  <label className="form-label">{t.common.status}</label>
                  <Select className="form-select" value={form.status} onChange={(e) => set("status", e.target.value)}>
                    <option value="active">{t.common.active}</option>
                    <option value="suspended">{t.common.suspended}</option>
                  </Select>
                </div>
              ) : (
                <div className="form-field">
                  <label className="form-label" htmlFor="stu-dob">{t.admin.students.dob}</label>
                  <DateField id="stu-dob" max={todayISO} value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} />
                </div>
              )}
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeForm}>{t.common.cancel}</button>
                <button type="submit" className="btn-pill-blue" disabled={saving}>
                  {saving ? <NotebookLoader variant="compact" label={t.common.saving} /> : editing ? t.common.save : t.admin.students.addStudent}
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
              <h3 className="modal-title">{t.admin.students.credentialsTitle}</h3>
              <button type="button" className="modal-close" onClick={() => setCreds(null)} aria-label={t.common.close}><X size={20} /></button>
            </div>
            <div className="alert-box alert-box--info">{t.admin.students.credentialsWarning}</div>
            <p><strong>{t.admin.students.username}:</strong> <code>{creds.username}</code></p>
            <p><strong>{t.admin.students.password}:</strong> <code>{creds.password}</code></p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  navigator.clipboard.writeText(`${creds.username} / ${creds.password}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                <Copy size={15} /> <span>{copied ? t.common.copied : t.common.copy}</span>
              </button>
              <button type="button" className="btn-pill-blue" onClick={() => setCreds(null)}>{t.common.close}</button>
            </div>
          </div>
        </div>
      )}

      {qrStudent && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ textAlign: "center" }}>
            <div className="modal-head no-print">
              <h3 className="modal-title">{t.admin.students.qrTitle}</h3>
              <button type="button" className="modal-close" onClick={() => setQrStudent(null)} aria-label={t.common.close}><X size={20} /></button>
            </div>
            <div className="sx-qr">
              <div style={{ fontWeight: 800, fontSize: "1.1rem", color: "var(--navy)" }}>{qrStudent.fullName}</div>
              <div style={{ fontSize: ".86rem", color: "var(--blue)", fontWeight: 700, marginBottom: ".75rem" }}>
                {qrStudent.studentCode} · {qrStudent.schoolClass?.name}
              </div>
              {qrLoading && (
                <div style={{ marginBottom: ".65rem" }}>
                  <NotebookLoader variant="compact" label={L("جاري تجهيز رمز QR...", "Preparing QR code...")} />
                </div>
              )}
              <img
                src={`/api/admin/students/${qrStudent._id}/qr?v=${qrBust}`}
                alt={qrStudent.studentCode}
                width={220}
                height={220}
                onLoad={() => setQrLoading(false)}
                onError={() => setQrLoading(false)}
              />
            </div>
            <p className="no-print">{t.admin.students.qrHint}</p>
            <div className="modal-actions no-print">
              <button type="button" className="btn-pill-blue" onClick={() => window.print()}>
                <Printer size={16} /> <span>{t.common.print}</span>
              </button>
              <button type="button" className="btn-outline" onClick={() => regenerateQr(qrStudent._id)}>
                <RefreshCw size={15} /> <span>{t.admin.students.regenerateQr}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {profileId && <ProfileModal userId={profileId} onClose={() => setProfileId(null)} />}
    </div>
  );
}