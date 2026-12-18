"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";
import { Select } from "@/components/shared/Select";
import { HomeworkSubmissionsPanel } from "@/components/shared/HomeworkSubmissionsPanel";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

interface ClassOption { _id: string; name: string; grade: string }

interface HomeworkItem {
  _id: string;
  title: string;
  dueDate?: string;
  createdAt: string;
  maxScore?: number | null;
  submittedCount?: number;
  gradedCount?: number;
  studentsCount?: number;
  schoolClass?: { _id: string; name: string };
  subject?: { _id: string; name: string };
  teacher?: { _id: string; name: string };
}

const LIMIT = 20;

export function AdminHomeworkSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [filterClass, setFilterClass] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [openHw, setOpenHw] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: ClassOption[] }>("/api/admin/classes")
      .then((r) => setClasses(r.items || []))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
      if (filterClass) qs.set("schoolClass", filterClass);
      const data = await apiFetch<{ items: HomeworkItem[]; total: number }>(`/api/admin/homework?${qs.toString()}`, {
        loadingLabel: ar ? "جاري تحميل الواجبات..." : "Loading homework...",
      });
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [page, filterClass, t.common.errorGeneric, ar]);

  useEffect(() => {
    load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <>
      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{ar ? "الواجبات والتسليمات" : "Homework & submissions"} ({total})</h2>
          <div className="filters-row">
            <Select
              className="form-select"
              style={{ width: "auto" }}
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value);
                setPage(1);
                setOpenHw(null);
              }}
            >
              <option value="">{t.common.all}</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>
              ))}
            </Select>
          </div>
        </div>

        {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}

        {loading && items.length === 0 ? (
          <NotebookLoader variant="card" label={ar ? "جاري تحميل الواجبات..." : "Loading homework..."} />
        ) : items.length === 0 ? (
          <div className="empty-state">{t.common.noData}</div>
        ) : (
          <>
            {loading && <NotebookLoader variant="inline" label={ar ? "جاري تحديث الواجبات..." : "Updating homework..."} />}
            <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{ar ? "الواجب" : "Homework"}</th>
                  <th>{t.controller.class}</th>
                  <th>{t.controller.subject}</th>
                  <th>{t.admin.academics.teacher}</th>
                  <th>{ar ? "التسليم" : "Due"}</th>
                  <th>{ar ? "التسليمات" : "Submissions"}</th>
                  <th>{t.common.actions}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((hw) => (
                  <tr key={hw._id}>
                    <td style={{ minWidth: 180 }}>
                      <strong>{hw.title}</strong>
                      {hw.maxScore != null && (
                        <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                          {ar ? "الدرجة النهائية" : "Max"}: {hw.maxScore}
                        </div>
                      )}
                    </td>
                    <td>{hw.schoolClass?.name || "—"}</td>
                    <td>{hw.subject?.name || "—"}</td>
                    <td>{hw.teacher?.name || "—"}</td>
                    <td>{hw.dueDate ? formatDate(hw.dueDate, lang) : "—"}</td>
                    <td>
                      <span className="badge badge-green">
                        {hw.submittedCount ?? 0} / {hw.studentsCount ?? 0}
                      </span>
                      {(hw.gradedCount ?? 0) > 0 && (
                        <span className="badge badge-blue" style={{ marginInlineStart: 4 }}>
                          {ar ? `اتصحح ${hw.gradedCount}` : `${hw.gradedCount} graded`}
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => {
                          setOpenHw(hw._id);
                          setTimeout(() => document.getElementById("admin-hw-submissions")?.scrollIntoView({ behavior: "smooth" }), 50);
                        }}
                      >
                        <ClipboardCheck size={14} />
                        <span>{ar ? "التسليمات" : "Submissions"}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {pages > 1 && (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "0.75rem", marginTop: "1rem" }}>
            <button type="button" className="btn-outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {ar ? "السابق" : "Prev"}
            </button>
            <small>{page} / {pages}</small>
            <button type="button" className="btn-outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              {ar ? "التالي" : "Next"}
            </button>
          </div>
        )}
      </div>

      {openHw && (
        <div id="admin-hw-submissions">
          <HomeworkSubmissionsPanel
            key={openHw}
            homeworkId={openHw}
            base="/api/admin"
            onClose={() => {
              setOpenHw(null);
              load();
            }}
          />
        </div>
      )}
    </>
  );
}