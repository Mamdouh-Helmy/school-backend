"use client";

import { useState, type FormEvent } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { SearchField, TextField } from "@/components/shared/Fields";
import { NoticeBox, Pager, useNotice, usePaged, type SubjectItem } from "./shared";

const EMPTY = { id: "", name: "", code: "" };

export function SubjectsTab({ subjects, reload }: { subjects: SubjectItem[]; reload: () => Promise<void> }) {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const { notice, run } = useNotice();
  const [form, setForm] = useState(EMPTY);
  const list = usePaged(subjects, (s) => `${s.name} ${s.code ?? ""}`);

  async function save(e: FormEvent) {
    e.preventDefault();
    const { id, name, code } = form;
    const done = await run(
      () =>
        apiFetch(`/api/admin/subjects${id ? `/${id}` : ""}`, {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify({ name, ...((id || code) && { code }) }),
        }),
      t.common.successSaved
    );
    if (done) {
      setForm(EMPTY);
      await reload();
    }
  }

  async function remove(s: SubjectItem) {
    if (!(await confirm({ message: t.common.confirmDelete, subject: s.name }))) return;
    if (await run(() => apiFetch(`/api/admin/subjects/${s._id}`, { method: "DELETE" }), t.common.successSaved)) {
      if (form.id === s._id) setForm(EMPTY);
      await reload();
    }
  }

  return (
    <div className="panel-card">
      <div className="panel-head">
        <h2 className="panel-title">
          {form.id ? t.admin.academics.editSubject : t.admin.academics.subjectsTitle} ({subjects.length})
        </h2>
        <SearchField style={{ width: 220 }} value={list.q} placeholder={t.common.search} onChange={(e) => list.search(e.target.value)} />
      </div>
      <NoticeBox notice={notice} />

      <form onSubmit={save} className="toolbar-row">
        <TextField required placeholder={t.admin.academics.subjectName} aria-label={t.admin.academics.subjectName} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField placeholder={t.admin.academics.subjectCode} aria-label={t.admin.academics.subjectCode} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
        <button type="submit" className="btn-pill-blue"><Plus size={15} /> {form.id ? t.common.save : t.admin.academics.addSubject}</button>
        {form.id && <button type="button" className="btn-outline" onClick={() => setForm(EMPTY)}>{t.common.cancel}</button>}
      </form>

      {list.total === 0 ? (
        <div className="empty-state">{t.common.noData}</div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.admin.academics.subjectName}</th>
                <th>{t.admin.academics.subjectCode}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.code || "—"}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn-outline btn-icon-sq" aria-label={t.common.edit} onClick={() => setForm({ id: s._id, name: s.name, code: s.code ?? "" })}><Edit3 size={14} /></button>
                      <button type="button" className="btn-danger-soft btn-icon-sq" aria-label={t.common.delete} onClick={() => remove(s)}><Trash2 size={14} /></button>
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