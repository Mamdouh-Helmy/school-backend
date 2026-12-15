"use client";

import { useEffect, useRef, useState, useCallback, useMemo, type CSSProperties, type FormEvent } from "react";
import jsQR from "jsqr";
import {
  Ban,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Home,
  QrCode,
  RefreshCw,
  School,
  Search,
  Sunrise,
  Sunset,
  UserX,
  Users,
  XCircle,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { PublicSchoolInfo } from "@/lib/school";
import { PortalShell, type PortalNavItem } from "@/components/shared/PortalShell";

type TripType = "morning_pickup" | "afternoon_dropoff";
type RosterStatus = "present" | "absent" | "no_ride";
type RosterFilter = "all" | "waiting" | RosterStatus;

interface RosterRow {
  student: { _id: string; fullName: string; studentCode: string };
  status: RosterStatus | null;
  note?: string | null;
}

interface ScanFeedback {
  id: number;
  ok: boolean;
  message: string;
  studentName?: string;
  studentCode?: string;
  scannedAt?: string;
}

/* رسمة الباص (بيبص لليمين، والـ CSS بيقلبه في العربي) */
function BusArt() {
  const w = { fill: "#dbe8ff", stroke: "#07173d", strokeWidth: 2.5 };
  return (
    <svg viewBox="0 0 120 64" aria-hidden="true">
      <rect x="3" y="6" width="112" height="44" rx="11" fill="#ffc43c" stroke="#07173d" strokeWidth="3" />
      <rect x="6" y="37" width="106" height="5" fill="#07173d" opacity=".12" />
      <rect x="12" y="15" width="20" height="16" rx="4" {...w} />
      <rect x="37" y="15" width="20" height="16" rx="4" {...w} />
      <rect x="62" y="15" width="20" height="16" rx="4" {...w} />
      <path d="M90 15h12a6 6 0 0 1 6 6v10H90z" {...w} />
      <rect x="108" y="40" width="8" height="5" rx="2" fill="#fff" stroke="#07173d" strokeWidth="2" />
      <circle cx="30" cy="52" r="9" fill="#07173d" />
      <circle cx="30" cy="52" r="3.5" fill="#fff" />
      <circle cx="92" cy="52" r="9" fill="#07173d" />
      <circle cx="92" cy="52" r="3.5" fill="#fff" />
    </svg>
  );
}

export function BusPortal({ school }: { school: PublicSchoolInfo }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [activeTab, setActiveTab] = useState("scanner");
  const [trip, setTrip] = useState<TripType>("morning_pickup");
  const [away, setAway] = useState(false); // دوسة على الباص: يروح لآخر الطريق، ودوسة تانية يرجع
  const [back, setBack] = useState(false); // راجع لورا: نقلب وش الباص

  const [busName, setBusName] = useState("");
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [manualToken, setManualToken] = useState("");
  const [absenceNote, setAbsenceNote] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RosterFilter>("all");

  const [scanning, setScanning] = useState(false);
  const [cameraErr, setCameraErr] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [history, setHistory] = useState<ScanFeedback[]>([]);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ token: string; ts: number } | null>(null);
  const busyScanRef = useRef(false);
  const tripRef = useRef<TripType>("morning_pickup");
  const rosterReqRef = useRef(0);

  /* ------------------------------ data loading ------------------------------ */

  const loadRoster = useCallback(async () => {
    // طلب جاي من رحلة قديمة (مثلاً مسح خلص بعد ما غيّرت الرحلة)
    if (trip !== tripRef.current) return;
    const req = ++rosterReqRef.current;
    setError(null);
    try {
      const data = await apiFetch<{ bus: { id: string; name: string }; rows: RosterRow[] }>(
        `/api/bus/roster?trip=${trip}`
      );
      if (req !== rosterReqRef.current) return;
      setBusName(data.bus?.name || "");
      setRoster(data.rows || []);
    } catch (err) {
      if (req !== rosterReqRef.current) return;
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      if (req === rosterReqRef.current) setRosterLoading(false);
    }
  }, [trip, t.common.errorGeneric]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  function changeTrip(next: TripType) {
    if (next === trip) return;
    tripRef.current = next;
    setTrip(next);
    setRoster([]);
    setRosterLoading(true);
    setAway(false);
    setBack(false);
    setFeedback(null);
    setHistory([]);
    lastScannedRef.current = null;
  }

  /* -------------------------------- camera -------------------------------- */

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // لو خرجت من تاب المسح الكاميرا تتقفل
  useEffect(() => {
    if (activeTab !== "scanner") stopCamera();
  }, [activeTab, stopCamera]);

  const submitQrToken = useCallback(
    async (qrToken: string) => {
      if (busyScanRef.current) return;
      busyScanRef.current = true;
      let fb: ScanFeedback;
      try {
        const res = await apiFetch<{
          student: { fullName: string; studentCode: string };
          scannedAt: string;
        }>("/api/bus/scan", {
          method: "POST",
          body: JSON.stringify({ qrToken: qrToken.trim(), trip }),
        });
        fb = {
          id: Date.now(),
          ok: true,
          message: t.common.scanResultLabels.ok,
          studentName: res.student.fullName,
          studentCode: res.student.studentCode,
          scannedAt: res.scannedAt,
        };
        await loadRoster();
      } catch (err) {
        fb = {
          id: Date.now(),
          ok: false,
          message: err instanceof Error ? err.message : t.common.errorGeneric,
        };
      } finally {
        busyScanRef.current = false;
      }
      setFeedback(fb);
      setHistory((h) => [fb, ...h].slice(0, 6));
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(fb.ok ? 60 : [80, 60, 80]);
    },
    [trip, loadRoster, t.common.scanResultLabels.ok, t.common.errorGeneric]
  );

  async function startCamera() {
    setCameraErr(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraErr(
        ar
          ? "المتصفح ده مش بيدعم الكاميرا (لازم الموقع يكون على HTTPS)."
          : "This browser can't access the camera (the site must be served over HTTPS)."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
    } catch {
      setCameraErr(t.bus.cameraError);
      stopCamera();
    }
  }

  // بعد ما عنصر الفيديو يظهر: نربط الـ stream ونبدأ الفحص (كل 120ms وبصورة مصغّرة)
  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    video.srcObject = stream;
    video.play().catch(() => {});

    let last = 0;
    const tick = (ts: number) => {
      if (!streamRef.current) return;
      rafRef.current = requestAnimationFrame(tick);
      if (ts - last < 120) return;
      last = ts;

      const canvas = canvasRef.current;
      if (!canvas || video.readyState !== video.HAVE_ENOUGH_DATA || !video.videoWidth) return;

      const scale = Math.min(1, 640 / video.videoWidth);
      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const code = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
      if (code?.data) {
        const now = Date.now();
        const prev = lastScannedRef.current;
        if (!prev || prev.token !== code.data || now - prev.ts > 3500) {
          lastScannedRef.current = { token: code.data, ts: now };
          submitQrToken(code.data);
        }
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [scanning, submitQrToken]);

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualToken.trim()) return;
    await submitQrToken(manualToken.trim());
    setManualToken("");
  }

  async function markStudentStatus(studentId: string, status: "absent" | "no_ride") {
    if (pendingId) return;
    setError(null);
    setPendingId(studentId);
    try {
      await apiFetch("/api/bus/absence", {
        method: "POST",
        body: JSON.stringify({
          student: studentId,
          trip,
          status,
          note: absenceNote[studentId]?.trim() || undefined,
        }),
      });
      setAbsenceNote((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setPendingId(null);
    }
  }

  /* ------------------------------ derived data ------------------------------ */

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, no_ride: 0, waiting: 0 };
    for (const r of roster) {
      if (r.status) c[r.status] += 1;
      else c.waiting += 1;
    }
    return c;
  }, [roster]);

  const total = roster.length;
  const done = total - counts.waiting;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const pf = total ? done / total : 0;
  const awayPos = pf < 1 ? 1 : 0;
  const busPos = away ? awayPos : pf;

  // أي تسجيل جديد يرجّع الباص لمكانه الحقيقي
  useEffect(() => {
    setAway(false);
    setBack(false);
  }, [pf]);

  const seatOf = useMemo(
    () => new Map<string, number>(roster.map((r, i): [string, number] => [r.student._id, i + 1])),
    [roster]
  );

  const needle = query.trim().toLowerCase();
  const passes = (r: RosterRow) => {
    if (filter === "waiting" && r.status) return false;
    if (filter !== "all" && filter !== "waiting" && r.status !== filter) return false;
    if (!needle) return true;
    return r.student.fullName.toLowerCase().includes(needle) || r.student.studentCode.toLowerCase().includes(needle);
  };
  const filteredRoster = roster.filter(passes);

  const seatRows: RosterRow[][] = [];
  for (let i = 0; i < roster.length; i += 4) seatRows.push(roster.slice(i, i + 4));

  const statusLabel = (s: RosterStatus) => t.common.attendanceStatusLabels[s] ?? s;
  const waitingLabel = t.bus.notScannedYet;
  const isMorning = trip === "morning_pickup";
  const seatWord = ar ? "مقعد" : "Seat";

  const today = new Intl.DateTimeFormat(ar ? "ar-EG" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const stats = [
    { key: "present", tone: "green", icon: <CheckCircle2 size={22} />, n: counts.present, label: statusLabel("present") },
    { key: "absent", tone: "rose", icon: <UserX size={22} />, n: counts.absent, label: statusLabel("absent") },
    { key: "no_ride", tone: "amber", icon: <Ban size={22} />, n: counts.no_ride, label: statusLabel("no_ride") },
    { key: "waiting", tone: "sand", icon: <Clock size={22} />, n: counts.waiting, label: waitingLabel },
  ] as const;

  const chips: { id: RosterFilter; label: string; count: number }[] = [
    { id: "all", label: t.common.all, count: total },
    { id: "waiting", label: waitingLabel, count: counts.waiting },
    { id: "present", label: statusLabel("present"), count: counts.present },
    { id: "absent", label: statusLabel("absent"), count: counts.absent },
    { id: "no_ride", label: statusLabel("no_ride"), count: counts.no_ride },
  ];

  function openStat(key: RosterFilter) {
    setFilter(key);
    setQuery("");
    setActiveTab("roster");
    window.scrollTo({ top: 0 });
  }

  function pickSeat(code: string) {
    setFilter("all");
    setQuery(code);
    requestAnimationFrame(() =>
      document.getElementById("bx-list")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  const navItems: PortalNavItem[] = [
    { id: "scanner", label: t.bus.nav.scanner, icon: <QrCode size={18} /> },
    { id: "roster", label: t.bus.nav.roster, icon: <Users size={18} /> },
  ];

  function driveBus() {
    const target = away ? pf : awayPos;
    setBack(target < busPos);
    setAway(!away);
  }

  /* --------------------------------- render --------------------------------- */

  return (
    <PortalShell
      allowedRoles={["bus_supervisor"]}
      school={school}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {() => (
        <div className="bx">
          {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}

          {/* ---------- Hero: السماء + الطريق + الباص ---------- */}
          <section className={`bx-hero ${isMorning ? "is-am" : "is-pm"}`}>
            <span className="bx-sun" aria-hidden="true" />
            <span className="bx-cloud c1" aria-hidden="true" />
            <span className="bx-cloud c2" aria-hidden="true" />

            <div className="bx-hero-top">
              <div>
                <small className="bx-plate-label">{t.bus.assignedBusLabel}</small>
                <div className="bx-plate">
                  <span className="bx-plate-band">BUS</span>
                  <b>{busName || "—"}</b>
                </div>
              </div>

              <div className="bx-trips" role="group" aria-label={t.bus.selectTrip}>
                <button
                  type="button"
                  className={`bx-trip${isMorning ? " is-active" : ""}`}
                  aria-pressed={isMorning}
                  onClick={() => changeTrip("morning_pickup")}
                >
                  <Sunrise size={16} />
                  <span>{t.common.tripLabels.morning_pickup}</span>
                </button>
                <button
                  type="button"
                  className={`bx-trip${!isMorning ? " is-active" : ""}`}
                  aria-pressed={!isMorning}
                  onClick={() => changeTrip("afternoon_dropoff")}
                >
                  <Sunset size={16} />
                  <span>{t.common.tripLabels.afternoon_dropoff}</span>
                </button>
              </div>
            </div>

            <div className="bx-road" style={{ ["--pf" as string]: busPos } as CSSProperties}>
              <span className="bx-end" aria-hidden="true">{isMorning ? <Home size={20} /> : <School size={20} />}</span>
              <div className="bx-lane">
                <button
                  type="button"
                  className={`bx-rider${back ? " is-back" : ""}`}
                  onClick={driveBus}
                  onTransitionEnd={(e) => {
                    if (e.target === e.currentTarget) setBack(false);
                  }}
                  aria-label={ar ? `حرّك الباص، تم تسجيل ${pct}%` : `Drive the bus, ${pct}% recorded`}
                >
                  <span className="bx-bubble">{pct}%</span>
                  <BusArt />
                </button>
              </div>
              <span className="bx-end" aria-hidden="true">{isMorning ? <School size={20} /> : <Home size={20} />}</span>
            </div>

            <div className="bx-meta">
              <span>{today}</span>
              <span>
                {ar ? "تم تسجيلهم" : "Recorded"}: {done} / {total}
              </span>
            </div>
          </section>

          {/* ---------- Stats ---------- */}
          <div className="bx-stats">
            {stats.map((s) => (
              <button key={s.key} type="button" className={`bx-stat is-${s.tone}`} onClick={() => openStat(s.key)}>
                <span className="bx-stat-ico" aria-hidden="true">{s.icon}</span>
                <span>
                  <b>{s.n}</b>
                  <small>{s.label}</small>
                </span>
              </button>
            ))}
          </div>

          {/* ------------------------------ Scanner ------------------------------ */}
          {activeTab === "scanner" && (
            <div className="bx-grid">
              <div className="bx-validator">
                <div className="bx-v-top">
                  <span key={`ok-${feedback?.id}`} className={`bx-led is-ok${feedback?.ok ? " lit" : ""}`} />
                  <span key={`bad-${feedback?.id}`} className={`bx-led is-bad${feedback && !feedback.ok ? " lit" : ""}`} />
                  <span className="bx-v-title">{t.bus.nav.scanner}</span>
                </div>

                <div className="bx-v-screen">
                  {scanning ? (
                    <>
                      <video ref={videoRef} muted playsInline />
                      <div className="bx-ret" aria-hidden="true">
                        <span className="tl" />
                        <span className="tr" />
                        <span className="bl" />
                        <span className="br" />
                        <i className="bx-laser" />
                      </div>
                    </>
                  ) : (
                    <div className="bx-v-idle">
                      <QrCode size={54} />
                      <span>{t.bus.startCamera}</span>
                    </div>
                  )}
                  {feedback && <span key={feedback.id} className={`bx-flash ${feedback.ok ? "is-ok" : "is-bad"}`} aria-hidden="true" />}
                  <canvas ref={canvasRef} style={{ display: "none" }} />
                </div>

                <div className="bx-v-foot">
                  {cameraErr && <div className="alert-box alert-box--error" role="alert" style={{ margin: 0 }}>{cameraErr}</div>}
                  <p className="bx-v-hint">{t.bus.scanningHint}</p>
                  {!scanning ? (
                    <button type="button" className="btn-pill-blue" onClick={startCamera}>
                      <Camera size={17} />
                      <span>{t.bus.startCamera}</span>
                    </button>
                  ) : (
                    <button type="button" className="btn-outline" onClick={stopCamera}>
                      <CameraOff size={17} />
                      <span>{t.bus.stopCamera}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="bx-side">
                {/* آخر مسح: تذكرة */}
                <div className="panel-card">
                  <h2 className="panel-title" style={{ marginBottom: "1rem" }}>{t.bus.lastScan}</h2>
                  {!feedback ? (
                    <div className="empty-state">{t.common.noData}</div>
                  ) : (
                    <div key={feedback.id} className={`bx-pass ${feedback.ok ? "is-ok" : "is-bad"}`} role="status" aria-live="polite">
                      <div className="bx-pass-main">
                        <small>{feedback.message}</small>
                        {feedback.studentName ? <div className="bx-pass-name">{feedback.studentName}</div> : null}
                        {feedback.studentCode && <span className="code-chip">{feedback.studentCode}</span>}
                        {feedback.scannedAt && <small>{formatDateTime(feedback.scannedAt, lang)}</small>}
                      </div>
                      <div className="bx-pass-stub">
                        <span className="bx-stamp" aria-hidden="true">
                          {feedback.ok ? <CheckCircle2 size={30} /> : <XCircle size={30} />}
                        </span>
                      </div>
                    </div>
                  )}

                  {history.length > 1 && (
                    <>
                      <h3 className="bx-h3">{ar ? "آخر العمليات" : "Recent scans"}</h3>
                      <ul className="bx-recent">
                        {history.slice(1, 6).map((h) => (
                          <li key={h.id} className={h.ok ? "is-ok" : "is-bad"}>
                            {h.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                            <span>{h.studentName ?? h.message}</span>
                            {h.studentCode && <small dir="ltr">{h.studentCode}</small>}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                {/* إدخال يدوي */}
                <div className="panel-card">
                  <form onSubmit={handleManualSubmit}>
                    <label className="form-label" htmlFor="bx-manual">{t.bus.manualTokenLabel}</label>
                    <div className="bx-manual">
                      <input
                        id="bx-manual"
                        type="text"
                        className="form-input"
                        dir="ltr"
                        autoComplete="off"
                        placeholder={t.bus.manualTokenPlaceholder}
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                      />
                      <button type="submit" className="btn-pill-blue" disabled={!manualToken.trim()}>
                        {t.bus.submitManualScan}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------ Roster ------------------------------ */}
          {activeTab === "roster" && (
            <>
              <div className="panel-card bx-map-card">
                {/* خريطة المقاعد */}
                <div className="bx-bus">
                  <div className="bx-cab">
                    <span>{ar ? "السائق" : "Driver"}</span>
                    <i className="bx-wheel" aria-hidden="true" />
                  </div>
                  {rosterLoading ? (
                    <div className="bx-skel" style={{ height: 180 }} aria-busy="true" />
                  ) : total === 0 ? (
                    <div className="empty-state">{t.common.noData}</div>
                  ) : (
                    <div className="bx-rows">
                      {seatRows.map((r, ri) => (
                        <div className="bx-row" key={ri}>
                          {[0, 1, -1, 2, 3].map((slot) => {
                            if (slot === -1) return <span key="aisle" className="bx-aisle" aria-hidden="true" />;
                            const row = r[slot];
                            if (!row) return <span key={slot} />;
                            const id = row.student._id;
                            const label = `${row.student.fullName} — ${row.status ? statusLabel(row.status) : waitingLabel}`;
                            const picked = needle !== "" && row.student.studentCode.toLowerCase() === needle;
                            return (
                              <button
                                key={id}
                                type="button"
                                className={`bx-seat is-${row.status ?? "waiting"}${passes(row) ? "" : " is-dim"}${picked ? " is-picked" : ""}`}
                                title={label}
                                aria-label={label}
                                onClick={() => pickSeat(row.student.studentCode)}
                              >
                                {seatOf.get(id)}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* الفلاتر */}
                <div className="bx-map-side">
                  <div className="panel-head" style={{ marginBottom: ".9rem" }}>
                    <h2 className="panel-title">
                      {t.bus.rosterTitle} ({total})
                    </h2>
                    <button type="button" className="btn-outline" onClick={loadRoster}>
                      <RefreshCw size={15} />
                      <span>{t.common.refresh}</span>
                    </button>
                  </div>

                  <div className="bx-search">
                    <Search size={15} aria-hidden="true" />
                    <input
                      type="search"
                      className="form-input"
                      placeholder={ar ? "بحث بالاسم أو الكود" : "Search name or ID"}
                      aria-label={ar ? "بحث بالاسم أو الكود" : "Search name or ID"}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>

                  <div className="bx-chips" role="group" aria-label={t.common.status}>
                    {chips.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`bx-chip d-${c.id}${filter === c.id ? " is-active" : ""}`}
                        aria-pressed={filter === c.id}
                        onClick={() => setFilter(c.id)}
                      >
                        <i aria-hidden="true" />
                        <span>{c.label}</span>
                        <b>{c.count}</b>
                      </button>
                    ))}
                  </div>

                  <p className="bx-hint">
                    {ar ? "اضغط على أي مقعد عشان تفتح تذكرة الطالب." : "Tap a seat to open that student's ticket."}
                  </p>
                </div>
              </div>

              {/* التذاكر */}
              <div id="bx-list" className="bx-list">
                {rosterLoading ? (
                  Array.from({ length: 6 }).map((_, i) => <div key={i} className="bx-skel" />)
                ) : filteredRoster.length === 0 ? (
                  <div className="empty-state" style={{ gridColumn: "1 / -1" }}>{t.common.noData}</div>
                ) : (
                  filteredRoster.map((row) => {
                    const id = row.student._id;
                    const busy = pendingId === id;
                    return (
                      <article key={id} className={`bx-ticket is-${row.status ?? "waiting"}`}>
                        <div className="bx-tk-seat">
                          <small>{seatWord}</small>
                          <b>{seatOf.get(id)}</b>
                        </div>

                        <div className="bx-tk-body">
                          <div className="bx-tk-head">
                            <div className="bx-tk-info">
                              <div className="stu-name">{row.student.fullName}</div>
                              <span className="code-chip">{row.student.studentCode}</span>
                            </div>
                            {row.status ? (
                              <span
                                className={`badge ${
                                  row.status === "present" ? "badge-green" : row.status === "absent" ? "badge-rose" : "badge-amber"
                                }`}
                              >
                                {statusLabel(row.status)}
                              </span>
                            ) : (
                              <span className="badge badge-slate" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <Clock size={12} /> {waitingLabel}
                              </span>
                            )}
                          </div>

                          {row.status && row.note && <p className="bx-note">{row.note}</p>}

                          {!row.status && (
                            <div className="bx-tk-actions">
                              <input
                                type="text"
                                className="form-input"
                                maxLength={300}
                                placeholder={t.bus.optionalNote}
                                aria-label={`${t.bus.optionalNote}: ${row.student.fullName}`}
                                value={absenceNote[id] ?? ""}
                                onChange={(e) => setAbsenceNote((prev) => ({ ...prev, [id]: e.target.value }))}
                              />
                              <div className="bx-tk-btns">
                                <button type="button" className="btn-danger-soft" disabled={busy} onClick={() => markStudentStatus(id, "absent")}>
                                  <UserX size={14} />
                                  <span>{t.bus.markAbsent}</span>
                                </button>
                                <button type="button" className="btn-outline" disabled={busy} onClick={() => markStudentStatus(id, "no_ride")}>
                                  <Ban size={14} />
                                  <span>{t.bus.markNoRide}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      )}
    </PortalShell>
  );
}