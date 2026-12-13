// components/shared/PortalShell.tsx
// 1) تسجيل الخروج بيعمل reload كامل لصفحة /login فالحالة القديمة (user) بتتمسح خالص
// 2) رسالة الجهاز: "الحساب ده مرتبط بجهاز تاني." فقط (عربي / إنجليزي)
// 3) الجداول بتتحول لكروت على الموبايل، والقايمة الجانبية بتقفل بـ Escape وبتمنع سكرول الخلفية
"use client";

import { useEffect, useState, useCallback, type ReactNode, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, KeyRound, LogOut, Menu, ShieldAlert, X, CheckCheck, Home, Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, ApiError, formatDateTime, portalPathForRole, type AuthSessionUser } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import type { Role } from "@/lib/roles";
import { SchoolCrest } from "@/components/SchoolCrest";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ConfirmProvider } from "@/components/shared/ConfirmDialog";
import { ResponsiveTables } from "@/components/shared/ResponsiveTables";

/* Same limits as the backend zod schema in /api/auth/change-password */
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

type PwdErrors = { current?: string; next?: string; confirm?: string };

export interface PortalNavItem {
  id: string;
  label: string;
  icon: ReactNode;
}

interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  readAt?: string | null;
  createdAt: string;
}

interface PortalShellProps {
  allowedRoles: Role[];
  school: PublicSchoolInfo;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  children: (user: AuthSessionUser) => ReactNode;
}

export function PortalShell({ allowedRoles, school, navItems, activeTab, onTabChange, children }: PortalShellProps) {
  const { lang, dir, t } = useLanguage();
  const router = useRouter();
  const ar = lang === "ar";

  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<{ code?: string; message: string } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Change password modal
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [pwdTouched, setPwdTouched] = useState({ current: false, next: false, confirm: false });
  const [pwdServerErr, setPwdServerErr] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>("/api/notifications");
      setNotifications(data.items || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore notification fetch errors silently
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<{ user: AuthSessionUser }>("/api/auth/me");
        if (!active) return;
        setUser(data.user);
        if (!allowedRoles.includes(data.user.role)) {
          router.replace(portalPathForRole(data.user.role));
          return;
        }
        loadNotifications();
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError) {
          setAuthError({ code: err.code, message: err.message });
        } else {
          setAuthError({ message: t.portalShell.unauthorizedDesc });
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [allowedRoles, router, loadNotifications, t.portalShell.unauthorizedDesc]);

  // القايمة الجانبية على الموبايل: Escape يقفلها، والخلفية ما تسكرولش، وتتقفل لو الشاشة كبرت
  useEffect(() => {
    if (!sidebarOpen) return;
    const desktop = window.matchMedia("(min-width: 961px)");
    const close = () => setSidebarOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", close);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", close);
    };
  }, [sidebarOpen]);

  const closePwd = useCallback(() => {
    setPwdOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPwd(false);
    setPwdTouched({ current: false, next: false, confirm: false });
    setPwdServerErr(null);
    setPwdError(null);
    setPwdSuccess(false);
  }, []);

  function openPwd() {
    closePwd();
    setSidebarOpen(false);
    setPwdOpen(true);
  }

  useEffect(() => {
    if (!pwdOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePwd();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pwdOpen, closePwd]);

  async function markAllRead() {
    try {
      await apiFetch("/api/notifications/read", { method: "POST", body: JSON.stringify({}) });
      await loadNotifications();
    } catch {
      // ignore
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include", cache: "no-store" });
    } catch {
      // even if the request fails we still leave the portal
    }
    // Full page load: wipes every in-memory state (auth context, router cache, portal state),
    // so the login page never shows a stale "go to portal" card after signing out.
    window.location.replace("/login");
  }

  function validatePwd(cur: string, next: string, conf: string): PwdErrors {
    const errs: PwdErrors = {};

    if (!cur) errs.current = ar ? "اكتب كلمة المرور الحالية" : "Please enter your current password";
    else if (cur.length > PASSWORD_MAX) errs.current = ar ? "كلمة المرور طويلة جداً" : "Password is too long";

    if (!next) errs.next = ar ? "اكتب كلمة المرور الجديدة" : "Please enter a new password";
    else if (next.length < PASSWORD_MIN)
      errs.next = ar
        ? `كلمة المرور الجديدة لازم تكون ${PASSWORD_MIN} أحرف على الأقل`
        : `New password must be at least ${PASSWORD_MIN} characters`;
    else if (next.length > PASSWORD_MAX)
      errs.next = ar
        ? `كلمة المرور طويلة جداً (${PASSWORD_MAX} حرف كحد أقصى)`
        : `Password is too long (${PASSWORD_MAX} characters max)`;
    else if (cur && next === cur)
      errs.next = ar ? "كلمة المرور الجديدة لازم تختلف عن الحالية" : "New password must be different from the current one";

    if (!conf) errs.confirm = ar ? "أكّد كلمة المرور الجديدة" : "Please confirm the new password";
    else if (conf !== next) errs.confirm = t.portalShell.passwordMismatch;

    return errs;
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (pwdSaving) return;
    setPwdError(null);
    setPwdServerErr(null);
    setPwdSuccess(false);

    const errs = validatePwd(currentPassword, newPassword, confirmPassword);
    if (errs.current || errs.next || errs.confirm) {
      setPwdTouched({ current: true, next: true, confirm: true });
      return;
    }

    setPwdSaving(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPwdSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPwd(false);
      setPwdTouched({ current: false, next: false, confirm: false });
    } catch (err) {
      if (err instanceof ApiError && err.code === "WRONG_PASSWORD") {
        setPwdServerErr(ar ? "كلمة المرور الحالية غير صحيحة" : "Current password is incorrect");
        setPwdTouched((s) => ({ ...s, current: true }));
      } else {
        setPwdError(err instanceof Error ? err.message : t.common.errorGeneric);
      }
    } finally {
      setPwdSaving(false);
    }
  }

  const pwdErrs = validatePwd(currentPassword, newPassword, confirmPassword);
  const curErr = pwdTouched.current ? pwdServerErr ?? pwdErrs.current : undefined;
  const nextErr = pwdTouched.next ? pwdErrs.next : undefined;
  const confErr = pwdTouched.confirm ? pwdErrs.confirm : undefined;

  const schoolName = ar ? school.schoolName : school.schoolNameEn;

  if (authLoading) {
    return (
      <div dir={dir} className="auth-screen">
        <div className="auth-pass auth-pass--loading" role="status" aria-live="polite">
          <span className="auth-lanyard" aria-hidden="true" />
          <span className="auth-hole" aria-hidden="true" />
          <span className="auth-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <p className="auth-desc">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  if (authError || !user) {
    const isDeviceMismatch = authError?.code === "DEVICE_MISMATCH";
    return (
      <div dir={dir} className="auth-screen">
        <div className="auth-pass" role="alert">
          <span className="auth-lanyard" aria-hidden="true" />
          <span className="auth-hole" aria-hidden="true" />
          <div className="auth-ico" aria-hidden="true">
            <ShieldAlert size={28} />
          </div>
          {isDeviceMismatch ? (
            <p className="auth-desc">{ar ? "الحساب ده مرتبط بجهاز تاني." : "This account is linked to another device."}</p>
          ) : (
            <>
              <h2 className="auth-title">{t.portalShell.unauthorizedTitle}</h2>
              <p className="auth-desc">{authError?.message || t.portalShell.unauthorizedDesc}</p>
            </>
          )}
          <div className="auth-actions">
            <Link href="/login" className="btn-pill-blue">{t.portalShell.backToLogin}</Link>
            <Link href="/" className="btn-outline">{t.login.backToCampus}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div dir={dir} className="auth-screen">
        <div className="auth-pass auth-pass--loading" role="status">
          <span className="auth-lanyard" aria-hidden="true" />
          <span className="auth-hole" aria-hidden="true" />
          <p className="auth-desc">{t.portalShell.wrongRoleRedirect}</p>
        </div>
      </div>
    );
  }

  const activeNavLabel = navItems.find((item) => item.id === activeTab)?.label ?? "";

  const eyeBtnStyle = {
    position: "absolute",
    insetInlineEnd: 6,
    top: "50%",
    transform: "translateY(-50%)",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    color: "var(--muted)",
    display: "grid",
    placeItems: "center",
    padding: 8,
  } as const;

  return (
    <div className="portal-layout" dir={dir}>
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(6, 24, 71, 0.45)", zIndex: 40 }}
        />
      )}

      {/* Sidebar */}
      <aside id="portal-sidebar" className={`portal-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="portal-brand">
          <SchoolCrest school={school} size={42} variant="glass" />
          <div className="portal-brand-text">
            <strong>{schoolName}</strong>
            <small>{school.academicYear || "2026 - 2027"}</small>
          </div>
        </div>

        <div className="portal-user-card">
          <span className="portal-user-avatar" aria-hidden="true">{Array.from(user.name)[0]}</span>
          <div className="portal-user-info">
            <b className="portal-user-name">{user.name}</b>
            <span className="portal-user-role">{t.common.roleLabels[user.role] ?? user.role}</span>
          </div>
        </div>

        <nav className="portal-nav-list" aria-label="Portal Navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`portal-nav-item ${activeTab === item.id ? "is-active" : ""}`}
              aria-current={activeTab === item.id ? "page" : undefined}
              onClick={() => {
                onTabChange(item.id);
                setSidebarOpen(false);
                window.scrollTo({ top: 0 });
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="portal-sidebar-footer">
          <Link href="/" className="portal-nav-item">
            <Home size={18} />
            <span>{t.login.backToCampus}</span>
          </Link>
          <button type="button" className="portal-nav-item" onClick={openPwd}>
            <KeyRound size={18} />
            <span>{t.portalShell.changePassword}</span>
          </button>
          <button type="button" className="portal-nav-item" onClick={handleLogout} disabled={loggingOut}>
            <LogOut size={18} />
            <span>{t.portalShell.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Canvas */}
      <div className="portal-main">
        <header className="portal-topbar no-print">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
            <button
              type="button"
              className="mobile-sidebar-toggle"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Menu"
              aria-expanded={sidebarOpen}
              aria-controls="portal-sidebar"
            >
              <Menu size={20} />
            </button>
            <h1 key={activeTab} className="portal-page-title">
              <mark className="lp-mark">{activeNavLabel}</mark>
            </h1>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", position: "relative", flex: "none" }}>
            <LanguageToggle />

            {/* Notifications Bell */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: "0.48rem 0.7rem", borderRadius: "999px", position: "relative" }}
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={t.portalShell.notifications}
                aria-expanded={notifOpen}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: -4,
                      insetInlineEnd: -4,
                      minWidth: 18,
                      height: 18,
                      borderRadius: "999px",
                      background: "#dc2626",
                      color: "#fff",
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      display: "grid",
                      placeItems: "center",
                      paddingInline: 4,
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.65rem" }}>
                    <strong style={{ fontSize: "0.9rem", color: "var(--navy)" }}>{t.portalShell.notifications}</strong>
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "var(--blue)",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.25rem",
                          }}
                        >
                          <CheckCheck size={14} />
                          {t.portalShell.markAllRead}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label={t.common.close}
                        style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--muted)", padding: 6 }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>

                  {notifications.length === 0 ? (
                    <p style={{ margin: "1rem 0", fontSize: "0.84rem", color: "var(--muted)", textAlign: "center" }}>
                      {t.portalShell.noNotifications}
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "0.55rem" }}>
                      {notifications.map((n) => (
                        <div
                          key={n._id}
                          style={{
                            padding: "0.65rem 0.75rem",
                            borderRadius: 12,
                            overflowWrap: "anywhere",
                            background: n.readAt ? "var(--paper-soft)" : "var(--accent-soft)",
                            border: `1px solid ${n.readAt ? "var(--line)" : "var(--line-strong)"}`,
                          }}
                        >
                          <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--navy)" }}>{n.title}</div>
                          {n.body && <div style={{ fontSize: "0.78rem", color: "var(--ink-2)", marginTop: "0.15rem" }}>{n.body}</div>}
                          <div style={{ fontSize: "0.7rem", color: "var(--muted)", marginTop: "0.25rem" }}>
                            {formatDateTime(n.createdAt, lang)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="portal-content">
          <ResponsiveTables>
            <ConfirmProvider>{children(user)}</ConfirmProvider>
          </ResponsiveTables>
        </main>
      </div>

      {/* Change Password Modal */}
      {pwdOpen && (
        <div className="modal-backdrop">
          <div className="modal-box modal-box--form" role="dialog" aria-modal="true" aria-labelledby="change-pwd-title">
            <div className="modal-head">
              <h3 id="change-pwd-title" className="modal-title">{t.portalShell.changePassword}</h3>
              <button type="button" className="modal-close" onClick={closePwd} aria-label={t.common.close}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleChangePassword} noValidate>
              {pwdError && <div className="alert-box alert-box--error" role="alert">{pwdError}</div>}
              {pwdSuccess && <div className="alert-box alert-box--success" role="status">{t.portalShell.passwordChanged}</div>}

              <div className="form-field">
                <label className="form-label" htmlFor="cp-current">{t.portalShell.currentPassword}</label>
                <div style={{ position: "relative" }}>
                  <input
                    id="cp-current"
                    type={showPwd ? "text" : "password"}
                    autoFocus
                    autoComplete="current-password"
                    maxLength={PASSWORD_MAX}
                    className="form-input"
                    style={{ paddingInlineEnd: 42 }}
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      setPwdServerErr(null);
                    }}
                    onBlur={() => setPwdTouched((s) => ({ ...s, current: true }))}
                    aria-invalid={!!curErr}
                    aria-describedby={curErr ? "cp-current-err" : undefined}
                  />
                  <button
                    type="button"
                    style={eyeBtnStyle}
                    onClick={() => setShowPwd((s) => !s)}
                    aria-label={showPwd ? (ar ? "إخفاء كلمات المرور" : "Hide passwords") : (ar ? "إظهار كلمات المرور" : "Show passwords")}
                  >
                    {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {curErr && <small id="cp-current-err" style={{ color: "#dc2626" }} role="alert">{curErr}</small>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cp-new">{t.portalShell.newPassword}</label>
                <input
                  id="cp-new"
                  type={showPwd ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX}
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  onBlur={() => setPwdTouched((s) => ({ ...s, next: true }))}
                  aria-invalid={!!nextErr}
                  aria-describedby={nextErr ? "cp-new-err" : undefined}
                />
                {nextErr && <small id="cp-new-err" style={{ color: "#dc2626" }} role="alert">{nextErr}</small>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cp-confirm">{t.portalShell.confirmPassword}</label>
                <input
                  id="cp-confirm"
                  type={showPwd ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX}
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => setPwdTouched((s) => ({ ...s, confirm: true }))}
                  aria-invalid={!!confErr}
                  aria-describedby={confErr ? "cp-confirm-err" : undefined}
                />
                {confErr && <small id="cp-confirm-err" style={{ color: "#dc2626" }} role="alert">{confErr}</small>}
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closePwd}>{t.common.close}</button>
                <button type="submit" disabled={pwdSaving} className="btn-pill-blue">
                  {pwdSaving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}