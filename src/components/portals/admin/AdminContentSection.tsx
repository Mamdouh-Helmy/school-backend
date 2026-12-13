"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import { Edit3, FileText, FolderOpen, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDate } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";
import { useConfirm } from "@/components/shared/ConfirmDialog";

import { Select } from "@/components/shared/Select";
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
] as const;

export function AdminAnnouncementsSection() {
  const { lang, t } = useLanguage();
  const confirm = useConfirm();
  const [items, setItems] = useState<{ _id: string; type: string; title: string; body?: string; audience: "all" | "class"; schoolClass?: string; publishAt: string; attachments?: { title: string; url: string }[] }[]>([]);
  const [classes, setClasses] = useState<{ _id: string; name: string; grade: string }[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<string>("announcement");
  const [title, setTitle] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [audience, setAudience] = useState<"all" | "class">("all");
  const [schoolClass, setSchoolClass] = useState("");
  const [publishAt, setPublishAt] = useState("");
  const [attachments, setAttachments] = useState<{ title: string; url: string }[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [aRes, cRes] = await Promise.all([
        apiFetch<{ items: typeof items }>("/api/announcements"),
        apiFetch<{ items: typeof classes }>("/api/admin/classes"),
      ]);
      setItems(aRes.items || []);
      setClasses(cRes.items || []);
      if (cRes.items?.length && !schoolClass) setSchoolClass(cRes.items[0]._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }, [schoolClass, t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setType("announcement");
    setTitle("");
    setBodyText("");
    setAudience("all");
    setPublishAt("");
    setAttachments([]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        type,
        title,
        body: bodyText || undefined,
        audience,
        ...(audience === "class" && schoolClass ? { schoolClass } : {}),
        ...(publishAt ? { publishAt: new Date(publishAt).toISOString() } : {}),
        attachments,
      };
      if (editingId) {
        await apiFetch(`/api/announcements/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/api/announcements", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setSuccess(t.common.successSaved);
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function remove(id: string) {
    if (!(await confirm(t.common.confirmDelete))) return;
    try {
      await apiFetch(`/api/announcements/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div className="split-layout">
        <div className="panel-card">
          <h2 className="panel-title" style={{ marginBottom: "1rem" }}>
            {editingId ? t.admin.announcements.editAnnouncement : t.admin.announcements.addAnnouncement}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label">{t.admin.announcements.type}</label>
              <Select className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
                {ANNOUNCEMENT_TYPES.map((tp) => (
                  <option key={tp} value={tp}>{t.common.announcementTypeLabels[tp]}</option>
                ))}
              </Select>
            </div>
            <div className="form-field">
              <label className="form-label">{t.admin.announcements.title}</label>
              <input type="text" required className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">{t.admin.announcements.body}</label>
              <textarea rows={4} className="form-textarea" value={bodyText} onChange={(e) => setBodyText(e.target.value)} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="form-field">
                <label className="form-label">{t.admin.announcements.audience}</label>
                <Select className="form-select" value={audience} onChange={(e) => setAudience(e.target.value as "all" | "class")}>
                  <option value="all">{t.admin.announcements.audienceAll}</option>
                  <option value="class">{t.admin.announcements.audienceClass}</option>
                </Select>
              </div>
              {audience === "class" && (
                <div className="form-field">
                  <label className="form-label">{t.admin.students.classLabel}</label>
                  <Select className="form-select" value={schoolClass} onChange={(e) => setSchoolClass(e.target.value)}>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>{c.grade} · {c.name}</option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
            <div className="form-field">
              <label className="form-label">{t.admin.announcements.publishAt}</label>
              <input type="datetime-local" className="form-input" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">{t.parent.attachments}</label>
              <FileUploader
                onUploaded={(res) => setAttachments((p) => [...p, { title: res.originalName, url: res.url }])}
              />
              {attachments.length > 0 && (
                <div className="attachment-row" style={{ marginTop: "0.5rem" }}>
                  {attachments.map((att, idx) => (
                    <span key={idx} className="attachment-chip">
                      <FileText size={12} /> {att.title}
                      <button type="button" onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))} style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0 }}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: "0.6rem" }}>
              <button type="submit" className="btn-pill-blue"><Plus size={15} /> {editingId ? t.common.save : t.common.create}</button>
              {editingId && <button type="button" className="btn-outline" onClick={resetForm}>{t.common.cancel}</button>}
            </div>
          </form>
        </div>

        <div className="panel-card">
          <h2 className="panel-title" style={{ marginBottom: "1rem" }}>{t.admin.nav.announcements}</h2>
          <div style={{ display: "grid", gap: "0.85rem" }}>
            {items.map((a) => (
              <div key={a._id} style={{ border: "1px solid var(--line)", borderRadius: 14, padding: "0.95rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.4rem" }}>
                  <span className="badge badge-blue">{t.common.announcementTypeLabels[a.type] ?? a.type}</span>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "0.25rem 0.5rem" }}
                      onClick={() => {
                        setEditingId(a._id);
                        setType(a.type);
                        setTitle(a.title);
                        setBodyText(a.body ?? "");
                        setAudience(a.audience);
                        if (a.schoolClass) setSchoolClass(a.schoolClass);
                        setAttachments(a.attachments ?? []);
                      }}
                    >
                      <Edit3 size={13} />
                    </button>
                    <button type="button" className="btn-danger-soft" style={{ padding: "0.25rem 0.5rem" }} onClick={() => remove(a._id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <strong style={{ display: "block", color: "var(--navy)", marginBottom: "0.25rem" }}>{a.title}</strong>
                {a.body && <p style={{ margin: "0 0 0.35rem", fontSize: "0.84rem", color: "var(--ink-2)" }}>{a.body}</p>}
                <small style={{ color: "var(--muted)" }}>{formatDate(a.publishAt, lang)}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminMediaSection() {
  const { lang, t } = useLanguage();
  const confirm = useConfirm();
  const [albums, setAlbums] = useState<{ _id: string; title: string; section?: string; date: string; mediaCount?: number }[]>([]);
  const [media, setMedia] = useState<{ _id: string; kind: "image" | "video" | "document"; title?: string; section?: string; url: string; createdAt: string }[]>([]);

  const [albTitle, setAlbTitle] = useState("");
  const [albSection, setAlbSection] = useState("");
  const [albDate, setAlbDate] = useState("");

  const [medAlbum, setMedAlbum] = useState("");
  const [medKind, setMedKind] = useState<"image" | "video" | "document">("image");
  const [medTitle, setMedTitle] = useState("");
  const [medSection, setMedSection] = useState("");
  const [medUrl, setMedUrl] = useState("");
  const [medKey, setMedKey] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [aRes, mRes] = await Promise.all([
        apiFetch<{ items: typeof albums }>("/api/albums"),
        apiFetch<{ items: typeof media }>("/api/media?limit=60"),
      ]);
      setAlbums(aRes.items || []);
      setMedia(mRes.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }, [t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  async function createAlbum(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/albums", {
        method: "POST",
        body: JSON.stringify({
          title: albTitle,
          ...(albSection && { section: albSection }),
          ...(albDate && { date: albDate }),
        }),
      });
      setAlbTitle("");
      setAlbSection("");
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function createMedia(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/media", {
        method: "POST",
        body: JSON.stringify({
          ...(medAlbum && { album: medAlbum }),
          kind: medKind,
          ...(medTitle && { title: medTitle }),
          ...(medSection && { section: medSection }),
          url: medUrl,
          ...(medKey && { storageKey: medKey }),
        }),
      });
      setMedTitle("");
      setMedUrl("");
      setMedKey("");
      setSuccess(t.common.successSaved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  async function deleteAlbum(id: string) {
    if (!(await confirm(t.common.confirmDelete))) return;
    await apiFetch(`/api/albums/${id}`, { method: "DELETE" });
    await load();
  }

  async function deleteMedia(id: string) {
    if (!(await confirm(t.common.confirmDelete))) return;
    await apiFetch(`/api/media/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.25rem" }}>
        <div className="panel-card">
          <h2 className="panel-title" style={{ marginBottom: "0.9rem" }}>{t.admin.media.createAlbum}</h2>
          <form onSubmit={createAlbum}>
            <div className="form-field">
              <label className="form-label">{t.admin.media.albumTitle}</label>
              <input type="text" required className="form-input" value={albTitle} onChange={(e) => setAlbTitle(e.target.value)} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="form-field">
                <label className="form-label">{t.admin.media.section}</label>
                <input type="text" className="form-input" value={albSection} onChange={(e) => setAlbSection(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">{t.common.date}</label>
                <input type="date" className="form-input" value={albDate} onChange={(e) => setAlbDate(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn-pill-blue"><Plus size={15} /> {t.admin.media.createAlbum}</button>
          </form>

          <div style={{ display: "grid", gap: "0.55rem", marginTop: "1.2rem" }}>
            {albums.map((a) => (
              <div key={a._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.6rem 0.8rem", borderRadius: 12, background: "var(--paper-soft)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <FolderOpen size={16} color="#0a2259" />
                  <div>
                    <strong style={{ fontSize: "0.86rem" }}>{a.title}</strong>
                    <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>{a.section} · {formatDate(a.date, lang)} ({a.mediaCount ?? 0})</div>
                  </div>
                </div>
                <button type="button" className="btn-danger-soft" style={{ padding: "0.25rem 0.5rem" }} onClick={() => deleteAlbum(a._id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-card">
          <h2 className="panel-title" style={{ marginBottom: "0.9rem" }}>{t.admin.media.uploadMedia}</h2>
          <form onSubmit={createMedia}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="form-field">
                <label className="form-label">{t.admin.media.kind}</label>
                <Select className="form-select" value={medKind} onChange={(e) => setMedKind(e.target.value as typeof medKind)}>
                  <option value="image">{t.admin.media.image}</option>
                  <option value="video">{t.admin.media.video}</option>
                  <option value="document">{t.admin.media.document}</option>
                </Select>
              </div>
              <div className="form-field">
                <label className="form-label">{t.parent.albumsTitle}</label>
                <Select className="form-select" value={medAlbum} onChange={(e) => setMedAlbum(e.target.value)}>
                  <option value="">{t.common.all}</option>
                  {albums.map((a) => (
                    <option key={a._id} value={a._id}>{a.title}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="form-field">
                <label className="form-label">{t.admin.media.mediaTitle}</label>
                <input type="text" className="form-input" value={medTitle} onChange={(e) => setMedTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">{t.admin.media.section}</label>
                <input type="text" className="form-input" value={medSection} onChange={(e) => setMedSection(e.target.value)} />
              </div>
            </div>
            <div className="form-field">
              <FileUploader
                kind={medKind}
                onUploaded={(res) => {
                  setMedUrl(res.url);
                  setMedKey(res.key);
                  if (!medTitle) setMedTitle(res.originalName);
                }}
              />
            </div>
            <div className="form-field">
              <label className="form-label">{t.common.orPasteUrl}</label>
              <input type="text" required className="form-input" value={medUrl} onChange={(e) => setMedUrl(e.target.value)} />
            </div>
            <button type="submit" className="btn-pill-blue"><Plus size={15} /> {t.common.save}</button>
          </form>
        </div>
      </div>

      <div className="panel-card">
        <h3 className="panel-title" style={{ marginBottom: "1rem" }}>{t.parent.allMediaTitle}</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "1rem" }}>
          {media.map((m) => (
            <div key={m._id} style={{ border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden" }}>
              <div style={{ height: 150, background: "var(--paper-soft)", display: "grid", placeItems: "center" }}>
                {m.kind === "image" && <img src={m.url} alt={m.title || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                {m.kind === "video" && <video src={m.url} controls style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                {m.kind === "document" && <a href={m.url} target="_blank" rel="noreferrer" className="btn-outline">{t.common.download}</a>}
              </div>
              <div style={{ padding: "0.7rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "0.82rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {m.title || m.kind}
                  </div>
                  <small style={{ color: "var(--muted)" }}>{formatDate(m.createdAt, lang)}</small>
                </div>
                <button type="button" className="btn-danger-soft" style={{ padding: "0.25rem 0.5rem" }} onClick={() => deleteMedia(m._id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsSection() {
  const { t } = useLanguage();
  const [schoolName, setSchoolName] = useState("");
  const [schoolNameEn, setSchoolNameEn] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#1d4ed8");
  const [academicYear, setAcademicYear] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ settings: Record<string, string> }>("/api/admin/settings")
      .then((res) => {
        const s = res.settings || {};
        setSchoolName(s.schoolName || "");
        setSchoolNameEn(s.schoolNameEn || "");
        setLogoUrl(s.logoUrl || "");
        setPrimaryColor(s.primaryColor || "#1d4ed8");
        setAcademicYear(s.academicYear || "");
        setPhone(s.phone || "");
        setAddress(s.address || "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : t.common.errorGeneric));
  }, [t.common.errorGeneric]);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          schoolName,
          schoolNameEn,
          logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
          primaryColor,
          academicYear,
          phone,
          address,
        }),
      });
      setSuccess(t.common.successSaved);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  }

  return (
    <div className="panel-card" style={{ maxWidth: 680 }}>
      <h2 className="panel-title" style={{ marginBottom: "1rem" }}>{t.admin.nav.settings}</h2>
      {error && <div className="alert-box alert-box--error">{error}</div>}
      {success && <div className="alert-box alert-box--success">{success}</div>}

      <form onSubmit={saveSettings}>
        <div className="form-field">
          <label className="form-label">{t.admin.settings.schoolNameAr}</label>
          <input type="text" required className="form-input" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">{t.admin.settings.schoolNameEn}</label>
          <input type="text" required className="form-input" value={schoolNameEn} onChange={(e) => setSchoolNameEn(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">{t.admin.settings.logoUrl}</label>
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.5rem" }}>
            <FileUploader kind="image" accept="image/*" onUploaded={(res) => setLogoUrl(res.url)} />
            {logoUrl && <img src={logoUrl} alt="School Logo" width={42} height={42} style={{ borderRadius: 10, objectFit: "cover" }} />}
          </div>
          <input type="text" className="form-input" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <div className="form-field">
            <label className="form-label">{t.admin.settings.primaryColor}</label>
            <input type="color" className="form-input" style={{ height: 44, padding: 4 }} value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">{t.admin.settings.academicYear}</label>
            <input type="text" className="form-input" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
          </div>
        </div>
        <div className="form-field">
          <label className="form-label">{t.admin.settings.phone}</label>
          <input type="text" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">{t.admin.settings.address}</label>
          <input type="text" className="form-input" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <button type="submit" className="btn-pill-blue">{t.common.save}</button>
      </form>
    </div>
  );
}