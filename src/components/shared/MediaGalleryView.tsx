"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, FileText, FolderOpen, Image as ImageIcon, RefreshCw, Video } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";

import { Select } from "@/components/shared/Select";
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
        const params = new URLSearchParams();
        if (kindFilter) params.set("kind", kindFilter);
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        const [albData, medData] = await Promise.all([
          apiFetch<{ items: AlbumItem[] }>(`/api/albums${searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : ""}`),
          apiFetch<{ items: MediaItem[] }>(`/api/media?limit=48${params.toString() ? `&${params.toString()}` : ""}`),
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
    <div>
      <div className="panel-card">
        <div className="panel-head">
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
            {selectedAlbum ? (
              <button type="button" className="btn-outline" onClick={() => setSelectedAlbum(null)}>
                <ArrowLeft size={16} />
                <span>{t.parent.backToAlbums}</span>
              </button>
            ) : (
              <ImageIcon size={20} color="#0a2259" />
            )}
            <h2 className="panel-title">
              {selectedAlbum ? selectedAlbum.title : t.parent.albumsTitle}
            </h2>
          </div>

          {!selectedAlbum && (
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <input
                type="search"
                className="form-input"
                style={{ width: 200 }}
                placeholder={t.common.search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") loadGallery();
                }}
              />
              <Select
                className="form-select"
                style={{ width: "auto" }}
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
              >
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
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                  gap: "1rem",
                  marginBottom: "1.75rem",
                }}
              >
                {albums.map((alb) => (
                  <button
                    key={alb._id}
                    type="button"
                    onClick={() => setSelectedAlbum(alb)}
                    style={{
                      textAlign: "start",
                      border: "1px solid var(--line)",
                      background: "#fffdf6",
                      borderRadius: 18,
                      padding: "1.1rem",
                      cursor: "pointer",
                      display: "grid",
                      gap: "0.45rem",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <FolderOpen size={22} color="#0a2259" />
                      <span className="badge badge-blue">
                        {alb.mediaCount ?? 0} {t.parent.photosCount}
                      </span>
                    </div>
                    <strong style={{ fontSize: "0.96rem", color: "var(--navy)" }}>{alb.title}</strong>
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      {alb.section ? `${alb.section} · ` : ""}
                      {formatDate(alb.date, lang)}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <h3 style={{ margin: "0 0 0.9rem", fontSize: "0.96rem", color: "var(--navy)" }}>
              {t.parent.allMediaTitle}
            </h3>

            {media.length === 0 ? (
              <p style={{ color: "var(--muted)" }}>{t.common.noData}</p>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                  gap: "1rem",
                }}
              >
                {media.map((m) => (
                  <div
                    key={m._id}
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 16,
                      overflow: "hidden",
                      background: "#ffffff",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div style={{ height: 180, background: "var(--paper-soft)", display: "grid", placeItems: "center" }}>
                      {m.kind === "image" && (
                        <img
                          src={m.url}
                          alt={m.title || "Media"}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      )}
                      {m.kind === "video" && (
                        <video
                          src={m.url}
                          controls
                          style={{ width: "100%", height: "100%", objectFit: "cover", background: "var(--navy)" }}
                        />
                      )}
                      {m.kind === "document" && (
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-outline"
                        >
                          <FileText size={18} />
                          <span>{t.common.download}</span>
                        </a>
                      )}
                    </div>
                    <div style={{ padding: "0.85rem 1rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.3rem" }}>
                        {m.kind === "image" && <ImageIcon size={14} color="#0a2259" />}
                        {m.kind === "video" && <Video size={14} color="#0a2259" />}
                        {m.kind === "document" && <FileText size={14} color="#0a2259" />}
                        <strong style={{ fontSize: "0.88rem", color: "var(--navy)" }}>
                          {m.title || t.admin.media[m.kind]}
                        </strong>
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                        {m.section ? `${m.section} · ` : ""}
                        {formatDate(m.createdAt, lang)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
