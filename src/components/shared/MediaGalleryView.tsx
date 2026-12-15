"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { MediaExplorer, type ExplorerAlbum, type ExplorerMedia } from "@/components/shared/MediaExplorer";

export function MediaGalleryView() {
  const { t } = useLanguage();
  const [albums, setAlbums] = useState<ExplorerAlbum[]>([]);
  const [media, setMedia] = useState<ExplorerMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: ExplorerAlbum[] }>("/api/albums"),
      apiFetch<{ items: ExplorerMedia[] }>("/api/media?limit=60"),
    ])
      .then(([a, m]) => { setAlbums(a.items || []); setMedia(m.items || []); })
      .catch((e) => setError(e instanceof Error ? e.message : t.common.errorGeneric))
      .finally(() => setLoading(false));
  }, [t.common.errorGeneric]);

  if (error) return <div className="alert-box alert-box--error">{error}</div>;
  if (loading) return <p style={{ color: "var(--muted)" }}>{t.common.loading}</p>;
  return <MediaExplorer albums={albums} media={media} />;
}