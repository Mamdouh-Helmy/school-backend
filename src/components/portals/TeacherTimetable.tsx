"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock, RefreshCw, Users, UserRound } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { NotebookLoader, NotebookSkeletonGrid } from "@/components/shared/NotebookLoader";

interface ClassRef { _id: string; name: string; grade: string; year?: string }
interface Slot {
  _id: string;
  day: number; // 0 = Sunday
  period: number;
  startTime?: string;
  endTime?: string;
  mine: boolean;
  subject?: { _id: string; name: string } | null;
  teacher?: { _id: string; name: string } | null;
  schoolClass?: ClassRef | null;
}

const HUES = ["#ffe47e", "#ffd9e4", "#d6f5ea", "#dbe8ff", "#efe3c8", "#e5dcff"];
const hueAt = (i: number) => HUES[((i % HUES.length) + HUES.length) % HUES.length];
const hashHue = (s: string) => HUES[Array.from(s).reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
const pad = (v = "") => (/^\d:\d{2}$/.test(v) ? `0${v}` : v);
const toMin = (v?: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(v ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const classLabel = (c?: { grade: string; name: string } | null) => (c ? `${c.grade} · ${c.name}` : "—");
const range = (s: Slot) => (s.startTime || s.endTime ? `${pad(s.startTime)}–${pad(s.endTime)}` : "");

const styles = `
/* ---------- إخفاء أي شريط سكرول داخل التايم تيبل ---------- */
.tm-noscroll{scrollbar-width:none;-ms-overflow-style:none}
.tm-noscroll::-webkit-scrollbar{display:none;width:0;height:0}

/* ---------- Hero ---------- */
.tm-hero{position:relative;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:1.4rem;align-items:center;padding:1.6rem;color:#fff;background:var(--navy);border-radius:28px;overflow:hidden;isolation:isolate}
.tm-hero::before{content:"";position:absolute;z-index:-1;width:300px;height:300px;inset-block-start:-150px;inset-inline-end:-90px;background:var(--accent);border-radius:58% 42% 55% 45%/46% 54% 46% 54%;opacity:.92}
.tm-hero::after{content:"";position:absolute;z-index:-1;inset:0;background-image:radial-gradient(rgba(255,255,255,.13) 1.5px,transparent 1.5px);background-size:22px 22px;-webkit-mask-image:linear-gradient(to bottom,transparent,#000 60%);mask-image:linear-gradient(to bottom,transparent,#000 60%)}
.tm-hero-text small{display:block;font-size:.8rem;font-weight:800;color:#ffe47e}
.tm-hero-text h2{margin:.25rem 0 .4rem;font:700 clamp(1.4rem,3vw,2rem)/1.35 var(--f-display)}
.tm-hero-text p{margin:0 0 1rem;font-size:.92rem;line-height:1.8;color:rgba(255,255,255,.8)}
.tm-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem}
.tm-stats > div{display:grid;gap:.1rem;padding:.75rem .9rem;color:var(--navy);background:#fffdf6;border-radius:18px;box-shadow:0 12px 22px -14px rgba(0,0,0,.6)}
.tm-stats b{font:700 1.7rem/1.1 var(--f-display)}
.tm-stats span{font-size:.72rem;font-weight:800;color:var(--muted)}
.tm-stats .is-hot{background:#ffe47e}
.tm-stats .is-hot span{color:var(--navy)}

.tm-focus{position:relative;display:grid;gap:.45rem;padding:1.3rem 1.3rem 1.1rem;color:var(--navy);background:#fffdf6;border-radius:20px;rotate:calc(-1deg * var(--m));box-shadow:0 20px 30px -16px rgba(0,0,0,.65)}
.tm-focus::before{content:"";position:absolute;top:-10px;left:50%;translate:-50% 0;width:76px;height:20px;background:rgba(255,228,126,.9);rotate:2deg}
.tm-focus-tag{justify-self:start;display:inline-flex;align-items:center;gap:.4rem;padding:.2rem .8rem;font-size:.76rem;font-weight:800;color:var(--navy);background:var(--accent);border-radius:999px}
.tm-focus-tag.is-live::before{content:"";width:8px;height:8px;background:var(--red);border-radius:50%;animation:tm-pulse 1.4s ease-in-out infinite}
@keyframes tm-pulse{50%{scale:1.5;opacity:.5}}
.tm-focus h3{margin:.1rem 0 0;font:700 1.45rem/1.4 var(--f-display);overflow-wrap:anywhere}
.tm-focus-meta{display:flex;flex-wrap:wrap;gap:.4rem .9rem;font-size:.8rem;font-weight:700;color:var(--ink-2)}
.tm-focus-meta span{display:inline-flex;align-items:center;gap:.35rem}
.tm-prog{height:8px;overflow:hidden;background:#ece4cc;border-radius:999px}
.tm-prog i{display:block;height:100%;background:#16a34a;border-radius:999px;transition:width .5s ease}
.tm-focus.is-idle{justify-items:center;text-align:center;padding-block:1.6rem}
.tm-focus.is-idle h3{font-size:1.15rem}

/* ---------- Controls ---------- */
.tm-controls{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.8rem;margin-bottom:1rem}
.tm-chips{display:flex;flex-wrap:wrap;gap:.45rem}
.tm-chip{display:inline-flex;align-items:center;gap:.5rem;padding-block:.42rem;padding-inline:.95rem .5rem;font:800 .82rem var(--f-body);color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:999px;cursor:pointer;transition:background .2s,border-color .2s}
.tm-chip:hover{border-color:#cfc6ac}
.tm-chip:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.tm-chip i{width:11px;height:11px;border:1.5px solid var(--navy);border-radius:50%}
.tm-chip b{min-width:24px;padding:0 .4rem;font-size:.74rem;text-align:center;color:var(--navy);background:var(--accent);border-radius:999px}
.tm-chip.is-on{color:#fff;background:var(--navy);border-color:var(--navy)}
.tm-seg button:disabled{opacity:.45;cursor:not-allowed}
.tm-note{margin:0 0 .9rem;font-size:.78rem;font-weight:700;color:var(--muted)}

/* ---------- شريط الأيام ---------- */
.tm-days{display:flex;gap:.55rem;margin-bottom:1.3rem;padding:.35rem .2rem .5rem;overflow-x:auto;scroll-snap-type:x proximity}
.tm-dtab{flex:none;scroll-snap-align:start;display:grid;justify-items:center;gap:.1rem;min-width:84px;padding:.6rem .9rem;font-family:inherit;color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:18px;cursor:pointer;transition:translate .2s,background .2s,box-shadow .2s}
.tm-dtab strong{font:700 .98rem var(--f-display)}
.tm-dtab small{font-size:.68rem;font-weight:800;color:var(--muted)}
.tm-dtab:hover{translate:0 -2px}
.tm-dtab:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.tm-dtab.is-today small{color:var(--red)}
.tm-dtab.is-active{background:var(--accent);border-color:var(--navy);box-shadow:3px 3px 0 var(--navy)}
.tm-dtab.is-active small{color:var(--navy)}
.tm-dtab.is-all{background:var(--paper-soft)}
.tm-dtab.is-all.is-active{background:var(--accent)}

/* ---------- عرض الأسبوع: كارت لكل يوم ---------- */
.tm-week{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:1.4rem 1.1rem;padding-top:.6rem}
.tm-dcard{position:relative;display:grid;align-content:start;gap:.7rem;padding:1.5rem 1rem 1rem;background:#fffdf6;border:1px solid var(--line);border-radius:20px;box-shadow:0 10px 18px -12px rgba(60,40,10,.25)}
.tm-dcard::before{content:"";position:absolute;top:-10px;inset-inline-start:1.4rem;width:64px;height:18px;background:rgba(255,228,126,.9);rotate:calc(-2deg * var(--m))}
.tm-dcard.is-today{border-color:var(--navy);box-shadow:5px 5px 0 var(--navy)}
.tm-dcard-h{display:flex;align-items:center;gap:.5rem;padding-bottom:.6rem;border-bottom:2px dashed var(--line)}
.tm-dcard-h h3{flex:1;margin:0;font:700 1.15rem var(--f-display);color:var(--navy)}
.tm-dcard-list{display:grid;gap:.55rem;margin:0;padding:0;list-style:none}
.tm-dfree{margin:0;padding:1rem;text-align:center;font-size:.8rem;font-weight:700;color:var(--muted);border:1.5px dashed var(--line);border-radius:14px}

/* ---------- الحصة (كارت مشترك) ---------- */
.tm-slot{position:relative;display:flex;align-items:center;gap:.7rem;padding:.65rem .75rem;color:var(--navy);border:1px solid rgba(7,23,61,.1);border-radius:16px;transition:translate .2s,box-shadow .2s}
.tm-slot:nth-child(odd){rotate:calc(-.6deg * var(--m))}
.tm-slot:nth-child(even){rotate:calc(.6deg * var(--m))}
.tm-slot.is-mine:hover{translate:0 -2px;box-shadow:0 12px 20px -12px rgba(60,40,10,.4)}
.tm-slot.is-now{box-shadow:4px 4px 0 var(--navy);rotate:0deg}
.tm-slot.is-other{background:#fbf9f2;border:1.5px dashed var(--line);opacity:.78;rotate:0deg}
.tm-p{flex:none;display:grid;place-items:center;width:34px;height:34px;font:800 .9rem var(--f-body);background:#fff;border:1.5px solid var(--line);border-radius:58% 42% 55% 45%/46% 54% 46% 54%}
.tm-slot-body{flex:1;min-width:0;display:grid;gap:.12rem}
.tm-slot-body strong{font-size:.93rem;line-height:1.4;overflow-wrap:anywhere}
.tm-slot-body small{display:inline-flex;align-items:center;gap:.3rem;font-size:.72rem;font-weight:700;color:var(--ink-2)}
.tm-live{position:absolute;top:-8px;inset-inline-end:10px;padding:.05rem .6rem;font-size:.66rem;font-weight:800;color:#fff;background:var(--red);border-radius:999px}

/* ---------- عرض اليوم: تايم لاين ---------- */
.tm-line{position:relative;display:grid;gap:1.1rem;margin:0;padding:0;list-style:none}
.tm-line::before{content:"";position:absolute;inset-block:.6rem;inset-inline-start:calc(86px + 11px);width:2px;background:repeating-linear-gradient(to bottom,var(--line-strong) 0 6px,transparent 6px 12px)}
.tm-row{position:relative;display:grid;grid-template-columns:86px 24px minmax(0,1fr);align-items:center;gap:.6rem}
.tm-time-col{display:grid;justify-items:end;gap:.05rem;text-align:end;font-weight:800;color:var(--navy)}
.tm-time-col b{font:700 1rem var(--f-display)}
.tm-time-col small{font-size:.66rem;font-weight:700;color:var(--muted)}
.tm-dot{position:relative;z-index:1;justify-self:center;width:18px;height:18px;background:var(--accent);border:3px solid #fffdf6;border-radius:50%;box-shadow:0 0 0 1.5px var(--navy)}
.tm-row.is-now .tm-dot{background:var(--red);animation:tm-pulse 1.4s ease-in-out infinite}
.tm-row.is-other .tm-dot{background:#e6e0cc}
.tm-line .tm-slot{rotate:0deg;padding:.85rem 1rem}
.tm-line .tm-slot-body strong{font-size:1.02rem}

.tm-skels{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:.9rem}
.tm-skels .ov-skel{min-height:96px;border-radius:16px;border:1px solid var(--line)}

@media (max-width:860px){.tm-hero{grid-template-columns:minmax(0,1fr);padding:1.3rem}}
@media (max-width:720px){.tm-seg{width:100%}.tm-seg button{flex:1;justify-content:center}}
@media (max-width:520px){.tm-line::before{inset-inline-start:calc(64px + 11px)}.tm-row{grid-template-columns:64px 24px minmax(0,1fr);gap:.4rem}}
@media (max-width:420px){.tm-stats{gap:.4rem}.tm-stats > div{padding:.6rem}.tm-stats b{font-size:1.4rem}}
@media (prefers-reduced-motion:reduce){.tm-slot,.tm-dtab,.tm-prog i{transition:none}.tm-focus-tag.is-live::before,.tm-row.is-now .tm-dot{animation:none}}
`;

export function TeacherTimetable() {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const L = (a: string, e: string) => (ar ? a : e);

  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classId, setClassId] = useState("");
  const [full, setFull] = useState(false);
  const [view, setView] = useState<"week" | number>("week");
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: Slot[] }>("/api/teacher/timetable");
      setSlots(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorGeneric]);

  useEffect(() => {
    load();
  }, [load]);

  // تحديث "الحصة الحالية" كل دقيقة
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const mine = useMemo(() => slots.filter((s) => s.mine), [slots]);

  // الفصول اللي للمدرس فيها حصص (مع عدد حصصه)
  const classes = useMemo(() => {
    const m = new Map<string, { c: ClassRef; n: number }>();
    for (const s of mine) {
      if (!s.schoolClass) continue;
      const cur = m.get(s.schoolClass._id) ?? { c: s.schoolClass, n: 0 };
      cur.n += 1;
      m.set(s.schoolClass._id, cur);
    }
    return [...m.values()].sort((a, b) => classLabel(a.c).localeCompare(classLabel(b.c), "ar"));
  }, [mine]);

  const activeClass = classes.some((x) => x.c._id === classId) ? classId : "";
  const showFull = full && !!activeClass;
  const classIdx = useMemo(() => new Map(classes.map((x, i) => [x.c._id, i])), [classes]);

  const shown = useMemo(
    () =>
      slots.filter((s) => {
        if (activeClass ? s.schoolClass?._id !== activeClass : !s.mine) return false;
        return showFull || s.mine;
      }),
    [slots, activeClass, showFull]
  );

  const days = useMemo(() => [...new Set(shown.map((s) => s.day))].sort((a, b) => a - b), [shown]);
  const byDay = useMemo(() => {
    const m = new Map<number, Slot[]>();
    for (const s of shown) m.set(s.day, [...(m.get(s.day) ?? []), s]);
    for (const list of m.values()) list.sort((a, b) => a.period - b.period);
    return m;
  }, [shown]);

  // لو اليوم المختار اتشال بسبب الفلتر نرجع للأسبوع
  const activeView: "week" | number = view !== "week" && days.includes(view) ? view : "week";

  /* ----------------------------- النهاردة / الحالية ----------------------------- */
  const todayIdx = now.getDay();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayMine = useMemo(() => mine.filter((s) => s.day === todayIdx).sort((a, b) => a.period - b.period), [mine, todayIdx]);
  const isLive = (s: Slot) => {
    const a = toMin(s.startTime);
    const b = toMin(s.endTime);
    return s.mine && s.day === todayIdx && a !== null && b !== null && a <= nowMin && nowMin < b;
  };
  const current = todayMine.find(isLive);
  const upcoming = todayMine.find((s) => {
    const a = toMin(s.startTime);
    return a !== null && a > nowMin;
  });
  const focus = current ?? upcoming ?? null;
  const progress = current
    ? Math.min(100, Math.max(0, Math.round(((nowMin - toMin(current.startTime)!) / (toMin(current.endTime)! - toMin(current.startTime)!)) * 100)))
    : 0;

  const dayName = (d: number) => t.common.days[d] ?? String(d);
  const colorOf = (s: Slot) => (activeClass ? hashHue(s.subject?.name ?? "") : hueAt(classIdx.get(s.schoolClass?._id ?? "") ?? 0));
  const periodsWord = (n: number) => L(n === 1 ? "حصة" : "حصص", n === 1 ? "period" : "periods");
  const myCount = (d: number) => (byDay.get(d) ?? []).filter((s) => s.mine).length;

  const summary = `${L("النهاردة", "Today")} ${dayName(todayIdx)} · ${
    todayMine.length ? `${todayMine.length} ${periodsWord(todayMine.length)}` : L("مفيش حصص", "no periods")
  }`;

  /* ----------------------------- كارت الحصة ----------------------------- */
  const renderSlot = (s: Slot) => (
    <article
      key={s._id}
      className={`tm-slot ${s.mine ? "is-mine" : "is-other"} ${isLive(s) ? "is-now" : ""}`}
      style={s.mine ? { background: colorOf(s) } : undefined}
    >
      {isLive(s) && <span className="tm-live">{L("دلوقتي", "Now")}</span>}
      <span className="tm-p">{s.period}</span>
      <div className="tm-slot-body">
        <strong>{s.subject?.name ?? "—"}</strong>
        {s.mine && !activeClass && (
          <small><Users size={12} /> {classLabel(s.schoolClass)}</small>
        )}
        {!s.mine && s.teacher?.name && (
          <small><UserRound size={12} /> {s.teacher.name}</small>
        )}
        {range(s) && (
          <small dir="ltr"><Clock size={12} /> {range(s)}</small>
        )}
      </div>
    </article>
  );

  return (
    <>
      <style>{styles}</style>

      {/* ------------------------------ Hero ------------------------------ */}
      <section className="tm-hero">
        <div className="tm-hero-text">
          <small>{L("جدولي", "My timetable")}</small>
          <h2>{L("جدول حصصك الأسبوعي", "Your weekly schedule")}</h2>
          <p>{summary}</p>
          <div className="tm-stats">
            <div>
              <b>{mine.length}</b>
              <span>{L("حصة في الأسبوع", "Periods / week")}</span>
            </div>
            <div>
              <b>{classes.length}</b>
              <span>{L("فصل", "Classes")}</span>
            </div>
            <div className={todayMine.length ? "is-hot" : ""}>
              <b>{todayMine.length}</b>
              <span>{L("حصة النهاردة", "Today")}</span>
            </div>
          </div>
        </div>

        {focus ? (
          <article className="tm-focus">
            <span className={`tm-focus-tag ${current ? "is-live" : ""}`}>{current ? L("دلوقتي", "Now") : L("الحصة الجاية", "Up next")}</span>
            <h3>{focus.subject?.name ?? "—"}</h3>
            <div className="tm-focus-meta">
              <span><Users size={14} /> {classLabel(focus.schoolClass)}</span>
              <span>#{focus.period}</span>
              {range(focus) && <span dir="ltr"><Clock size={14} /> {range(focus)}</span>}
            </div>
            {current && (
              <div className="tm-prog" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${progress}%` }} />
              </div>
            )}
          </article>
        ) : (
          <article className="tm-focus is-idle">
            <CalendarDays size={30} aria-hidden="true" />
            <h3>{todayMine.length ? L("خلّصت حصص النهاردة", "You're done for today") : L("مفيش حصص ليك النهاردة", "No periods today")}</h3>
          </article>
        )}
      </section>

      {/* ------------------------------ الجدول ------------------------------ */}
      <div className="panel-card">
        <div className="panel-head">
          <h2 className="panel-title">{L("الجدول الأسبوعي", "Weekly timetable")}</h2>
          <button type="button" className="btn-outline" onClick={load} disabled={loading}>
            <RefreshCw size={15} />
            <span>{t.common.refresh}</span>
          </button>
        </div>

        {error && <div className="alert-box alert-box--error" role="alert">{error}</div>}

        {loading && slots.length === 0 ? (
          <div style={{ display: "grid", gap: "1rem" }}>
            <NotebookLoader variant="inline" label={t.common.loading} />
            <NotebookSkeletonGrid count={3} compact />
          </div>
        ) : mine.length === 0 ? (
          <div className="empty-state">
            {L("لسه مفيش حصص متسجلة ليك في الجدول. الأدمن بيضيفها من تاب الجدول بعد توزيع المدرسين.", "No periods yet. The admin adds them from the timetable tab once teachers are assigned.")}
          </div>
        ) : (
          <>
            <div className="tm-controls">
              <div className="tm-chips" role="tablist" aria-label={L("الفصول", "Classes")}>
                <button type="button" role="tab" aria-selected={!activeClass} className={`tm-chip ${!activeClass ? "is-on" : ""}`} onClick={() => setClassId("")}>
                  {L("كل الفصول", "All classes")} <b>{mine.length}</b>
                </button>
                {classes.map((x, i) => (
                  <button
                    key={x.c._id}
                    type="button"
                    role="tab"
                    aria-selected={activeClass === x.c._id}
                    className={`tm-chip ${activeClass === x.c._id ? "is-on" : ""}`}
                    onClick={() => setClassId(x.c._id)}
                  >
                    <i style={{ background: hueAt(i) }} aria-hidden="true" />
                    {classLabel(x.c)} <b>{x.n}</b>
                  </button>
                ))}
              </div>

              <div className="nx-seg tm-seg" role="group" aria-label={L("نوع العرض", "View")}>
                <button type="button" className={!showFull ? "is-active" : ""} onClick={() => setFull(false)}>
                  {L("حصصي فقط", "My periods")}
                </button>
                <button
                  type="button"
                  className={showFull ? "is-active" : ""}
                  disabled={!activeClass}
                  title={!activeClass ? L("اختار فصل الأول", "Pick a class first") : undefined}
                  onClick={() => setFull(true)}
                >
                  {L("جدول الفصل كامل", "Full class timetable")}
                </button>
              </div>
            </div>

            {showFull && (
              <p className="tm-note">{L("حصصك ملوّنة، وباقي حصص الفصل باهتة ومعاها اسم المدرس.", "Your periods are colored; other teachers' periods are faded.")}</p>
            )}

            {/* ------- شريط الأيام ------- */}
            <div className="tm-days tm-noscroll" role="tablist" aria-label={L("الأيام", "Days")}>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "week"}
                className={`tm-dtab is-all ${activeView === "week" ? "is-active" : ""}`}
                onClick={() => setView("week")}
              >
                <strong>{L("الأسبوع", "Week")}</strong>
                <small>{L("كله", "All days")}</small>
              </button>
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={activeView === d}
                  className={`tm-dtab ${d === todayIdx ? "is-today" : ""} ${activeView === d ? "is-active" : ""}`}
                  onClick={() => setView(d)}
                >
                  <strong>{dayName(d)}</strong>
                  <small>
                    {d === todayIdx ? L("النهاردة", "Today") : `${myCount(d)} ${periodsWord(myCount(d))}`}
                  </small>
                </button>
              ))}
            </div>

            {/* ------- عرض الأسبوع ------- */}
            {activeView === "week" && (
              <div className="tm-week">
                {days.map((d) => {
                  const list = byDay.get(d) ?? [];
                  const count = myCount(d);
                  return (
                    <section key={d} className={`tm-dcard ${d === todayIdx ? "is-today" : ""}`}>
                      <header className="tm-dcard-h">
                        <h3>{dayName(d)}</h3>
                        {d === todayIdx && <span className="badge badge-amber">{L("النهاردة", "Today")}</span>}
                        <span className="badge badge-blue">{count} {periodsWord(count)}</span>
                      </header>
                      {list.length ? (
                        <div className="tm-dcard-list">{list.map(renderSlot)}</div>
                      ) : (
                        <p className="tm-dfree">{L("يوم فاضي", "Free day")}</p>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            {/* ------- عرض يوم واحد (تايم لاين) ------- */}
            {activeView !== "week" && (
              <ol className="tm-line">
                {(byDay.get(activeView) ?? []).map((s) => (
                  <li key={s._id} className={`tm-row ${isLive(s) ? "is-now" : ""} ${s.mine ? "" : "is-other"}`}>
                    <div className="tm-time-col" dir="ltr">
                      <b>{pad(s.startTime) || `#${s.period}`}</b>
                      {s.endTime && <small>{pad(s.endTime)}</small>}
                    </div>
                    <span className="tm-dot" aria-hidden="true" />
                    {renderSlot(s)}
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </>
  );
}