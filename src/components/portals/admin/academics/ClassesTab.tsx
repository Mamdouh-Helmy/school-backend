"use client";

import { useState, type FormEvent } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { SearchField, TextField } from "@/components/shared/Fields";
import { NoticeBox, Pager, classLabel, useNotice, usePaged, type ClassItem } from "./shared";

const EMPTY = { id: "", name: "", grade: "", year: "2026-2027" };

export function ClassesTab({ classes, reload }: { classes: ClassItem[]; reload: () => Promise<void> }) {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const { notice, run } = useNotice();
  const [form, setForm] = useState(EMPTY);
  const list = usePaged(classes, (c) => `${c.grade} ${c.name} ${c.year}`);
  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function save(e: FormEvent) {
    e.preventDefault();
    const { id, ...data } = form;
    const done = await run(
      () =>
        apiFetch(`/api/admin/classes${id ? `/${id}` : ""}`, {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify(data),
        }),
      t.common.successSaved
    );
    if (done) {
      setForm(EMPTY);
      await reload();
    }
  }

  async function remove(c: ClassItem) {
    if (!(await confirm({ message: t.common.confirmDelete, subject: classLabel(c) }))) return;
    if (await run(() => apiFetch(`/api/admin/classes/${c._id}`, { method: "DELETE" }), t.common.successSaved)) {
      if (form.id === c._id) setForm(EMPTY);
      await reload();
    }
  }

  return (
    <div className="panel-card">
      <div className="panel-head">
        <h2 className="panel-title">
          {form.id ? t.admin.academics.editClass : t.admin.academics.classesTitle} ({classes.length})
        </h2>
        <SearchField style={{ width: 220 }} value={list.q} placeholder={t.common.search} onChange={(e) => list.search(e.target.value)} />
      </div>
      <NoticeBox notice={notice} />

      <form onSubmit={save} className="toolbar-row">
        <TextField required placeholder={t.admin.academics.className} aria-label={t.admin.academics.className} value={form.name} onChange={(e) => set("name", e.target.value)} />
        <TextField required placeholder={t.admin.academics.grade} aria-label={t.admin.academics.grade} value={form.grade} onChange={(e) => set("grade", e.target.value)} />
        <TextField required minLength={4} placeholder={t.admin.academics.year} aria-label={t.admin.academics.year} value={form.year} onChange={(e) => set("year", e.target.value)} />
        <button type="submit" className="btn-pill-blue"><Plus size={15} /> {form.id ? t.common.save : t.admin.academics.addClass}</button>
        {form.id && <button type="button" className="btn-outline" onClick={() => setForm(EMPTY)}>{t.common.cancel}</button>}
      </form>

      {list.total === 0 ? (
        <div className="empty-state">{t.common.noData}</div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.admin.academics.grade}</th>
                <th>{t.admin.students.classLabel}</th>
                <th>{t.admin.academics.year}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((c) => (
                <tr key={c._id}>
                  <td><strong>{c.grade}</strong></td>
                  <td>{c.name}</td>
                  <td>{c.year}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn-outline btn-icon-sq" aria-label={t.common.edit} onClick={() => setForm({ id: c._id, name: c.name, grade: c.grade, year: c.year })}><Edit3 size={14} /></button>
                      <button type="button" className="btn-danger-soft btn-icon-sq" aria-label={t.common.delete} onClick={() => remove(c)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={list.page} total={list.total} onPage={list.setPage} />
    </div>
  );
}