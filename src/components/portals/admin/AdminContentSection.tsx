// admin/AdminContentSection.tsx  (استبدال كامل) — فيه الإعدادات بس
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { FileUploader } from "@/components/shared/FileUploader";
import { useConfirm } from "@/components/shared/ConfirmDialog";

export function AdminSettingsSection() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const confirm = useConfirm();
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

  // حذف اللوجو فوراً (من غير ما تحتاج تدوس حفظ)، وباقي الحقول متتأثرش
  async function removeLogo() {
    const ok = await confirm({
      message: ar ? "هتحذف لوجو المدرسة. متأكد؟" : "Remove the school logo?",
      subject: ar ? "لوجو المدرسة" : "School logo",
    });
    if (!ok) return;
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ logoUrl: null }),
      });
      setLogoUrl("");
      setSuccess(ar ? "تم حذف اللوجو." : "Logo removed.");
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
            {logoUrl && (
              <button type="button" className="btn-danger-soft" onClick={removeLogo}>
                <Trash2 size={14} /> {ar ? "حذف اللوجو" : "Remove logo"}
              </button>
            )}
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