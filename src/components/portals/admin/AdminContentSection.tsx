// admin/AdminContentSection.tsx  (استبدال كامل) — فيه الإعدادات بس
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { FileUploader } from "@/components/shared/FileUploader";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { ColorField, TextField } from "@/components/shared/Fields";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

export function AdminSettingsSection({ onSaved }: { onSaved?: (school: PublicSchoolInfo) => void }) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const ar = lang === "ar";
  const confirm = useConfirm();
  const [schoolName, setSchoolName] = useState("");
  const [schoolNameEn, setSchoolNameEn] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#1d4ed8");
  const [academicYear, setAcademicYear] = useState("");
  const [phone, setPhone] = useState("");
  const [phone2, setPhone2] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [addressEn, setAddressEn] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ settings: Record<string, string> }>("/api/admin/settings", {
      loadingLabel: ar ? "جاري تحميل إعدادات المدرسة..." : "Loading school settings...",
    })
      .then((res) => {
        const s = res.settings || {};
        setSchoolName(s.schoolName || "");
        setSchoolNameEn(s.schoolNameEn || "");
        setLogoUrl(s.logoUrl || "");
        setPrimaryColor(s.primaryColor || "#1d4ed8");
        setAcademicYear(s.academicYear || "");
        setPhone(s.phone || "");
        setPhone2(s.phone2 || "");
        setEmail(s.email || "");
        setAddress(s.address || "");
        setAddressEn(s.addressEn || "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : t.common.errorGeneric))
      .finally(() => setLoading(false));
  }, [t.common.errorGeneric, ar]);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{ settings: PublicSchoolInfo }>("/api/admin/settings", {
        method: "PATCH",
        loadingLabel: ar ? "جاري حفظ إعدادات المدرسة..." : "Saving school settings...",
        body: JSON.stringify({
          schoolName,
          schoolNameEn,
          logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
          primaryColor,
          academicYear,
          phone: phone.trim(),
          phone2: phone2.trim(),
          email: email.trim(),
          address: address.trim(),
          addressEn: addressEn.trim(),
        }),
      });
      if (res.settings) onSaved?.(res.settings);
      router.refresh();
      setSuccess(t.common.successSaved);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSaving(false);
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
      const res = await apiFetch<{ settings: PublicSchoolInfo }>("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ logoUrl: null }),
      });
      setLogoUrl("");
      if (res.settings) onSaved?.({ ...res.settings, logoUrl: undefined });
      router.refresh();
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
      {loading && <NotebookLoader variant="inline" label={ar ? "جاري تحميل الإعدادات..." : "Loading settings..."} />}

      <form onSubmit={saveSettings}>
        <div className="form-field">
          <label className="form-label" htmlFor="st-name">{t.admin.settings.schoolNameAr}</label>
          <TextField id="st-name" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="st-name-en">{t.admin.settings.schoolNameEn}</label>
          <TextField id="st-name-en" required dir="ltr" value={schoolNameEn} onChange={(e) => setSchoolNameEn(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="st-logo">{t.admin.settings.logoUrl}</label>
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.5rem" }}>
            <FileUploader kind="image" accept="image/*" value={[]} onUploaded={(res) => setLogoUrl(res.url)} />
            {logoUrl && (
              <img
                src={logoUrl}
                alt="School Logo"
                width={48}
                height={48}
                style={{ borderRadius: 10, objectFit: "contain", border: "1px solid var(--line)", background: "#fff", padding: 2 }}
              />
            )}
            {logoUrl && (
              <button type="button" className="btn-danger-soft" onClick={removeLogo}>
                <Trash2 size={14} /> {ar ? "حذف اللوجو" : "Remove logo"}
              </button>
            )}
          </div>
          <TextField id="st-logo" dir="ltr" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <div className="form-field">
            <label className="form-label" htmlFor="st-color">{t.admin.settings.primaryColor}</label>
            <ColorField id="st-color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="st-year">{t.admin.settings.academicYear}</label>
            <TextField id="st-year" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
          </div>
        </div>

        {/* بيانات التواصل: بتظهر في الـ Landing (الفوتر) وصفحة الدخول */}
        <h3 className="panel-title" style={{ margin: "0.5rem 0 0.25rem", fontSize: "1rem" }}>
          {t.admin.settings.contactTitle}
        </h3>
        <p style={{ margin: "0 0 0.85rem", fontSize: "0.8rem", color: "var(--muted)" }}>
          {t.admin.settings.contactHint}
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: "0.75rem" }}>
          <div className="form-field">
            <label className="form-label" htmlFor="st-phone">{t.admin.settings.phone}</label>
            <TextField id="st-phone" type="tel" inputMode="tel" dir="ltr" placeholder="+201000355323" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="st-phone2">{t.admin.settings.phone2}</label>
            <TextField id="st-phone2" type="tel" inputMode="tel" dir="ltr" placeholder="033089777" maxLength={30} value={phone2} onChange={(e) => setPhone2(e.target.value)} />
          </div>
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="st-email">{t.admin.settings.email}</label>
          <TextField id="st-email" type="email" dir="ltr" placeholder="school@example.com" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="st-addr">{t.admin.settings.address}</label>
          <TextField id="st-addr" maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="st-addr-en">{t.admin.settings.addressEn}</label>
          <TextField id="st-addr-en" dir="ltr" maxLength={300} value={addressEn} onChange={(e) => setAddressEn(e.target.value)} />
        </div>

        <button type="submit" className="btn-pill-blue" disabled={saving}>
          {saving ? <NotebookLoader variant="compact" label={t.common.saving} /> : t.common.save}
        </button>
      </form>
    </div>
  );
}