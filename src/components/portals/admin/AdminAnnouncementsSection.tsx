// admin/AdminAnnouncementsSection.tsx  (ملف جديد)
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Edit3, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { DateTimeField, TextArea, TextField } from "@/components/shared/Fields";
import { AnnouncementCard, type NoticeData } from "@/components/shared/MediaCards";

const TYPES = ["news", "announcement", "event", "holiday", "calendar", "exam_schedule", "rule", "document", "activity"] as const;
type Item = NoticeData & { _id: string; audience: "all" | "class"; schoolClass?: string };
const EMPTY = { type: "announcement", title: "", body: "", audience: "all", schoolClass: "", publishAt: "" };

// ISO -> قيمة DateTimeField (YYYY-MM-DDTHH:mm) بالتوقيت المحلي
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function AdminAnnouncementsSection() {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const [items, setItems] = useState<Item[]>([]);
  const [classes, setClasses] = useState<{ _id: string; name: string; grade: string }[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState<{ title: string; url: string }[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));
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

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const payload = {
      type: form.type, title: form.title, audience: form.audience,
      body: editingId ? form.body : form.body || undefined,
      ...(form.audience === "class" && { schoolClass: form.schoolClass || classes[0]?._id }),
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
    setForm({ type: a.type, title: a.title, body: a.body ?? "", audience: a.audience, schoolClass: a.schoolClass ?? "", publishAt: toLocal(a.publishAt) });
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
            <Select className="form-select" value={form.audience} onChange={(e) => set("audience", e.target.value)}>
              <option value="all">{t.admin.announcements.audienceAll}</option>
              <option value="class">{t.admin.announcements.audienceClass}</option>
            </Select>
          </div>
          {form.audience === "class" && (
            <div className="form-field">
              <label className="form-label">{t.admin.students.classLabel}</label>
              <Select className="form-select" value={form.schoolClass || classes[0]?._id || ""} onChange={(e) => set("schoolClass", e.target.value)}>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>)}
              </Select>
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
          {items.map((a) => (
            <AnnouncementCard key={a._id} item={a} actions={
              <div className="row-actions">
                <button type="button" className="btn-outline btn-icon-sq" aria-label={t.common.edit} onClick={() => edit(a)}><Edit3 size={14} /></button>
                <button type="button" className="btn-danger-soft btn-icon-sq" aria-label={t.common.delete} onClick={() => remove(a)}><Trash2 size={14} /></button>
              </div>
            } />
          ))}
        </section>
      </div>
    </div>
  );
}