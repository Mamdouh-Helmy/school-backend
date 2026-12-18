// src/components/portals/admin/AdminReportsSection.tsx  (جديد) — نتائج كل الطلبة والفصول + PDF
"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, FileText, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { openReportWindow, renderReport, type Cell } from "@/lib/printReport";
import { Select } from "@/components/shared/Select";
import { SearchField } from "@/components/shared/Fields";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

interface ClassSummary {
  _id: string; name: string; grade: string; students: number; withResults: number;
  average: number; highest: number | null; lowest: number | null; passRate: number | null;
}
interface Row {
  student: { _id: string; fullName: string; studentCode: string };
  schoolClass: { _id: string; name: string; grade: string } | null;
  exams: number;
  total: number; max: number; percentage: number; grade: string;
  rank: number | null;
  subjects: { subject: string; title: string; term: string; score: number; maxScore: number }[];
}
interface Payload { classes: ClassSummary[]; terms: string[]; examsCount: number; rows: Row[] }

const passTone = (p: number) => (p >= 85 ? "badge-green" : p >= 50 ? "badge-blue" : "badge-rose");

export function AdminReportsSection({ school }: { school: PublicSchoolInfo }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [classId, setClassId] = useState("");
  const [term, setTerm] = useState("");
  const [approvedOnly, setApprovedOnly] = useState("1");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ approvedOnly });
      if (classId) qs.set("schoolClass", classId);
      if (term) qs.set("term", term);
      setData(
        await apiFetch<Payload>(`/api/admin/reports/results?${qs.toString()}`, {
          loadingLabel: ar ? "جاري تحميل التقارير والنتائج..." : "Loading reports & results...",
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [classId, term, approvedOnly, t.common.errorGeneric, ar]);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.rows.filter((r) => !needle || r.student.fullName.toLowerCase().includes(needle) || r.student.studentCode.toLowerCase().includes(needle));
  }, [data, q]);

  const scored = rows.filter((r) => r.exams > 0);
  const avg = scored.length ? scored.reduce((a, r) => a + r.percentage, 0) / scored.length : 0;
  const passed = scored.filter((r) => r.percentage >= 50).length;
  const displayName = ar ? school.schoolName : school.schoolNameEn;
  const className = (c: { grade: string; name: string } | null) => (c ? `${c.grade} · ${c.name}` : "—");

  function exportPdf() {
    if (!data) return;
    const win = openReportWindow(lang);
    if (!win) { setError(ar ? "اسمح للنوافذ المنبثقة." : "Please allow pop-ups."); return; }
    const filterClass = data.classes.find((c) => c._id === classId);
    renderReport(win, {
      lang,
      title: ar ? "تقرير نتائج الطلاب" : "Student results report",
      subtitle: [filterClass ? className(filterClass) : ar ? "كل الفصول" : "All classes", term || (ar ? "كل الفصول الدراسية (Terms)" : "All terms")].join(" · "),
      schoolName: displayName,
      meta: [
        { label: ar ? "عدد الامتحانات" : "Exams", value: String(data.examsCount) },
        { label: ar ? "النطاق" : "Scope", value: approvedOnly === "1" ? (ar ? "النتائج المعتمدة فقط" : "Approved only") : (ar ? "كل النتائج" : "All results") },
      ],
      sections: [
        {
          title: ar ? "ملخص عام" : "Overview",
          kpis: [
            { label: ar ? "عدد الطلاب" : "Students", value: rows.length },
            { label: ar ? "لهم نتائج" : "With results", value: scored.length },
            { label: ar ? "المتوسط العام" : "Average", value: `${avg.toFixed(1)}%` },
            { label: ar ? "نسبة النجاح" : "Pass rate", value: scored.length ? `${Math.round((passed / scored.length) * 100)}%` : "—", tone: "good" },
          ],
        },
        {
          title: ar ? "ملخص الفصول" : "Class summary",
          table: {
            headers: [ar ? "الفصل" : "Class", ar ? "الطلاب" : "Students", ar ? "لهم نتائج" : "With results", ar ? "المتوسط" : "Average", ar ? "الأعلى" : "Highest", ar ? "الأقل" : "Lowest", ar ? "النجاح" : "Pass"],
            rows: data.classes
              .filter((c) => !classId || c._id === classId)
              .map((c): Cell[] => [className(c), c.students, c.withResults, `${c.average}%`, c.highest !== null ? `${c.highest}%` : "—", c.lowest !== null ? `${c.lowest}%` : "—", c.passRate !== null ? `${c.passRate}%` : "—"]),
          },
        },
        {
          title: ar ? "نتائج الطلاب" : "Student results",
          table: {
            headers: ["#", ar ? "الترتيب" : "Rank", t.parent.studentCode, t.admin.students.fullName, ar ? "الفصل" : "Class", ar ? "امتحانات" : "Exams", t.parent.totalScore, t.parent.percentage, t.parent.overallGrade],
            rows: rows.map((r, i): Cell[] => [
              i + 1, r.rank ?? "—", r.student.studentCode, r.student.fullName, className(r.schoolClass), r.exams,
              r.exams ? `${r.total} / ${r.max}` : "—",
              r.exams ? { text: `${r.percentage}%`, tone: r.percentage >= 85 ? "good" : r.percentage >= 50 ? "info" : "bad" } : "—",
              r.exams ? r.grade : "—",
            ]),
          },
        },
      ],
    });
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}

      <div className="panel-card">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{ar ? "تقارير ونتائج الطلاب" : "Student results & reports"}</h2>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>
              {ar ? "نتائج كل الطلبة والفصول مع المتوسطات والترتيب. اضغط على أي طالب لتفاصيل مواده." : "Results for every student and class with averages and ranking. Click a student for subject details."}
            </p>
          </div>
          <div className="filters-row">
            <button type="button" className="btn-outline" onClick={load}><RefreshCw size={15} /> {t.common.refresh}</button>
            <button type="button" className="btn-pill-blue" onClick={exportPdf} disabled={!data}><FileText size={15} /> PDF</button>
          </div>
        </div>

        <div className="filters-row" style={{ flexWrap: "wrap", marginBottom: "1rem" }}>
          <Select className="form-select" style={{ width: "auto" }} value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">{ar ? "كل الفصول" : "All classes"}</option>
            {data?.classes.map((c) => <option key={c._id} value={c._id}>{className(c)}</option>)}
          </Select>
          <Select className="form-select" style={{ width: "auto" }} value={term} onChange={(e) => setTerm(e.target.value)}>
            <option value="">{ar ? "كل الـ Terms" : "All terms"}</option>
            {data?.terms.map((x) => <option key={x} value={x}>{x}</option>)}
          </Select>
          <Select className="form-select" style={{ width: "auto" }} value={approvedOnly} onChange={(e) => setApprovedOnly(e.target.value)}>
            <option value="1">{ar ? "المعتمدة فقط" : "Approved only"}</option>
            <option value="0">{ar ? "الكل (بما فيها غير المعتمدة)" : "All (incl. unapproved)"}</option>
          </Select>
          <SearchField style={{ width: 220 }} placeholder={ar ? "بحث بالاسم أو الكود" : "Search name or ID"} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        <div className="kpi-grid">
          <div className="kpi-card"><div><div className="kpi-label">{ar ? "الطلاب" : "Students"}</div><div className="kpi-value">{rows.length}</div></div></div>
          <div className="kpi-card"><div><div className="kpi-label">{ar ? "لهم نتائج" : "With results"}</div><div className="kpi-value">{scored.length}</div></div></div>
          <div className="kpi-card"><div><div className="kpi-label">{ar ? "المتوسط" : "Average"}</div><div className="kpi-value">{scored.length ? `${avg.toFixed(1)}%` : "—"}</div></div></div>
          <div className="kpi-card"><div><div className="kpi-label">{ar ? "نسبة النجاح" : "Pass rate"}</div><div className="kpi-value">{scored.length ? `${Math.round((passed / scored.length) * 100)}%` : "—"}</div></div></div>
        </div>
      </div>

      {data && (
        <div className="panel-card">
          <h3 className="panel-title" style={{ marginBottom: "0.9rem" }}>{ar ? "ملخص الفصول" : "Class summary"}</h3>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{ar ? "الفصل" : "Class"}</th><th>{ar ? "الطلاب" : "Students"}</th><th>{ar ? "لهم نتائج" : "With results"}</th>
                  <th>{ar ? "المتوسط" : "Average"}</th><th>{ar ? "الأعلى" : "Highest"}</th><th>{ar ? "الأقل" : "Lowest"}</th><th>{ar ? "النجاح" : "Pass rate"}</th>
                </tr>
              </thead>
              <tbody>
                {data.classes.filter((c) => !classId || c._id === classId).map((c) => (
                  <tr key={c._id}>
                    <td><strong>{className(c)}</strong></td>
                    <td>{c.students}</td>
                    <td>{c.withResults}</td>
                    <td>{c.withResults ? `${c.average}%` : "—"}</td>
                    <td>{c.highest !== null ? `${c.highest}%` : "—"}</td>
                    <td>{c.lowest !== null ? `${c.lowest}%` : "—"}</td>
                    <td>{c.passRate !== null ? `${c.passRate}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="panel-card">
        <h3 className="panel-title" style={{ marginBottom: "0.9rem" }}>{ar ? "نتائج الطلاب" : "Student results"} ({rows.length})</h3>
        {loading && !data ? (
          <NotebookLoader variant="card" label={ar ? "جاري تحميل نتائج الطلاب..." : "Loading student results..."} />
        ) : (
        <>
        {loading && <NotebookLoader variant="inline" label={ar ? "جاري تحديث النتائج..." : "Refreshing results..."} />}
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "الترتيب" : "Rank"}</th><th>{t.parent.studentCode}</th><th>{t.admin.students.fullName}</th><th>{ar ? "الفصل" : "Class"}</th>
                <th>{ar ? "امتحانات" : "Exams"}</th><th>{t.parent.totalScore}</th><th>{t.parent.percentage}</th><th>{t.parent.overallGrade}</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={9} style={{ textAlign: "center", color: "var(--muted)" }}>{t.common.noData}</td></tr>}
              {rows.map((r) => {
                const isOpen = open === r.student._id;
                return (
                  <Fragment key={r.student._id}>
                    <tr>
                      <td>{r.rank ?? "—"}</td>
                      <td><strong>{r.student.studentCode}</strong></td>
                      <td>{r.student.fullName}</td>
                      <td>{className(r.schoolClass)}</td>
                      <td>{r.exams}</td>
                      <td>{r.exams ? `${r.total} / ${r.max}` : "—"}</td>
                      <td>{r.exams ? <span className={`badge ${passTone(r.percentage)}`}>{r.percentage}%</span> : "—"}</td>
                      <td>{r.exams ? r.grade : "—"}</td>
                      <td>
                        {r.exams > 0 && (
                          <button type="button" className="btn-outline btn-icon-sq" aria-label={ar ? "تفاصيل" : "Details"} onClick={() => setOpen(isOpen ? null : r.student._id)}>
                            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td colSpan={9} style={{ background: "var(--paper-soft)" }}>
                          <table className="data-table data-table--compact">
                            <thead><tr><th>{t.parent.subject}</th><th>{t.parent.examTitle}</th><th>{t.controller.term}</th><th>{t.parent.score}</th><th>{t.parent.percentage}</th></tr></thead>
                            <tbody>
                              {r.subjects.map((s, i) => (
                                <tr key={i}>
                                  <td>{s.subject}</td><td>{s.title}</td><td>{s.term}</td>
                                  <td>{s.score} / {s.maxScore}</td>
                                  <td>{Math.round((s.score / s.maxScore) * 1000) / 10}%</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
        )}
      </div>
    </div>
  );
}