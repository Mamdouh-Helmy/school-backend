"use client";

import { useEffect, useState } from "react";
import { Megaphone, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { Select } from "@/components/shared/Select";
import { AnnouncementCard } from "@/components/shared/MediaCards";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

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
  "news", "announcement", "event", "holiday", "calendar",
  "exam_schedule", "rule", "document", "activity",
];

export function AnnouncementsView() {
  const { t } = useLanguage();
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
          <Megaphone size={20} color="var(--navy-2)" />
          <h2 className="panel-title">{t.parent.nav.announcements}</h2>
        </div>

        <div className="filters-row">
          <Select className="form-select" style={{ width: "auto", minWidth: 180 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">{t.common.all}</option>
            {ANNOUNCEMENT_TYPES.map((tp) => (
              <option key={tp} value={tp}>{t.common.announcementTypeLabels[tp] ?? tp}</option>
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
        <NotebookLoader variant="card" label={t.common.loading} />
      ) : items.length === 0 ? (
        <div className="empty-state">{t.common.noData}</div>
      ) : (
        <div className="mc-stack">
          {items.map((item) => (
            <AnnouncementCard key={item._id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}