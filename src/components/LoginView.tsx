// LoginView.tsx  (استبدال) — بيطلب لوكيشن الجهاز (GPS) + بيانات الجهاز قبل الدخول
// + بيانات التواصل والعام الدراسي بيتقروا من إعدادات المدرسة (عربي / إنجليزي حسب اللغة)
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { ApiError, portalPathForRole } from "@/lib/api";
import { collectClientContext } from "@/lib/clientContext";
import { beginLoading, pulseLoading, updateLoadingLabel } from "@/lib/loadingBus";
import type { PublicSchoolInfo } from "@/lib/school";
import { schoolAddress, schoolPhones, telHref } from "@/lib/schoolContact";
import { SchoolCrest } from "./SchoolCrest";
import { GlobalDashboardLoader, NotebookLoader, NotebookMiniPencilSvg } from "./shared/NotebookLoader";

/* Same limits as the backend zod schema in /api/auth/login */
const USERNAME_MAX = 100;
const PASSWORD_MAX = 200;

type FieldErrors = { username?: string; password?: string };

function validate(username: string, password: string, lang: "ar" | "en"): FieldErrors {
  const ar = lang === "ar";
  const errors: FieldErrors = {};
  const u = username.trim();

  if (!u) {
    errors.username = ar ? "اكتب اسم المستخدم" : "Please enter your username";
  } else if (u.length > USERNAME_MAX) {
    errors.username = ar
      ? `اسم المستخدم لازم ميزيدش عن ${USERNAME_MAX} حرف`
      : `Username must be at most ${USERNAME_MAX} characters`;
  }

  if (!password) {
    errors.password = ar ? "اكتب كلمة المرور" : "Please enter your password";
  } else if (password.length > PASSWORD_MAX) {
    errors.password = ar
      ? `كلمة المرور لازم ميزيدش عن ${PASSWORD_MAX} حرف`
      : `Password must be at most ${PASSWORD_MAX} characters`;
  }

  return errors;
}

/**
 * بيجمع لوكيشن الجهاز + الموديل ويحطهم في كوكي قصير (60 ثانية) على مسار اللوجين بس،
 * والسيرفر بيقراه ويمسحه. أي فشل (رفض الإذن مثلاً) مش بيمنع الدخول.
 */
async function attachClientContext() {
  try {
    const ctx = await collectClientContext();
    const value = encodeURIComponent(JSON.stringify(ctx));
    if (value.length > 1500) return;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `cc=${value}; Path=/api/auth/login; Max-Age=60; SameSite=Lax${secure}`;
  } catch {
    /* اللوجين يكمّل من غير بيانات الجهاز */
  }
}

export function LoginView({ school }: { school: PublicSchoolInfo }) {
  const router = useRouter();
  const { lang, dir, setLang, resala: t, t: portalT } = useLanguage();
  const { user, loading: authLoading, login, logout } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState<{ username: boolean; password: boolean }>({
    username: false,
    password: false,
  });

  const displayName = lang === "ar" ? school.schoolName : school.schoolNameEn;
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const BackArrow = lang === "ar" ? ArrowRight : ArrowLeft;

  // العام الدراسي من إعدادات المدرسة بس، من غير قيمة ثابتة
  const academicYear = school.academicYear?.trim();
  const yearLabel = lang === "ar" ? "العام الدراسي" : "Academic Year";

  // بيانات التواصل (من إعدادات المدرسة)
  const contactAddress = schoolAddress(school, lang);
  const contactPhones = schoolPhones(school);
  const contactEmail = school.email?.trim();
  const hasContact = !!(contactAddress || contactPhones.length || contactEmail);

  const fieldErrors = validate(username, password, lang);
  const usernameError = touched.username ? fieldErrors.username : undefined;
  const passwordError = touched.password ? fieldErrors.password : undefined;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const errs = validate(username, password, lang);
    if (errs.username || errs.password) {
      setTouched({ username: true, password: true });
      return;
    }

    setSubmitting(true);
    const stopLoader = beginLoading(
      "action",
      lang === "ar" ? "جاري تحديد الموقع للأمان..." : "Verifying device location..."
    );
    try {
      // لازم يتنفذ جوه الـ submit مباشرة عشان Safari على الآيفون يعرض طلب إذن الموقع
      setLocating(true);
      await attachClientContext();
      setLocating(false);

      updateLoadingLabel(lang === "ar" ? "جاري تسجيل الدخول..." : "Signing you in...");
      const signedIn = await login(username, password);
      setPassword("");
      pulseLoading(
        "fetch",
        lang === "ar" ? "تم الدخول! جاري فتح البوابة..." : "Signed in! Opening portal...",
        1200
      );
      router.push(portalPathForRole(signedIn.role));
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "BAD_CREDENTIALS") {
          // رسالة موحدة ومترجمة لأي بيانات دخول غلط (يوزر مش موجود / باسورد غلط / حساب مقفول)
          setError(portalT.login.badCredentials);
        } else if (err.code === "DEVICE_MISMATCH") {
          setError(lang === "ar" ? "الحساب ده مرتبط بجهاز تاني." : "This account is linked to another device.");
        } else {
          setError(err.message);
        }
      } else {
        setError(lang === "ar" ? "تعذر الاتصال بالسيرفر" : "Could not connect to server");
      }
    } finally {
      stopLoader();
      setLocating(false);
      setSubmitting(false);
    }
  }

  const submitLabel = locating
    ? lang === "ar" ? "جاري تحديد الموقع..." : "Getting your location..."
    : submitting
      ? t.login.submitting
      : t.login.submit;

  return (
    <main className="lp lp-login" dir={dir}>
      <GlobalDashboardLoader />
      {/* top bar */}
      <header className="lp-wrap lp-lg-top">
        <Link href="/" className="lp-brand">
          <SchoolCrest school={school} />
          <span>
            <strong>{displayName}</strong>
            {academicYear && (
              <small>
                {yearLabel} <bdi dir="ltr">{academicYear}</bdi>
              </small>
            )}
          </span>
        </Link>

        <div className="lp-nav-right">
          <button
            type="button"
            className="lp-lang"
            onClick={() => setLang(lang === "ar" ? "en" : "ar")}
            aria-label="Switch language"
          >
            <span className={lang === "ar" ? "on" : ""}>AR</span>
            <span className={lang === "en" ? "on" : ""}>EN</span>
          </button>
          <Link href="/" className="lp-lg-back">
            <BackArrow size={15} /> {t.login.backCampus}
          </Link>
        </div>
      </header>

      <div className="lp-wrap lp-lg-grid">
        {/* LEFT: copy + security note pinned like a kraft tag */}
        <section className="lp-lg-copy">
          <span className="lp-eyebrow">{t.login.eyebrow}</span>
          <h1>
            {t.login.titleLine1}
            <br />
            <mark className="lp-mark">{t.login.titleLine2}</mark>
          </h1>
          <p>{t.login.subtitle}</p>

          <div className="lp-lg-note">
            <span className="lp-pin" aria-hidden="true" />
            <span className="lp-lg-note-ico" aria-hidden="true">
              <ShieldCheck size={22} />
            </span>
            <div>
              <strong>{t.login.securityTitle}</strong>
              <span>{t.login.securityDesc}</span>
            </div>
          </div>

          {hasContact && (
            <div className="lp-lg-contact">
              <strong>{lang === "ar" ? "للتواصل مع المدرسة" : "Contact the school"}</strong>
              <ul>
                {contactAddress && (
                  <li>
                    <MapPin size={16} aria-hidden="true" />
                    <span dir="auto">{contactAddress}</span>
                  </li>
                )}
                {contactPhones.length > 0 && (
                  <li>
                    <Phone size={16} aria-hidden="true" />
                    <span>
                      {contactPhones.map((p, i) => (
                        <span key={p}>
                          {i > 0 && <span aria-hidden="true"> · </span>}
                          <a href={telHref(p)} dir="ltr">
                            {p}
                          </a>
                        </span>
                      ))}
                    </span>
                  </li>
                )}
                {contactEmail && (
                  <li>
                    <Mail size={16} aria-hidden="true" />
                    <a href={`mailto:${contactEmail}`} dir="ltr">
                      {contactEmail}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}

          <svg className="lp-lg-pencil" viewBox="0 0 220 28" aria-hidden="true">
            <rect x="22" y="4" width="150" height="20" fill="#ffc83d" />
            <rect x="22" y="9" width="150" height="3" fill="#e5a50f" />
            <path d="M172 4l36 10-36 10z" fill="#f1d2a6" />
            <path d="M200 11.5l8 2.5-8 2.5z" fill="#0a2259" />
            <rect x="6" y="4" width="16" height="20" rx="3" fill="#ef6a5a" />
            <rect x="20" y="4" width="4" height="20" fill="#c9c9c9" />
          </svg>
        </section>

        {/* RIGHT: the hall pass */}
        <section className="lp-lg-side">
          <div className="lp-lg-card">
            <span className="lp-lg-lanyard" aria-hidden="true" />
            <span className="lp-lg-hole" aria-hidden="true" />

            <div className="lp-lg-head">
              <div>
                <h2>{t.login.cardTitle}</h2>
                <p>{t.login.cardSub}</p>
              </div>
            </div>

            {authLoading ? (
              <div className="lp-lg-loading">
                <NotebookLoader
                  variant="card"
                  label={lang === "ar" ? "جاري التحقق من الجلسة..." : "Checking your session..."}
                  sublabel={lang === "ar" ? "لحظات وتظهر بطاقة الدخول" : "Preparing your hall pass"}
                />
              </div>
            ) : user ? (
              <div className="lp-lg-done">
                <span className="lp-approved">✓ {t.login.successTitle}</span>
                <h3>{user.name}</h3>
                <p>
                  <strong>{t.login.successUsername}:</strong> <span dir="ltr">{user.username}</span>
                </p>
                <p>
                  <strong>{t.login.successRole}:</strong> {t.login.roleNames[user.role] ?? user.role}
                </p>
                <p className="lp-lg-done-body">{t.login.successBody}</p>

                <div className="lp-lg-actions">
                  <Link
                    href={portalPathForRole(user.role)}
                    className="lp-btn lp-btn-lg lp-btn-block"
                    onClick={() =>
                      pulseLoading("fetch", lang === "ar" ? "جاري فتح البوابة..." : "Opening portal...", 1100)
                    }
                  >
                    {portalT.login.goToPortal} <Arrow size={18} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const stop = beginLoading("action", lang === "ar" ? "جاري تسجيل الخروج..." : "Signing out...");
                      void logout().finally(stop);
                    }}
                    className="lp-lg-ghost"
                  >
                    {t.login.logout}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                {error && (
                  <div className="lp-lg-error" role="alert">
                    {error}
                  </div>
                )}

                <div className={`lp-lg-field ${usernameError ? "has-error" : ""}`}>
                  <label htmlFor="username">{t.login.usernameLabel}</label>
                  <div className="lp-lg-input">
                    <span className="lp-lg-ico" aria-hidden="true">
                      <UserCheck size={17} />
                    </span>
                    <input
                      id="username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      maxLength={USERNAME_MAX}
                      placeholder={t.login.usernamePlaceholder}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      onBlur={() => setTouched((s) => ({ ...s, username: true }))}
                      aria-required="true"
                      aria-invalid={!!usernameError}
                      aria-describedby={usernameError ? "username-err" : undefined}
                    />
                  </div>
                  {usernameError && (
                    <small id="username-err" className="lp-lg-field-err" role="alert">
                      {usernameError}
                    </small>
                  )}
                </div>

                <div className={`lp-lg-field ${passwordError ? "has-error" : ""}`}>
                  <label htmlFor="password">{t.login.passwordLabel}</label>
                  <div className="lp-lg-input">
                    <span className="lp-lg-ico" aria-hidden="true">
                      <Lock size={17} />
                    </span>
                    <input
                      id="password"
                      name="password"
                      type={showPwd ? "text" : "password"}
                      autoComplete="current-password"
                      maxLength={PASSWORD_MAX}
                      placeholder={t.login.passwordPlaceholder}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onBlur={() => setTouched((s) => ({ ...s, password: true }))}
                      aria-required="true"
                      aria-invalid={!!passwordError}
                      aria-describedby={passwordError ? "password-err" : undefined}
                    />
                    <button
                      type="button"
                      className="lp-lg-eye"
                      onClick={() => setShowPwd((s) => !s)}
                      aria-label={showPwd ? "Hide password" : "Show password"}
                    >
                      {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  {passwordError && (
                    <small id="password-err" className="lp-lg-field-err" role="alert">
                      {passwordError}
                    </small>
                  )}
                </div>

                <button type="submit" disabled={submitting} className="lp-btn lp-btn-lg lp-btn-block">
                  <span>{submitLabel}</span>
                  {submitting ? <NotebookMiniPencilSvg size={24} /> : <Arrow size={18} />}
                </button>

                <p className="lp-lg-helper">{t.login.helperNote}</p>
                <p className="lp-lg-helper">
                  {lang === "ar"
                    ? "هيطلب منك المتصفح إذن الموقع. بنسجّله لأمان الحساب فقط، ولو رفضت تقدر تدخل عادي."
                    : "Your browser will ask for location permission. It is recorded for account security only. You can still sign in if you decline."}
                </p>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}