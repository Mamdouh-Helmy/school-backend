"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";

import { Select } from "@/components/shared/Select";
interface ClassItem {
  _id: string;
  name: string;
  grade: string;
  year: string;
}

interface SubjectItem {
  _id: string;
  name: string;
  code?: string;
}

interface TeacherOption {
  _id: string;
  name: string;
  username: string;
}

interface AssignmentItem {
  _id: string;
  teacher?: { _id: string; name: string };
  schoolClass?: { _id: string; name: string; grade: string };
  subject?: { _id: string; name: string };
}

interface TimetableItem {
  _id: string;
  day: number;
  period: number;
  startTime?: string;
  endTime?: string;
  subject?: { _id: string; name: string };
  teacher?: { _id: string; name: string };
}

const rowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "0.5rem",
  padding: "0.5rem 0.75rem",
  borderRadius: 12,
  background: "var(--paper-soft)",
} as const;

export function AdminAcademicsSection() {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [timetable, setTimetable] = useState<TimetableItem[]>([]);

  // Forms
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [clsName, setClsName] = useState("");
  const [clsGrade, setClsGrade] = useState("");
  const [clsYear, setClsYear] = useState("2026-2027");

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjName, setSubjName] = useState("");
  const [subjCode, setSubjCode] = useState("");

  const [asgTeacher, setAsgTeacher] = useState("");
  const [asgClass, setAsgClass] = useState("");
  const [asgSubject, setAsgSubject] = useState("");

  const [editingTtId, setEditingTtId] = useState<string | null>(null);
  const [ttClass, setTtClass] = useState("");
  const [ttSubject, setTtSubject] = useState("");
  const [ttTeacher, setTtTeacher] = useState("");
  const [ttDay, setTtDay] = useState(0);
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttStart, setTtStart] = useState("08:00");
  const [ttEnd, setTtEnd] = useState("08:45");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fail = useCallback(
    (err: unknown) => setError(err instanceof Error ? err.message : t.common.errorGeneric),
    [t.common.errorGeneric]
  );

  // الاختيارات الحالية بتتراجع على القايمة الجديدة، فلو الفصل/المادة اتمسحت بيرجع لأول عنصر متاح
  const loadAll = useCallback(async () => {
    try {
      const [cRes, sRes, tRes, aRes] = await Promise.all([
        apiFetch<{ items: ClassItem[] }>("/api/admin/classes"),
        apiFetch<{ items: SubjectItem[] }>("/api/admin/subjects"),
        apiFetch<{ items: TeacherOption[] }>("/api/admin/users?role=teacher&limit=100"),
        apiFetch<{ items: AssignmentItem[] }>("/api/admin/assignments"),
      ]);
      const cls = cRes.items || [];
      const subjs = sRes.items || [];
      const tchs = tRes.items || [];
      setClasses(cls);
      setSubjects(subjs);
      setTeachers(tchs);
      setAssignments(aRes.items || []);

      const keep = (list: { _id: string }[]) => (prev: string) =>
        list.some((x) => x._id === prev) ? prev : list[0]?._id ?? "";
      setAsgClass(keep(cls));
      setTtClass(keep(cls));
      setAsgSubject(keep(subjs));
      setTtSubject(keep(subjs));
      setAsgTeacher(keep(tchs));
      setTtTeacher((prev) => (tchs.some((x) => x._id === prev) ? prev : ""));
    } catch (err) {
      fail(err);
    }
  }, [fail]);

  const loadTimetable = useCallback(
    async (classId: string) => {
      if (!classId) return;
      try {
        const res = await apiFetch<{ items: TimetableItem[] }>(`/api/admin/timetable?schoolClass=${classId}`);
        setTimetable(res.items || []);
      } catch (err) {
        fail(err);
      }
    },
    [fail]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (ttClass) loadTimetable(ttClass);
    else setTimetable([]);
  }, [ttClass, loadTimetable]);

  function begin() {
    setError(null);
    setSuccess(null);
  }

  // ---------- Classes ----------
  function resetClassForm() {
    setEditingClassId(null);
    setClsName("");
    setClsGrade("");
    setClsYear("2026-2027");
  }

  async function saveClass(e: FormEvent) {
    e.preventDefault();
    begin();
    try {
      const payload = JSON.stringify({ name: clsName, grade: clsGrade, year: clsYear });
      if (editingClassId) {
        await apiFetch(`/api/admin/classes/${editingClassId}`, { method: "PATCH", body: payload });
      } else {
        await apiFetch("/api/admin/classes", { method: "POST", body: payload });
      }
      resetClassForm();
      setSuccess(t.common.successSaved);
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteClass(c: ClassItem) {
    if (!(await confirm({ message: t.common.confirmDelete, subject: `${c.grade} · ${c.name}` }))) return;
    begin();
    try {
      await apiFetch(`/api/admin/classes/${c._id}`, { method: "DELETE" });
      if (editingClassId === c._id) resetClassForm();
      setSuccess(t.common.successSaved);
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  // ---------- Subjects ----------
  function resetSubjectForm() {
    setEditingSubjectId(null);
    setSubjName("");
    setSubjCode("");
  }

  async function saveSubject(e: FormEvent) {
    e.preventDefault();
    begin();
    try {
      if (editingSubjectId) {
        await apiFetch(`/api/admin/subjects/${editingSubjectId}`, {
          method: "PATCH",
          body: JSON.stringify({ name: subjName, code: subjCode }),
        });
      } else {
        await apiFetch("/api/admin/subjects", {
          method: "POST",
          body: JSON.stringify({ name: subjName, ...(subjCode && { code: subjCode }) }),
        });
      }
      resetSubjectForm();
      setSuccess(t.common.successSaved);
      await loadAll();
      if (ttClass) await loadTimetable(ttClass);
    } catch (err) {
      fail(err);
    }
  }

  async function deleteSubject(s: SubjectItem) {
    if (!(await confirm({ message: t.common.confirmDelete, subject: s.name }))) return;
    begin();
    try {
      await apiFetch(`/api/admin/subjects/${s._id}`, { method: "DELETE" });
      if (editingSubjectId === s._id) resetSubjectForm();
      setSuccess(t.common.successSaved);
      await loadAll();
      if (ttClass) await loadTimetable(ttClass);
    } catch (err) {
      fail(err);
    }
  }

  // ---------- Assignments ----------
  async function createAssignment(e: FormEvent) {
    e.preventDefault();
    begin();
    try {
      await apiFetch("/api/admin/assignments", {
        method: "POST",
        body: JSON.stringify({ teacher: asgTeacher, schoolClass: asgClass, subject: asgSubject }),
      });
      setSuccess(t.common.successSaved);
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteAssignment(id: string) {
    if (!(await confirm(t.common.confirmDelete))) return;
    begin();
    try {
      await apiFetch(`/api/admin/assignments/${id}`, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  // ---------- Timetable ----------
  function resetTtForm() {
    setEditingTtId(null);
    setTtTeacher("");
    setTtDay(0);
    setTtPeriod(1);
    setTtStart("08:00");
    setTtEnd("08:45");
  }

  async function saveTimetableEntry(e: FormEvent) {
    e.preventDefault();
    begin();
    try {
      if (editingTtId) {
        await apiFetch(`/api/admin/timetable/${editingTtId}`, {
          method: "PATCH",
          body: JSON.stringify({
            subject: ttSubject,
            teacher: ttTeacher || null,
            day: Number(ttDay),
            period: Number(ttPeriod),
            startTime: ttStart,
            endTime: ttEnd,
          }),
        });
        resetTtForm();
      } else {
        await apiFetch("/api/admin/timetable", {
          method: "POST",
          body: JSON.stringify({
            schoolClass: ttClass,
            subject: ttSubject,
            ...(ttTeacher && { teacher: ttTeacher }),
            day: Number(ttDay),
            period: Number(ttPeriod),
            ...(ttStart && { startTime: ttStart }),
            ...(ttEnd && { endTime: ttEnd }),
          }),
        });
      }
      setSuccess(t.common.successSaved);
      await loadTimetable(ttClass);
    } catch (err) {
      fail(err);
    }
  }

  async function deleteTimetableEntry(id: string) {
    if (!(await confirm(t.common.confirmDelete))) return;
    begin();
    try {
      await apiFetch(`/api/admin/timetable/${id}`, { method: "DELETE" });
      if (editingTtId === id) resetTtForm();
      await loadTimetable(ttClass);
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.25rem", marginBottom: "1.25rem" }}>
        {/* Classes */}
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <h2 className="panel-title" style={{ marginBottom: "0.9rem" }}>
            {editingClassId ? t.admin.academics.editClass : t.admin.academics.classesTitle}
          </h2>
          <form onSubmit={saveClass} style={{ display: "grid", gap: "0.65rem", marginBottom: "1rem" }}>
            <input type="text" required className="form-input" placeholder={t.admin.academics.className} value={clsName} onChange={(e) => setClsName(e.target.value)} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
              <input type="text" required className="form-input" placeholder={t.admin.academics.grade} value={clsGrade} onChange={(e) => setClsGrade(e.target.value)} />
              <input type="text" required className="form-input" placeholder={t.admin.academics.year} value={clsYear} onChange={(e) => setClsYear(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="submit" className="btn-pill-blue">
                <Plus size={15} /> {editingClassId ? t.common.save : t.admin.academics.addClass}
              </button>
              {editingClassId && (
                <button type="button" className="btn-outline" onClick={resetClassForm}>{t.common.cancel}</button>
              )}
            </div>
          </form>

          <div style={{ display: "grid", gap: "0.45rem" }}>
            {classes.map((c) => (
              <div key={c._id} style={rowStyle}>
                <span style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                  {c.grade} · {c.name} <small style={{ color: "var(--muted)", fontWeight: 500 }}>({c.year})</small>
                </span>
                <div style={{ display: "flex", gap: "0.35rem" }}>
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: "0.25rem 0.5rem" }}
                    onClick={() => {
                      setEditingClassId(c._id);
                      setClsName(c.name);
                      setClsGrade(c.grade);
                      setClsYear(c.year);
                    }}
                  >
                    <Edit3 size={13} />
                  </button>
                  <button type="button" className="btn-danger-soft" style={{ padding: "0.25rem 0.5rem" }} onClick={() => deleteClass(c)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subjects */}
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <h2 className="panel-title" style={{ marginBottom: "0.9rem" }}>
            {editingSubjectId ? t.admin.academics.editSubject : t.admin.academics.subjectsTitle}
          </h2>
          <form onSubmit={saveSubject} style={{ display: "grid", gap: "0.65rem", marginBottom: "1rem" }}>
            <input type="text" required className="form-input" placeholder={t.admin.academics.subjectName} value={subjName} onChange={(e) => setSubjName(e.target.value)} />
            <input type="text" className="form-input" placeholder={t.admin.academics.subjectCode} value={subjCode} onChange={(e) => setSubjCode(e.target.value)} />
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="submit" className="btn-pill-blue">
                <Plus size={15} /> {editingSubjectId ? t.common.save : t.admin.academics.addSubject}
              </button>
              {editingSubjectId && (
                <button type="button" className="btn-outline" onClick={resetSubjectForm}>{t.common.cancel}</button>
              )}
            </div>
          </form>

          <div style={{ display: "grid", gap: "0.45rem" }}>
            {subjects.map((s) => (
              <div key={s._id} style={rowStyle}>
                <span style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                  {s.name}{s.code ? <small style={{ color: "var(--muted)", fontWeight: 500 }}> ({s.code})</small> : null}
                </span>
                <div style={{ display: "flex", gap: "0.35rem" }}>
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ padding: "0.25rem 0.5rem" }}
                    onClick={() => {
                      setEditingSubjectId(s._id);
                      setSubjName(s.name);
                      setSubjCode(s.code ?? "");
                    }}
                  >
                    <Edit3 size={13} />
                  </button>
                  <button type="button" className="btn-danger-soft" style={{ padding: "0.25rem 0.5rem" }} onClick={() => deleteSubject(s)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Teacher Assignments */}
      <div className="panel-card">
        <h2 className="panel-title" style={{ marginBottom: "0.9rem" }}>{t.admin.academics.assignmentsTitle}</h2>
        <form onSubmit={createAssignment} className="toolbar-row">
          <Select className="form-select" style={{ width: "auto", minWidth: 180 }} value={asgTeacher} onChange={(e) => setAsgTeacher(e.target.value)}>
            {teachers.map((tc) => (
              <option key={tc._id} value={tc._id}>{tc.name}</option>
            ))}
          </Select>
          <Select className="form-select" style={{ width: "auto", minWidth: 150 }} value={asgClass} onChange={(e) => setAsgClass(e.target.value)}>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>
            ))}
          </Select>
          <Select className="form-select" style={{ width: "auto", minWidth: 150 }} value={asgSubject} onChange={(e) => setAsgSubject(e.target.value)}>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </Select>
          <button type="submit" className="btn-pill-blue"><Plus size={15} /> {t.admin.academics.addAssignment}</button>
        </form>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.admin.academics.teacher}</th>
                <th>{t.admin.students.classLabel}</th>
                <th>{t.parent.subject}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a._id}>
                  <td><strong>{a.teacher?.name}</strong></td>
                  <td>{a.schoolClass ? `${a.schoolClass.grade} · ${a.schoolClass.name}` : "—"}</td>
                  <td>{a.subject?.name}</td>
                  <td>
                    <button type="button" className="btn-danger-soft" onClick={() => deleteAssignment(a._id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Class Timetable */}
      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">
            {editingTtId ? t.admin.academics.editPeriod : t.admin.academics.timetableTitle}
          </h2>
          <Select
            className="form-select"
            style={{ width: "auto" }}
            value={ttClass}
            onChange={(e) => {
              setTtClass(e.target.value);
              resetTtForm();
            }}
          >
            {classes.map((c) => (
              <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>
            ))}
          </Select>
        </div>

        <form onSubmit={saveTimetableEntry} className="toolbar-row">
          <Select className="form-select" style={{ width: "auto" }} value={ttDay} onChange={(e) => setTtDay(Number(e.target.value))}>
            {t.common.days.map((d, idx) => (
              <option key={d} value={idx}>{d}</option>
            ))}
          </Select>
          <input type="number" min={1} max={12} className="form-input" style={{ width: 90 }} value={ttPeriod} onChange={(e) => setTtPeriod(Number(e.target.value))} />
          <Select className="form-select" style={{ width: "auto" }} value={ttSubject} onChange={(e) => setTtSubject(e.target.value)}>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </Select>
          <Select className="form-select" style={{ width: "auto" }} value={ttTeacher} onChange={(e) => setTtTeacher(e.target.value)}>
            <option value="">{t.admin.academics.teacher}</option>
            {teachers.map((tc) => (
              <option key={tc._id} value={tc._id}>{tc.name}</option>
            ))}
          </Select>
          <input type="text" className="form-input" style={{ width: 95 }} placeholder="08:00" value={ttStart} onChange={(e) => setTtStart(e.target.value)} />
          <input type="text" className="form-input" style={{ width: 95 }} placeholder="08:45" value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} />
          <button type="submit" className="btn-pill-blue">
            <Plus size={15} /> {editingTtId ? t.common.save : t.admin.academics.addPeriod}
          </button>
          {editingTtId && (
            <button type="button" className="btn-outline" onClick={resetTtForm}>{t.common.cancel}</button>
          )}
        </form>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.admin.academics.day}</th>
                <th>{t.admin.academics.period}</th>
                <th>{t.parent.subject}</th>
                <th>{t.admin.academics.teacher}</th>
                <th>{t.common.time}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {timetable.map((row) => (
                <tr key={row._id}>
                  <td><strong>{t.common.days[row.day] ?? row.day}</strong></td>
                  <td>#{row.period}</td>
                  <td>{row.subject?.name}</td>
                  <td>{row.teacher?.name || "—"}</td>
                  <td>{row.startTime} - {row.endTime}</td>
                  <td>
                    <div style={{ display: "flex", gap: "0.35rem" }}>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "0.3rem 0.55rem" }}
                        onClick={() => {
                          setEditingTtId(row._id);
                          setTtDay(row.day);
                          setTtPeriod(row.period);
                          setTtSubject(row.subject?._id ?? "");
                          setTtTeacher(row.teacher?._id ?? "");
                          setTtStart(row.startTime ?? "");
                          setTtEnd(row.endTime ?? "");
                        }}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button type="button" className="btn-danger-soft" onClick={() => deleteTimetableEntry(row._id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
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