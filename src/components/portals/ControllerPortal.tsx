"use client";

import { useEffect, useRef, useState, useCallback, type FormEvent } from "react";
import {
  BarChart3,
  ClipboardList,
  Edit3,
  FileText,
  Megaphone,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { openReportWindow, renderReport, type Cell } from "@/lib/printReport";
import { PortalShell, type PortalNavItem } from "@/components/shared/PortalShell";
import { AnnouncementsView } from "@/components/shared/AnnouncementsView";
import { Select } from "@/components/shared/Select";
import { Check, DateField, NumberField, SearchField, TextField } from "@/components/shared/Fields";

interface ClassOption {
  _id: string;
  name: string;
  grade: string;
  year: string;
}

interface SubjectOption {
  _id: string;
  name: string;
  code?: string;
}

interface ExamItem {
  _id: string;
  title: string;
  term: string;
  date: string;
  maxScore: number;
  status: "open" | "approved";
  releaseAt?: string | null;
  subject?: { _id: string; name: string };
  schoolClass?: { _id: string; name: string };
}

interface ExamResultRow {
  student: { _id: string; fullName: string; studentCode: string };
  score: number | null;
  percentage: number | null;
  grade: string | null;
  status: "draft" | "submitted" | "approved" | null;
}

interface SummaryRow {
  student: { _id: string; fullName: string; studentCode: string };
  exams: number;
  total: number;
  max: number;
  percentage: number;
  grade: string;
}

type Tone = "good" | "info" | "warn" | "bad";

export function ControllerPortal({ school }: { school: PublicSchoolInfo }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [activeTab, setActiveTab] = useState("exams");

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [filterClass, setFilterClass] = useState("");
  const [filterTerm, setFilterTerm] = useState("");

  // Create / Edit exam
  const [editingExam, setEditingExam] = useState<ExamItem | null>(null);
  const [examTitle, setExamTitle] = useState("");
  const [examSubject, setExamSubject] = useState("");
  const [examTargetMode, setExamTargetMode] = useState<"classes" | "all">("classes");
  const [examClasses, setExamClasses] = useState<string[]>([]);
  const [examTerm, setExamTerm] = useState("Term 1");
  const [examDate, setExamDate] = useState("");
  const [examMaxScore, setExamMaxScore] = useState("100");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Selected exam results
  const [selectedExam, setSelectedExam] = useState<ExamItem | null>(null);
  const [scoreQuery, setScoreQuery] = useState("");
  const [resultRows, setResultRows] = useState<ExamResultRow[]>([]);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const selectedIdRef = useRef<string | null>(null);

  // Term summary
  const [summaryClass, setSummaryClass] = useState("");
  const [summaryTerm, setSummaryTerm] = useState("Term 1");
  const [summaryQuery, setSummaryQuery] = useState("");
  const [summaryRows, setSummaryRows] = useState<SummaryRow[]>([]);
  const [summaryExamsCount, setSummaryExamsCount] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const schoolName = ar ? school.schoolName : school.schoolNameEn;
  const popupMsg = ar ? "اسمح للنوافذ المنبثقة (Pop-ups) عشان يتحمل الـ PDF." : "Please allow pop-ups to download the PDF.";
  const className = (c?: { grade?: string; name: string } | null) => (c ? (c.grade ? `${c.grade} · ${c.name}` : c.name) : "—");

  const fail = useCallback(
    (err: unknown) => setError(err instanceof Error ? err.message : t.common.errorGeneric),
    [t.common.errorGeneric]
  );

  /* ------------------------------ data loading ------------------------------ */

  const loadMetaAndExams = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filterClass) qs.set("schoolClass", filterClass);
      if (filterTerm.trim()) qs.set("term", filterTerm.trim());

      const [clsRes, subjRes, exRes] = await Promise.all([
        apiFetch<{ items: ClassOption[] }>("/api/admin/classes"),
        apiFetch<{ items: SubjectOption[] }>("/api/admin/subjects"),
        apiFetch<{ items: ExamItem[] }>(`/api/controller/exams${qs.toString() ? `?${qs.toString()}` : ""}`),
      ]);
      const clsItems = clsRes.items || [];
      const subjItems = subjRes.items || [];
      setClasses(clsItems);
      setSubjects(subjItems);
      setExams(exRes.items || []);

      // قيم افتراضية من غير ما تبقى dependencies (عشان ما يحصلش إعادة تحميل مع كل اختيار)
      if (clsItems[0]) {
        const validIds = new Set(clsItems.map((c) => c._id));
        setExamClasses((p) => {
          const kept = p.filter((id) => validIds.has(id));
          return kept.length > 0 ? kept : [clsItems[0]._id];
        });
        setSummaryClass((p) => (clsItems.some((c) => c._id === p) ? p : clsItems[0]._id));
      }
      if (subjItems[0]) setExamSubject((p) => (subjItems.some((s) => s._id === p) ? p : subjItems[0]._id));
    } catch (err) {
      fail(err);
    }
  }, [filterClass, filterTerm, fail]);

  useEffect(() => {
    loadMetaAndExams();
  }, [loadMetaAndExams]);

  const loadExamResults = useCallback(
    async (examId: string, q = "", keepDrafts = false) => {
      try {
        const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
        const data = await apiFetch<{ exam: ExamItem; rows: ExamResultRow[] }>(
          `/api/controller/exams/${examId}/results${qs}`
        );
        selectedIdRef.current = data.exam._id;
        setSelectedExam(data.exam);
        setResultRows(data.rows || []);
        const fresh: Record<string, string> = {};
        for (const r of data.rows || []) fresh[r.student._id] = r.score !== null ? String(r.score) : "";
        // أثناء البحث نحافظ على الدرجات اللي اتكتبت ولسه ما اتحفظتش
        setDraftScores((prev) => (keepDrafts ? { ...fresh, ...prev } : fresh));
      } catch (err) {
        fail(err);
      }
    },
    [fail]
  );

  // بحث مؤجَّل في كشف الدرجات
  useEffect(() => {
    const id = selectedIdRef.current;
    if (!id) return;
    const timer = setTimeout(() => loadExamResults(id, scoreQuery, true), 300);
    return () => clearTimeout(timer);
  }, [scoreQuery, loadExamResults]);

  function openExam(id: string) {
    setError(null);
    setSuccess(null);
    setScoreQuery("");
    setDraftScores({});
    loadExamResults(id, "", false);
  }

  /* -------------------------------- actions -------------------------------- */

  function resetExamForm() {
    setEditingExam(null);
    setExamTitle("");
  }

  function toggleExamClass(id: string) {
    setExamClasses((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleExamSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const maxScore = Number(examMaxScore);
    if (!Number.isFinite(maxScore) || maxScore < 1) {
      setError(ar ? "الدرجة النهائية لازم تكون رقم أكبر من صفر" : "Max score must be a positive number");
      return;
    }
    if (!editingExam && examTargetMode === "classes" && examClasses.length === 0) {
      setError(ar ? "اختار فصل واحد على الأقل" : "Select at least one class");
      return;
    }
    try {
      if (editingExam) {
        await apiFetch(`/api/controller/exams/${editingExam._id}`, {
          method: "PATCH",
          body: JSON.stringify({ title: examTitle, date: examDate, maxScore }),
        });
        setEditingExam(null);
        setSuccess(t.common.successSaved);
      } else {
        const res = await apiFetch<{ count?: number }>("/api/controller/exams", {
          method: "POST",
          body: JSON.stringify({
            title: examTitle,
            subject: examSubject,
            ...(examTargetMode === "all" ? { allClasses: true } : { schoolClasses: examClasses }),
            term: examTerm,
            date: examDate,
            maxScore,
          }),
        });
        const cnt = res.count ?? 1;
        setSuccess(
          cnt > 1
            ? ar
              ? `تم إنشاء الامتحان لـ ${cnt} فصول بنجاح`
              : `Exam created for ${cnt} classes`
            : t.common.successSaved
        );
      }
      setExamTitle("");
      await loadMetaAndExams();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteExam(ex: ExamItem) {
    if (deletingId) return;
    const msg = ar
      ? `متأكد إنك عايز تمسح الامتحان "${ex.title}"؟\nأي درجات اتسجلت فيه هتتمسح كمان، والعملية دي مش بترجع.`
      : `Delete the exam "${ex.title}"?\nAny scores entered for it will be deleted too. This can't be undone.`;
    if (!window.confirm(msg)) return;

    setError(null);
    setSuccess(null);
    setDeletingId(ex._id);
    try {
      await apiFetch(`/api/controller/exams/${ex._id}`, { method: "DELETE" });

      // لو الامتحان المحذوف هو المفتوح في كشف الدرجات، نقفل الكشف
      if (selectedIdRef.current === ex._id) {
        selectedIdRef.current = null;
        setSelectedExam(null);
        setResultRows([]);
        setDraftScores({});
        setScoreQuery("");
      }
      // ولو كنت بتعدله، نلغي وضع التعديل
      if (editingExam?._id === ex._id) resetExamForm();

      setSuccess(ar ? "تم حذف الامتحان" : "Exam deleted");
      await loadMetaAndExams();
    } catch (err) {
      fail(err);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSaveScores() {
    if (!selectedExam) return;
    setError(null);
    setSuccess(null);

    const entries: { student: string; score: number }[] = [];
    for (const [student, raw] of Object.entries(draftScores)) {
      if (raw === undefined || raw.trim() === "") continue;
      const score = Number(raw);
      if (!Number.isFinite(score) || score < 0 || score > selectedExam.maxScore) {
        setError(
          ar
            ? `الدرجة لازم تكون بين 0 و ${selectedExam.maxScore}`
            : `Scores must be between 0 and ${selectedExam.maxScore}`
        );
        return;
      }
      entries.push({ student, score });
    }
    if (entries.length === 0) return;

    try {
      await apiFetch(`/api/controller/exams/${selectedExam._id}/results`, {
        method: "PUT",
        body: JSON.stringify({ entries }),
      });
      setSuccess(t.common.successSaved);
      await loadExamResults(selectedExam._id, scoreQuery, false);
    } catch (err) {
      fail(err);
    }
  }

  async function handleSubmitForApproval() {
    if (!selectedExam) return;
    if (!window.confirm(t.controller.submitConfirm)) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/api/controller/exams/${selectedExam._id}/submit`, { method: "POST" });
      setSuccess(t.controller.submittedMsg);
      await loadExamResults(selectedExam._id, scoreQuery, false);
      await loadMetaAndExams();
    } catch (err) {
      fail(err);
    }
  }

  async function loadSummary() {
    if (!summaryClass || !summaryTerm.trim()) return;
    setError(null);
    try {
      const qs = new URLSearchParams({ schoolClass: summaryClass, term: summaryTerm.trim() });
      if (summaryQuery.trim()) qs.set("q", summaryQuery.trim());
      const data = await apiFetch<{ examsCount: number; rows: SummaryRow[] }>(`/api/controller/summary?${qs.toString()}`);
      setSummaryExamsCount(data.examsCount || 0);
      setSummaryRows(data.rows || []);
    } catch (err) {
      fail(err);
    }
  }

  /* ---------------------------------- PDF ---------------------------------- */

  async function exportExamPdf(ex: ExamItem) {
    // لازم نفتح النافذة قبل أي await عشان المتصفح ما يعتبرهاش popup مزعج
    const win = openReportWindow(lang);
    if (!win) {
      setError(popupMsg);
      return;
    }
    setError(null);
    try {
      const res = await apiFetch<{ rows: ExamResultRow[] }>(`/api/controller/exams/${ex._id}/results`);
      const rows = res.rows || [];
      const scored = rows.filter((r) => r.score !== null);
      const pcts = scored.map((r) => r.percentage ?? 0);
      const avg = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
      const passed = pcts.filter((p) => p >= 50).length;

      const gradeCount = new Map<string, number>();
      for (const r of scored) gradeCount.set(r.grade ?? "—", (gradeCount.get(r.grade ?? "—") ?? 0) + 1);
      const statusTone = (s: string | null): Tone => (s === "approved" ? "good" : s === "submitted" ? "info" : "warn");

      renderReport(win, {
        lang,
        title: `${ar ? "كشف نتيجة" : "Result sheet"}: ${ex.title}`,
        subtitle: [ex.schoolClass?.name, ex.subject?.name, ex.term].filter(Boolean).join(" · "),
        schoolName,
        meta: [
          { label: t.controller.class, value: ex.schoolClass?.name ?? "—" },
          { label: t.controller.subject, value: ex.subject?.name ?? "—" },
          { label: t.controller.term, value: ex.term },
          { label: t.controller.examDate, value: formatDate(ex.date, lang) },
          { label: t.controller.maxScore, value: String(ex.maxScore) },
          { label: t.common.status, value: t.common.examStatusLabels[ex.status] ?? ex.status },
        ],
        sections: [
          {
            title: ar ? "ملخص النتائج" : "Summary",
            kpis: [
              { label: ar ? "عدد الطلاب" : "Students", value: rows.length },
              { label: ar ? "تم رصد درجاتهم" : "Scored", value: scored.length },
              { label: ar ? "المتوسط" : "Average", value: pcts.length ? `${avg.toFixed(1)}%` : "—" },
              { label: ar ? "أعلى نسبة" : "Highest", value: pcts.length ? `${Math.max(...pcts)}%` : "—", tone: "good" },
              { label: ar ? "أقل نسبة" : "Lowest", value: pcts.length ? `${Math.min(...pcts)}%` : "—", tone: "bad" },
              { label: ar ? "نسبة النجاح (≥50%)" : "Pass rate (≥50%)", value: pcts.length ? `${Math.round((passed / pcts.length) * 100)}%` : "—" },
              { label: ar ? "ناجحون" : "Passed", value: passed, tone: "good" },
              { label: ar ? "راسبون" : "Failed", value: pcts.length - passed, tone: pcts.length - passed ? "bad" : undefined },
            ],
          },
          ...(gradeCount.size
            ? [
                {
                  title: ar ? "توزيع التقديرات" : "Grade distribution",
                  table: {
                    headers: [t.parent.overallGrade, ar ? "عدد الطلاب" : "Students"],
                    rows: Array.from(gradeCount.entries()).map(([g, n]): Cell[] => [g, n]),
                  },
                },
              ]
            : []),
          {
            title: ar ? "درجات الطلاب" : "Student scores",
            table: {
              headers: ["#", t.parent.studentCode, t.admin.students.fullName, t.parent.score, t.parent.percentage, t.parent.overallGrade, t.common.status],
              rows: rows.map((r, i): Cell[] => [
                i + 1,
                r.student.studentCode,
                r.student.fullName,
                r.score !== null ? `${r.score} / ${ex.maxScore}` : "—",
                r.percentage !== null ? `${r.percentage}%` : "—",
                r.grade ?? "—",
                r.status ? { text: t.common.resultStatusLabels[r.status] ?? r.status, tone: statusTone(r.status) } : "—",
              ]),
            },
          },
        ],
      });
    } catch (err) {
      win.close();
      fail(err);
    }
  }

  async function exportSummaryPdf() {
    if (!summaryClass || !summaryTerm.trim()) return;
    const win = openReportWindow(lang);
    if (!win) {
      setError(popupMsg);
      return;
    }
    setError(null);
    try {
      const qs = new URLSearchParams({ schoolClass: summaryClass, term: summaryTerm.trim() });
      if (summaryQuery.trim()) qs.set("q", summaryQuery.trim());
      const data = await apiFetch<{ examsCount: number; rows: SummaryRow[] }>(`/api/controller/summary?${qs.toString()}`);
      const rows = [...(data.rows || [])].sort((a, b) => b.percentage - a.percentage);
      const withExams = rows.filter((r) => r.exams > 0);
      const avg = withExams.length ? withExams.reduce((a, r) => a + r.percentage, 0) / withExams.length : 0;
      const passed = withExams.filter((r) => r.percentage >= 50).length;
      const cls = classes.find((c) => c._id === summaryClass);

      renderReport(win, {
        lang,
        title: ar ? "ملخص نتائج الترم" : "Term results summary",
        subtitle: [className(cls), summaryTerm.trim()].filter((x) => x !== "—").join(" · "),
        schoolName,
        meta: [
          { label: t.controller.class, value: className(cls) },
          { label: t.controller.term, value: summaryTerm.trim() },
          { label: t.controller.examsCount, value: String(data.examsCount || 0) },
        ],
        sections: [
          {
            title: ar ? "ملخص عام" : "Overview",
            kpis: [
              { label: ar ? "عدد الطلاب" : "Students", value: rows.length },
              { label: ar ? "لهم نتائج" : "With results", value: withExams.length },
              { label: ar ? "المتوسط" : "Average", value: withExams.length ? `${avg.toFixed(1)}%` : "—" },
              { label: ar ? "نسبة النجاح" : "Pass rate", value: withExams.length ? `${Math.round((passed / withExams.length) * 100)}%` : "—", tone: "good" },
            ],
          },
          {
            title: ar ? "نتائج الطلاب" : "Student results",
            table: {
              headers: ["#", t.parent.studentCode, t.admin.students.fullName, t.controller.examsCount, t.controller.total, t.parent.percentage, t.parent.overallGrade],
              rows: rows.map((r, i): Cell[] => [
                i + 1,
                r.student.studentCode,
                r.student.fullName,
                r.exams,
                r.exams ? `${r.total} / ${r.max}` : "—",
                r.exams ? { text: `${r.percentage}%`, tone: r.percentage >= 85 ? "good" : r.percentage >= 50 ? "info" : "bad" } : "—",
                r.exams ? r.grade : "—",
              ]),
            },
          },
        ],
      });
    } catch (err) {
      win.close();
      fail(err);
    }
  }

  /* --------------------------------- render --------------------------------- */

  const navItems: PortalNavItem[] = [
    { id: "exams", label: t.controller.nav.exams, icon: <ClipboardList size={18} /> },
    { id: "summary", label: t.controller.nav.summary, icon: <BarChart3 size={18} /> },
    { id: "announcements", label: t.controller.nav.announcements, icon: <Megaphone size={18} /> },
  ];

  return (
    <PortalShell
      allowedRoles={["controller"]}
      school={school}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {() => (
        <div>
          {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}
          {success && <div className="alert-box alert-box--success" role="status">{success}</div>}

          {activeTab === "exams" && (
            <>
              {/* Create / Edit Exam: كارت بعرض الصفحة، حقوله بتتوزع حسب العرض المتاح */}
              <div className="panel-card">
                <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
                  {editingExam ? t.controller.editExam : t.controller.createExam}
                </h2>
                <form onSubmit={handleExamSubmit}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: "0 0.9rem" }}>
                    <div className="form-field" style={{ gridColumn: "1 / -1" }}>
                      <label className="form-label" htmlFor="ex-title">{t.controller.examTitle}</label>
                      <TextField id="ex-title" required value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
                    </div>

                    {!editingExam && (
                      <>
                        <div className="form-field">
                          <label className="form-label">{t.controller.subject}</label>
                          <Select className="form-select" required value={examSubject} onChange={(e) => setExamSubject(e.target.value)}>
                            {subjects.map((s) => (
                              <option key={s._id} value={s._id}>{s.name}</option>
                            ))}
                          </Select>
                        </div>
                        <div className="form-field">
                          <label className="form-label" htmlFor="ex-term">{t.controller.term}</label>
                          <TextField id="ex-term" required value={examTerm} onChange={(e) => setExamTerm(e.target.value)} />
                        </div>
                        <div className="form-field">
                          <label className="form-label">{ar ? "نطاق الفصول" : "Target classes"}</label>
                          <Select
                            className="form-select"
                            value={examTargetMode}
                            onChange={(e) => setExamTargetMode(e.target.value as "classes" | "all")}
                          >
                            <option value="classes">{ar ? "فصل أو فصول محددة" : "Specific class(es)"}</option>
                            <option value="all">{ar ? `كل الفصول (${classes.length})` : `All classes (${classes.length})`}</option>
                          </Select>
                        </div>
                      </>
                    )}

                    <div className="form-field">
                      <label className="form-label" htmlFor="ex-date">{t.controller.examDate}</label>
                      <DateField id="ex-date" required value={examDate} onChange={(e) => setExamDate(e.target.value)} />
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="ex-max">{t.controller.maxScore}</label>
                      <NumberField id="ex-max" required min={1} style={{ maxWidth: "none" }} value={examMaxScore} onChange={(e) => setExamMaxScore(e.target.value)} />
                    </div>

                    {!editingExam && examTargetMode === "classes" && (
                      <div className="form-field" style={{ gridColumn: "1 / -1" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.45rem" }}>
                          <label className="form-label" style={{ margin: 0 }}>
                            {t.controller.class} ({examClasses.length})
                          </label>
                          {classes.length > 0 && (
                            <button
                              type="button"
                              className="btn-outline"
                              style={{ padding: "0.2rem 0.6rem", fontSize: "0.75rem" }}
                              onClick={() =>
                                setExamClasses(examClasses.length === classes.length ? [] : classes.map((c) => c._id))
                              }
                            >
                              {examClasses.length === classes.length
                                ? ar ? "إلغاء الكل" : "Clear all"
                                : ar ? "تحديد الكل" : "Select all"}
                            </button>
                          )}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
                            gap: "0.45rem",
                            maxHeight: 170,
                            overflowY: "auto",
                            padding: "0.65rem",
                            border: "1.5px solid var(--line)",
                            borderRadius: 12,
                            background: "var(--paper-soft)",
                          }}
                        >
                          {classes.map((c) => (
                            <Check
                              key={c._id}
                              checked={examClasses.includes(c._id)}
                              onChange={() => toggleExamClass(c._id)}
                            >
                              {c.grade} · {c.name}
                            </Check>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="btn-pill-blue">
                      <Plus size={16} />
                      <span>{editingExam ? t.common.save : t.controller.createExam}</span>
                    </button>
                    {editingExam && (
                      <button type="button" className="btn-outline" onClick={resetExamForm}>
                        {t.common.cancel}
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Exams List: بعرض الصفحة زي الأدمن */}
              <div className="panel-card">
                <div className="panel-head">
                  <h2 className="panel-title">{t.controller.nav.exams}</h2>
                  <div className="filters-row">
                    <Select className="form-select" style={{ width: "auto" }} value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
                      <option value="">{t.common.all}</option>
                      {classes.map((c) => (
                        <option key={c._id} value={c._id}>{c.name}</option>
                      ))}
                    </Select>
                    <TextField
                      placeholder={t.controller.term}
                      aria-label={t.controller.term}
                      clearable
                      value={filterTerm}
                      onChange={(e) => setFilterTerm(e.target.value)}
                    />
                  </div>
                </div>

                {exams.length === 0 ? (
                  <div className="empty-state">{t.common.noData}</div>
                ) : (
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{t.controller.examTitle}</th>
                          <th>{t.controller.class}</th>
                          <th>{t.controller.subject}</th>
                          <th>{t.common.status}</th>
                          <th>{t.common.actions}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exams.map((ex) => (
                          <tr key={ex._id}>
                            <td style={{ minWidth: 200 }}>
                              <strong>{ex.title}</strong>
                              <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                                {ex.term} · {formatDate(ex.date, lang)} · /{ex.maxScore}
                              </div>
                            </td>
                            <td>{ex.schoolClass?.name || "—"}</td>
                            <td>{ex.subject?.name || "—"}</td>
                            <td>
                              <span className={`badge ${ex.status === "approved" ? "badge-green" : "badge-amber"}`}>
                                {t.common.examStatusLabels[ex.status] ?? ex.status}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                                <button type="button" className="btn-outline" onClick={() => openExam(ex._id)}>
                                  {t.controller.enterScores}
                                </button>
                                {ex.status === "open" && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn-outline"
                                      title={t.common.edit}
                                      aria-label={t.common.edit}
                                      onClick={() => {
                                        setEditingExam(ex);
                                        setExamTitle(ex.title);
                                        setExamDate(ex.date.slice(0, 10));
                                        setExamMaxScore(String(ex.maxScore));
                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                      }}
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-outline"
                                      style={{ color: "#dc2626", borderColor: "#dc2626" }}
                                      title={ar ? "حذف الامتحان" : "Delete exam"}
                                      aria-label={ar ? "حذف الامتحان" : "Delete exam"}
                                      disabled={deletingId === ex._id}
                                      onClick={() => handleDeleteExam(ex)}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  className="btn-outline"
                                  onClick={() => exportExamPdf(ex)}
                                  title={ar ? "تحميل كشف النتيجة PDF" : "Download result sheet as PDF"}
                                >
                                  <FileText size={14} /> PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Selected Exam Grade Sheet */}
              {selectedExam && (
                <div className="panel-card">
                  <div className="panel-head">
                    <div style={{ minWidth: 0 }}>
                      <h2 className="panel-title">
                        {selectedExam.title} — {selectedExam.schoolClass?.name} ({selectedExam.subject?.name})
                      </h2>
                      <div style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "0.2rem" }}>
                        {t.controller.maxScore}: {selectedExam.maxScore} · {t.common.examStatusLabels[selectedExam.status]}
                      </div>
                    </div>

                    <div className="filters-row">
                      <SearchField
                        placeholder={t.controller.searchByStudentOrId}
                        value={scoreQuery}
                        onChange={(e) => setScoreQuery(e.target.value)}
                      />
                      {selectedExam.status === "open" && (
                        <>
                          <button type="button" className="btn-outline" onClick={handleSaveScores}>
                            <Save size={15} />
                            <span>{t.controller.saveScores}</span>
                          </button>
                          <button type="button" className="btn-pill-blue" onClick={handleSubmitForApproval}>
                            <Send size={15} />
                            <span>{t.controller.submitForApproval}</span>
                          </button>
                        </>
                      )}
                      <button type="button" className="btn-outline" onClick={() => exportExamPdf(selectedExam)}>
                        <FileText size={15} />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>

                  {resultRows.length === 0 ? (
                    <div className="empty-state">{t.common.noData}</div>
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>{t.parent.studentCode}</th>
                            <th>{t.admin.students.fullName}</th>
                            <th>{t.parent.score} (/ {selectedExam.maxScore})</th>
                            <th>{t.parent.percentage}</th>
                            <th>{t.parent.overallGrade}</th>
                            <th>{t.common.status}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {resultRows.map((row) => (
                            <tr key={row.student._id}>
                              <td><span className="code-chip">{row.student.studentCode}</span></td>
                              <td><strong>{row.student.fullName}</strong></td>
                              <td>
                                <NumberField
                                  min={0}
                                  max={selectedExam.maxScore}
                                  step={0.5}
                                  disabled={selectedExam.status === "approved"}
                                  style={{ width: 150 }}
                                  aria-label={`${t.parent.score}: ${row.student.fullName}`}
                                  value={draftScores[row.student._id] ?? ""}
                                  onChange={(e) => setDraftScores((prev) => ({ ...prev, [row.student._id]: e.target.value }))}
                                />
                              </td>
                              <td>{row.percentage !== null ? `${row.percentage}%` : "—"}</td>
                              <td>{row.grade || "—"}</td>
                              <td>
                                {row.status ? (
                                  <span
                                    className={`badge ${
                                      row.status === "approved" ? "badge-green" : row.status === "submitted" ? "badge-blue" : "badge-amber"
                                    }`}
                                  >
                                    {t.common.resultStatusLabels[row.status] ?? row.status}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {activeTab === "summary" && (
            <div className="panel-card">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">{t.controller.termSummaryTitle}</h2>
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>
                    {t.controller.selectClassAndTerm}
                  </p>
                </div>
              </div>

              <div className="toolbar-row" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", marginBottom: "1rem" }}>
                <Select className="form-select" style={{ width: "auto", minWidth: 150 }} value={summaryClass} onChange={(e) => setSummaryClass(e.target.value)}>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>
                  ))}
                </Select>
                <TextField
                  style={{ width: 160 }}
                  placeholder={t.controller.term}
                  aria-label={t.controller.term}
                  value={summaryTerm}
                  onChange={(e) => setSummaryTerm(e.target.value)}
                />
                <SearchField
                  style={{ width: 240 }}
                  placeholder={t.controller.searchByStudentOrId}
                  value={summaryQuery}
                  onChange={(e) => setSummaryQuery(e.target.value)}
                />
                <button type="button" className="btn-pill-blue" onClick={loadSummary}>
                  {t.common.filter}
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={exportSummaryPdf}
                  disabled={!summaryClass || !summaryTerm.trim()}
                  title={ar ? "تحميل ملخص الترم PDF" : "Download term summary as PDF"}
                >
                  <FileText size={15} /> PDF
                </button>
              </div>

              {summaryRows.length > 0 && (
                <div style={{ marginBottom: "0.85rem", fontSize: "0.85rem", fontWeight: 700, color: "var(--blue)" }}>
                  {t.controller.examsCount}: {summaryExamsCount}
                </div>
              )}

              {summaryRows.length === 0 ? (
                <div className="empty-state">{t.common.noData}</div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t.parent.studentCode}</th>
                        <th>{t.admin.students.fullName}</th>
                        <th>{t.controller.examsCount}</th>
                        <th>{t.controller.total}</th>
                        <th>{t.parent.percentage}</th>
                        <th>{t.parent.overallGrade}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summaryRows.map((row) => (
                        <tr key={row.student._id}>
                          <td><span className="code-chip">{row.student.studentCode}</span></td>
                          <td><strong>{row.student.fullName}</strong></td>
                          <td>{row.exams}</td>
                          <td><strong>{row.total}</strong> / {row.max}</td>
                          <td>{row.percentage}%</td>
                          <td><span className="badge badge-blue">{row.grade}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === "announcements" && <AnnouncementsView />}
        </div>
      )}
    </PortalShell>
  );
}