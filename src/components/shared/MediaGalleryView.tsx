"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Image as ImageIcon, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";
import { Select } from "@/components/shared/Select";
import { MediaThumb } from "@/components/shared/MediaCards";

export interface AlbumItem {
  _id: string;
  title: string;
  section?: string;
  date: string;
  mediaCount?: number;
}

export interface MediaItem {
  _id: string;
  album?: { _id: string; title: string; section?: string } | string | null;
  kind: "image" | "video" | "document";
  section?: string;
  title?: string;
  url: string;
  createdAt: string;
  uploadedBy?: { name: string } | string;
}

export function MediaGalleryView() {
  const { lang, t } = useLanguage();
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumItem | null>(null);
  const [kindFilter, setKindFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadGallery() {
    setLoading(true);
    setError(null);
    try {
      if (selectedAlbum) {
        const data = await apiFetch<{ album: AlbumItem; media: MediaItem[] }>(`/api/albums/${selectedAlbum._id}`);
        setMedia(data.media || []);
      } else {
        const params = new URLSearchParams({ limit: "48" });
        const q = searchQuery.trim();
        if (kindFilter) params.set("kind", kindFilter);
        if (q) params.set("q", q);
        const [albData, medData] = await Promise.all([
          apiFetch<{ items: AlbumItem[] }>(`/api/albums${q ? `?q=${encodeURIComponent(q)}` : ""}`),
          apiFetch<{ items: MediaItem[] }>(`/api/media?${params.toString()}`),
        ]);
        setAlbums(albData.items || []);
        setMedia(medData.items || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGallery();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAlbum, kindFilter]);

  return (
    <div className="panel-card">
      <div className="panel-head">
        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
          {selectedAlbum ? (
            <button type="button" className="btn-outline" onClick={() => setSelectedAlbum(null)}>
              <ArrowLeft size={16} />
              <span>{t.parent.backToAlbums}</span>
            </button>
          ) : (
            <ImageIcon size={20} color="var(--navy-2)" />
          )}
          <h2 className="panel-title">{selectedAlbum ? selectedAlbum.title : t.parent.albumsTitle}</h2>
        </div>

        {!selectedAlbum && (
          <div className="filters-row">
            <input
              type="search"
              className="form-input"
              placeholder={t.common.search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") loadGallery(); }}
            />
            <Select className="form-select" style={{ width: "auto" }} value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
              <option value="">{t.common.all}</option>
              <option value="image">{t.admin.media.image}</option>
              <option value="video">{t.admin.media.video}</option>
              <option value="document">{t.admin.media.document}</option>
            </Select>
            <button type="button" className="btn-outline" onClick={loadGallery}>
              <RefreshCw size={15} />
              <span>{t.common.refresh}</span>
            </button>
          </div>
        )}
      </div>

      {error && <div className="alert-box alert-box--error">{error}</div>}

      {loading ? (
        <p style={{ color: "var(--muted)" }}>{t.common.loading}</p>
      ) : (
        <>
          {!selectedAlbum && albums.length > 0 && (
            <div className="mc-folders">
              {albums.map((alb) => (
                <div key={alb._id} className="mc-folder">
                  <button type="button" className="mc-folder-open" onClick={() => setSelectedAlbum(alb)}>
                    <strong>{alb.title}</strong>
                    <small>
                      {[alb.section, formatDate(alb.date, lang), `${alb.mediaCount ?? 0} ${t.parent.photosCount}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </button>
                </div>
              ))}
            </div>
          )}

          <h3 style={{ margin: "0 0 0.9rem", fontSize: "0.96rem", color: "var(--navy)" }}>{t.parent.allMediaTitle}</h3>

          {media.length === 0 ? (
            <div className="empty-state">{t.common.noData}</div>
          ) : (
            <div className="mc-grid">
              {media.map((m) => (
                <figure key={m._id} className="mc-card">
                  <MediaThumb m={m} />
                  <figcaption>
                    <div>
                      <strong title={m.title}>{m.title || t.admin.media[m.kind]}</strong>
                      <small>{[m.section, formatDate(m.createdAt, lang)].filter(Boolean).join(" · ")}</small>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}