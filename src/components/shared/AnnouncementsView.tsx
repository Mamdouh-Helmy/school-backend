"use client";

import { useEffect, useState } from "react";
import { FileText, Megaphone, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";

import { Select } from "@/components/shared/Select";
export interface AnnouncementItem {
  _id: string;
  type: string;
  title: string;
  body?: string;
  audience: "all" | "class";
  schoolClass?: string;
  attachments?: { title: string; url: string }[];
  publishAt: string;
}

const ANNOUNCEMENT_TYPES = [
  "news",
  "announcement",
  "event",
  "holiday",
  "calendar",
  "exam_schedule",
  "rule",
  "document",
  "activity",
];

export function AnnouncementsView() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(filterType = typeFilter) {
    setLoading(true);
    setError(null);
    try {
      const qs = filterType ? `?type=${encodeURIComponent(filterType)}` : "";
      const data = await apiFetch<{ items: AnnouncementItem[] }>(`/api/announcements${qs}`);
      setItems(data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(typeFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter]);

  return (
    <div className="panel-card">
      <div className="panel-head">
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <Megaphone size={20} color="#0a2259" />
          <h2 className="panel-title">{t.parent.nav.announcements}</h2>
        </div>

        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
          <Select
            className="form-select"
            style={{ width: "auto", minWidth: 180 }}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">{t.common.all}</option>
            {ANNOUNCEMENT_TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {t.common.announcementTypeLabels[tp] ?? tp}
              </option>
            ))}
          </Select>

          <button type="button" className="btn-outline" onClick={() => load(typeFilter)}>
            <RefreshCw size={15} />
            <span>{t.common.refresh}</span>
          </button>
        </div>
      </div>

      {error && <div className="alert-box alert-box--error">{error}</div>}

      {loading ? (
        <p style={{ color: "var(--muted)" }}>{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>{t.common.noData}</p>
      ) : (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          {items.map((item) => (
            <article
              key={item._id}
              style={{
                border: "1px solid var(--line)",
                borderRadius: 16,
                padding: "1.1rem 1.25rem",
                background: "var(--paper-soft)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
                <span className="badge badge-blue">
                  {t.common.announcementTypeLabels[item.type] ?? item.type}
                </span>
                <span style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 600 }}>
                  {formatDate(item.publishAt, lang)}
                </span>
              </div>
              <h3 style={{ margin: "0 0 0.45rem", fontSize: "1.05rem", color: "var(--navy)", fontWeight: 800 }}>
                {item.title}
              </h3>
              {item.body && (
                <p style={{ margin: 0, color: "var(--ink-2)", fontSize: "0.9rem", lineHeight: 1.65, whiteSpace: "pre-line" }}>
                  {item.body}
                </p>
              )}
              {item.attachments && item.attachments.length > 0 && (
                <div className="attachment-row" style={{ marginTop: "0.75rem" }}>
                  {item.attachments.map((att, idx) => (
                    <a
                      key={idx}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="attachment-chip"
                      style={{ padding: "0.35rem 0.7rem", fontSize: "0.78rem", color: "var(--blue)" }}
                    >
                      <FileText size={14} />
                      <span>{att.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
