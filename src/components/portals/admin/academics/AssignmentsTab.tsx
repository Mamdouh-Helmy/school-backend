"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { NoticeBox, classLabel, useNotice, type ClassItem, type SubjectItem, type TeacherItem } from "./shared";

/* شكل رد /api/admin/assignments (populate) */
interface Asg {
  _id: string;
  teacher?: { _id: string; name: string };
  subject?: { _id: string; name: string };
  schoolClass?: { _id: string };
}

const HUES = ["#ffe47e", "#ffd9e4", "#d6f5ea", "#dbe8ff", "#efe3c8", "#e5dcff"];
const hue = (s: string) => HUES[Array.from(s).reduce((sum, c) => sum + c.charCodeAt(0), 0) % HUES.length];
const initial = (s: string) => Array.from(s)[0] ?? "?";

const styles = `
.as-step{display:flex;align-items:center;gap:.55rem;margin:1.2rem 0 .6rem;font:800 .9rem var(--f-body);color:var(--navy)}
.as-step:first-of-type{margin-top:.3rem}
.as-step > b{display:grid;place-items:center;width:24px;height:24px;font-size:.78rem;color:var(--navy);background:var(--accent);border-radius:50%}
.as-count{padding:0 .55rem;font-size:.76rem;color:var(--navy);background:var(--accent-soft);border-radius:999px}

.as-classes{display:flex;flex-wrap:wrap;gap:.45rem}
.as-class{display:inline-flex;align-items:center;gap:.5rem;padding:.45rem .5rem .45rem .95rem;padding-inline:.95rem .5rem;font:800 .84rem var(--f-body);color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:999px;cursor:pointer;transition:background .2s,border-color .2s}
.as-class:hover{border-color:#cfc6ac}
.as-class:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.as-class.is-on{background:var(--navy);border-color:var(--navy);color:#fff}
.as-class b{min-width:24px;padding:0 .4rem;font-size:.74rem;text-align:center;color:var(--navy);background:var(--accent);border-radius:999px}

.as-add{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:.6rem;align-items:center;padding:.8rem;background:var(--paper-soft);border:1.5px dashed var(--line-strong);border-radius:16px}
.as-add .btn-pill-blue{white-space:nowrap}

.as-list{display:grid;gap:.5rem;margin:0;padding:0;list-style:none}
.as-row{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(0,260px) auto;gap:.8rem;align-items:center;padding:.6rem .8rem;background:#fff;border:1px solid var(--line);border-radius:16px}
.as-dot{display:grid;place-items:center;width:38px;height:38px;font:800 .95rem var(--f-display);color:var(--navy);border-radius:58% 42% 55% 45%/46% 54% 46% 54%}
.as-name{min-width:0;font-size:.95rem;color:var(--navy);overflow-wrap:anywhere}
.as-rm{display:grid;place-items:center;width:34px;height:34px;padding:0;color:#dc2626;background:#fee2e2;border:0;border-radius:50%;cursor:pointer}
.as-rm:hover{background:#fecaca}
.as-rm:disabled{opacity:.5;cursor:not-allowed}

@media (max-width:720px){
  .as-add{grid-template-columns:minmax(0,1fr)}
  .as-add .btn-pill-blue{justify-content:center}
  .as-row{grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"dot name rm" "sel sel sel"}
  .as-row .as-dot{grid-area:dot}
  .as-row .as-name{grid-area:name}
  .as-row .as-rm{grid-area:rm}
  .as-row .as-pick{grid-area:sel}
}
`;

export function AssignmentsTab({
  classes,
  subjects,
  teachers,
}: {
  classes: ClassItem[];
  subjects: SubjectItem[];
  teachers: TeacherItem[];
}) {
  const { t, lang } = useLanguage();
  const L = (a: string, e: string) => (lang === "ar" ? a : e);
  const confirm = useConfirm();
  const { notice, run } = useNotice();

  const [items, setItems] = useState<Asg[]>([]);
  const [classId, setClassId] = useState("");
  const [busy, setBusy] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [newTeacher, setNewTeacher] = useState("");
  const selected = classId || classes[0]?._id || "";

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: Asg[] }>("/api/admin/assignments");
    setItems(res.items || []);
  }, []);

  useEffect(() => {
    run(load);
  }, [run, load]);

  /* تكليفات كل فصل: الفصل ياخد بس المواد اللي الأدمن ضافها له */
  const byClass = useMemo(() => {
    const m = new Map<string, Asg[]>();
    for (const a of items) {
      const c = a.schoolClass?._id;
      if (c) m.set(c, [...(m.get(c) ?? []), a]);
    }
    return m;
  }, [items]);

  const rows = useMemo(
    () => [...(byClass.get(selected) ?? [])].sort((a, b) => (a.subject?.name ?? "").localeCompare(b.subject?.name ?? "", "ar")),
    [byClass, selected]
  );
  const taken = new Set(rows.map((a) => a.subject?._id));
  const available = subjects.filter((s) => !taken.has(s._id));

  const act = async (fn: () => Promise<void>, onOk?: () => void) => {
    setBusy(true);
    try {
      const done = await run(async () => {
        await fn();
        await load();
      }, t.common.successSaved);
      if (done) onOk?.();
    } finally {
      setBusy(false);
    }
  };

  function add(e: FormEvent) {
    e.preventDefault();
    if (!newSubject || !newTeacher) return;
    return act(
      async () => {
        await apiFetch("/api/admin/assignments", {
          method: "POST",
          body: JSON.stringify({ teacher: newTeacher, schoolClass: selected, subject: newSubject }),
        });
      },
      () => setNewSubject("")
    );
  }

  const changeTeacher = (a: Asg, teacher: string) =>
    act(async () => {
      await apiFetch(`/api/admin/assignments/${a._id}`, { method: "PATCH", body: JSON.stringify({ teacher }) });
    });

  async function remove(a: Asg) {
    const ok = await confirm({
      message: L("هتتشال المادة دي من الفصل، وحصصها في الجدول هتفضل من غير مدرس.", "This subject will be removed from the class."),
      subject: `${a.subject?.name ?? ""} — ${a.teacher?.name ?? ""}`,
    });
    if (!ok) return;
    await act(async () => {
      await apiFetch(`/api/admin/assignments/${a._id}`, { method: "DELETE" });
    });
  }

  const currentClass = classes.find((c) => c._id === selected);

  return (
    <div className="panel-card">
      <style>{styles}</style>
      <div className="panel-head">
        <h2 className="panel-title">{t.admin.academics.assignmentsTitle}</h2>
      </div>
      <NoticeBox notice={notice} />

      {classes.length === 0 || subjects.length === 0 || teachers.length === 0 ? (
        <div className="alert-box alert-box--info">
          {L("ضيف فصل ومادة ومدرس على الأقل الأول، وبعدها تقدر توزّع.", "Add at least one class, subject and teacher first.")}
        </div>
      ) : (
        <>
          {/* 1) الفصل */}
          <p className="as-step">
            <b>1</b> {L("اختار الفصل", "Pick a class")}
          </p>
          <div className="as-classes" role="tablist">
            {classes.map((c) => (
              <button
                key={c._id}
                type="button"
                role="tab"
                aria-selected={c._id === selected}
                className={`as-class ${c._id === selected ? "is-on" : ""}`}
                onClick={() => {
                  setClassId(c._id);
                  setNewSubject("");
                }}
              >
                {classLabel(c)}
                <b>{byClass.get(c._id)?.length ?? 0}</b>
              </button>
            ))}
          </div>

          {/* 2) إضافة مادة للفصل */}
          <p className="as-step">
            <b>2</b> {L(`ضيف المواد اللي بتتدرّس في ${currentClass ? classLabel(currentClass) : "الفصل"}`, "Add the subjects taught in this class")}
          </p>
          <form className="as-add" onSubmit={add}>
            <Select
              className="form-select"
              value={newSubject}
              disabled={busy || available.length === 0}
              onChange={(e) => setNewSubject(e.target.value)}
              aria-label={L("المادة", "Subject")}
            >
              <option value="">{available.length ? L("المادة...", "Subject...") : L("كل المواد مضافة", "All subjects added")}</option>
              {available.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </Select>
            <Select
              className="form-select"
              value={newTeacher}
              disabled={busy}
              onChange={(e) => setNewTeacher(e.target.value)}
              aria-label={L("المدرس", "Teacher")}
            >
              <option value="">{L("المدرس...", "Teacher...")}</option>
              {teachers.map((tc) => (
                <option key={tc._id} value={tc._id}>{tc.name}</option>
              ))}
            </Select>
            <button type="submit" className="btn-pill-blue" disabled={busy || !newSubject || !newTeacher}>
              <Plus size={15} /> {L("إضافة", "Add")}
            </button>
          </form>

          {/* 3) مواد الفصل */}
          <p className="as-step">
            <b>3</b> {L("مواد الفصل ومدرسينها", "Class subjects & teachers")} <span className="as-count">{rows.length}</span>
          </p>
          {rows.length === 0 ? (
            <div className="empty-state">{L("لسه مفيش مواد في الفصل ده. ضيف أول مادة من فوق.", "No subjects in this class yet.")}</div>
          ) : (
            <ul className="as-list">
              {rows.map((a) => (
                <li key={a._id} className="as-row">
                  <span className="as-dot" style={{ background: hue(a.subject?.name ?? "") }} aria-hidden="true">
                    {initial(a.subject?.name ?? "")}
                  </span>
                  <strong className="as-name">{a.subject?.name ?? "—"}</strong>
                  <div className="as-pick">
                    <Select
                      className="form-select"
                      value={a.teacher?._id ?? ""}
                      disabled={busy}
                      onChange={(e) => e.target.value && e.target.value !== a.teacher?._id && changeTeacher(a, e.target.value)}
                      aria-label={L("المدرس", "Teacher")}
                    >
                      {!a.teacher && <option value="">{L("اختار المدرس...", "Pick teacher...")}</option>}
                      {teachers.map((tc) => (
                        <option key={tc._id} value={tc._id}>{tc.name}</option>
                      ))}
                    </Select>
                  </div>
                  <button
                    type="button"
                    className="as-rm"
                    disabled={busy}
                    onClick={() => remove(a)}
                    title={L("شيل المادة من الفصل", "Remove from class")}
                    aria-label={L("شيل المادة من الفصل", "Remove from class")}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p className="ov-foot">
            {L(
              "المادة في الفصل ليها مدرس واحد بس، لكن المدرس نفسه ممكن ياخد أكتر من مادة. التغييرات بتتحفظ فورًا وبتتطبق على الجدول.",
              "A subject has one teacher per class; a teacher can take several subjects. Changes save instantly."
            )}
          </p>
        </>
      )}
    </div>
  );
}