// admin/AdminAnnouncementsSection.tsx  (ملف جديد)
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Edit3, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { DateTimeField, TextArea, TextField, Check } from "@/components/shared/Fields";
import { AnnouncementCard, type NoticeData } from "@/components/shared/MediaCards";

const TYPES = ["news", "announcement", "event", "holiday", "calendar", "exam_schedule", "rule", "document", "activity"] as const;
type Item = NoticeData & { _id: string; audience: "all" | "class"; schoolClass?: string; schoolClasses?: string[] };
const EMPTY = { type: "announcement", title: "", body: "", audience: "all", schoolClasses: [] as string[], publishAt: "" };

// ISO -> قيمة DateTimeField (YYYY-MM-DDTHH:mm) بالتوقيت المحلي
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function AdminAnnouncementsSection() {
  const { t, lang } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();
  const [items, setItems] = useState<Item[]>([]);
  const [classes, setClasses] = useState<{ _id: string; name: string; grade: string }[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState<{ title: string; url: string }[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const fail = useCallback((e: unknown) => setMsg({ ok: false, text: e instanceof Error ? e.message : t.common.errorGeneric }), [t.common.errorGeneric]);

  const load = useCallback(async () => {
    try {
      const [a, c] = await Promise.all([
        apiFetch<{ items: Item[] }>("/api/announcements"),
        apiFetch<{ items: typeof classes }>("/api/admin/classes"),
      ]);
      setItems(a.items || []);
      setClasses(c.items || []);
    } catch (e) { fail(e); }
  }, [fail]);
  useEffect(() => { load(); }, [load]);

  function reset() { setForm(EMPTY); setFiles([]); setEditingId(null); }

  function toggleClass(id: string) {
    setForm((f) => ({
      ...f,
      schoolClasses: f.schoolClasses.includes(id)
        ? f.schoolClasses.filter((x) => x !== id)
        : [...f.schoolClasses, id],
    }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (form.audience === "class" && form.schoolClasses.length === 0) {
      setMsg({ ok: false, text: ar ? "اختار فصل واحد على الأقل" : "Select at least one class" });
      return;
    }
    const payload = {
      type: form.type,
      title: form.title,
      audience: form.audience,
      body: editingId ? form.body : form.body || undefined,
      ...(form.audience === "class" && { schoolClasses: form.schoolClasses }),
      ...(form.publishAt && { publishAt: new Date(form.publishAt).toISOString() }),
      attachments: files,
    };
    try {
      await apiFetch(editingId ? `/api/announcements/${editingId}` : "/api/announcements", {
        method: editingId ? "PATCH" : "POST", body: JSON.stringify(payload),
      });
      reset();
      setMsg({ ok: true, text: t.common.successSaved });
      await load();
    } catch (err) { fail(err); }
  }

  function edit(a: Item) {
    setEditingId(a._id);
    const clsList = a.schoolClasses?.length ? a.schoolClasses : a.schoolClass ? [a.schoolClass] : [];
    setForm({ type: a.type, title: a.title, body: a.body ?? "", audience: a.audience, schoolClasses: clsList, publishAt: toLocal(a.publishAt) });
    setFiles(a.attachments ?? []);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(a: Item) {
    if (!(await confirm({ message: t.common.confirmDelete, subject: a.title }))) return;
    try {
      await apiFetch(`/api/announcements/${a._id}`, { method: "DELETE" });
      if (editingId === a._id) reset();
      await load();
    } catch (err) { fail(err); }
  }

  const classMap = new Map(classes.map((c) => [c._id, `${c.grade} · ${c.name}`]));
  const allSelected = classes.length > 0 && form.schoolClasses.length === classes.length;

  return (
    <div>
      {msg && <div className={`alert-box alert-box--${msg.ok ? "success" : "error"}`}>{msg.text}</div>}
      <div className="split-layout">
        <form className="panel-card" onSubmit={submit}>
          <h2 className="panel-title mc-title">{editingId ? t.admin.announcements.editAnnouncement : t.admin.announcements.addAnnouncement}</h2>
          <div className="form-field">
            <label className="form-label">{t.admin.announcements.type}</label>
            <Select className="form-select" value={form.type} onChange={(e) => set("type", e.target.value)}>
              {TYPES.map((x) => <option key={x} value={x}>{t.common.announcementTypeLabels[x]}</option>)}
            </Select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="an-title">{t.admin.announcements.title}</label>
            <TextField id="an-title" required value={form.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="an-body">{t.admin.announcements.body}</label>
            <TextArea id="an-body" rows={5} value={form.body} onChange={(e) => set("body", e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">{t.admin.announcements.audience}</label>
            <Select
              className="form-select"
              value={form.audience}
              onChange={(e) => {
                const next = e.target.value as "all" | "class";
                setForm((f) => ({
                  ...f,
                  audience: next,
                  schoolClasses: next === "class" && f.schoolClasses.length === 0 && classes[0] ? [classes[0]._id] : f.schoolClasses,
                }));
              }}
            >
              <option value="all">{t.admin.announcements.audienceAll}</option>
              <option value="class">{t.admin.announcements.audienceClass}</option>
            </Select>
          </div>
          {form.audience === "class" && (
            <div className="form-field">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.45rem" }}>
                <label className="form-label" style={{ margin: 0 }}>
                  {t.admin.students.classLabel} ({form.schoolClasses.length})
                </label>
                {classes.length > 0 && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: "0.2rem 0.6rem", fontSize: "0.75rem" }}
                    onClick={() => set("schoolClasses", allSelected ? [] : classes.map((c) => c._id))}
                  >
                    {allSelected ? (ar ? "إلغاء الكل" : "Clear all") : (ar ? "تحديد الكل" : "Select all")}
                  </button>
                )}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                  gap: "0.45rem",
                  maxHeight: 190,
                  overflowY: "auto",
                  padding: "0.65rem",
                  border: "1.5px solid var(--line)",
                  borderRadius: 12,
                  background: "var(--paper-soft)",
                }}
              >
                {classes.map((c) => (
                  <Check key={c._id} checked={form.schoolClasses.includes(c._id)} onChange={() => toggleClass(c._id)}>
                    {c.grade} · {c.name}
                  </Check>
                ))}
              </div>
            </div>
          )}
          <div className="form-field">
            <label className="form-label">{t.admin.announcements.publishAt}</label>
            <DateTimeField aria-label={t.admin.announcements.publishAt} value={form.publishAt} onChange={(e) => set("publishAt", e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">{t.parent.attachments}</label>
            <FileUploader onUploaded={(r) => setFiles((p) => [...p, { title: r.originalName, url: r.url }])} />
            <div className="attachment-row">
              {files.map((f, i) => (
                <button type="button" key={i} className="attachment-chip mc-chip" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>
                  {f.title}<X size={12} />
                </button>
              ))}
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-pill-blue"><Plus size={15} />{editingId ? t.common.save : t.common.create}</button>
            {editingId && <button type="button" className="btn-outline" onClick={reset}>{t.common.cancel}</button>}
          </div>
        </form>

        <section className="mc-stack">
          {items.length === 0 && <div className="empty-state">{t.common.noData}</div>}
          {items.map((a) => {
            const targetIds = a.schoolClasses?.length ? a.schoolClasses : a.schoolClass ? [a.schoolClass] : [];
            const targetNames = targetIds.map((id) => classMap.get(id)).filter(Boolean).join("، ");
            return (
              <AnnouncementCard key={a._id} item={a} actions={
                <div className="row-actions" style={{ alignItems: "center" }}>
                  <span className="badge badge-blue" style={{ fontSize: "0.72rem" }}>
                    {a.audience === "all" ? t.admin.announcements.audienceAll : targetNames || t.admin.announcements.audienceClass}
                  </span>
                  <button type="button" className="btn-outline btn-icon-sq" aria-label={t.common.edit} onClick={() => edit(a)}><Edit3 size={14} /></button>
                  <button type="button" className="btn-danger-soft btn-icon-sq" aria-label={t.common.delete} onClick={() => remove(a)}><Trash2 size={14} /></button>
                </div>
              } />
            );
          })}
        </section>
      </div>
    </div>
  );
}