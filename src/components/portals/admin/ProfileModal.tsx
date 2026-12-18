"use client";

// src/components/portals/admin/ProfileModal.tsx
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Clock, Phone, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { NotebookLoader } from "@/components/shared/NotebookLoader";

/* ------------------------------------------------------------------ */
/* Types (نفس شكل رد الـ API)                                          */
/* ------------------------------------------------------------------ */

interface Slot { period: number; main: string; sub: string; time: string }
interface ListItem { main: string; sub: string }

type Section =
  | { title: string; kind: "list"; items: ListItem[] }
  | { title: string; kind: "week"; days: { day: string; slots: Slot[] }[] };

interface Profile {
  name: string;
  role: string;
  username: string;
  status: "active" | "suspended";
  facts: [string, string][];
  stats: { label: string; value: string }[];
  sections: Section[];
}

interface Pane { id: string; label: string; count?: number; content: ReactNode }

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const HUES = ["#ffe47e", "#ffd9e4", "#d6f5ea", "#dbe8ff", "#efe3c8", "#e5dcff"];
const hue = (s: string) => HUES[Array.from(s).reduce((sum, c) => sum + c.charCodeAt(0), 0) % HUES.length];
const initial = (name: string) => Array.from(name)[0] ?? "?";
const isPhone = (v: string) => /^\+?[\d\s-]{8,}$/.test(v.trim());

/* ------------------------------------------------------------------ */
/* Panes                                                               */
/* ------------------------------------------------------------------ */

function FactsPane({ facts }: { facts: Profile["facts"] }) {
  return (
    <dl className="pf-facts">
      {facts.map(([label, value]) => (
        <div key={label} className="pf-fact">
          <dt>{label}</dt>
          <dd>
            {isPhone(value) ? (
              <a href={`tel:${value.replace(/\s/g, "")}`} dir="ltr">
                <Phone size={13} /> {value}
              </a>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ListPane({ items }: { items: ListItem[] }) {
  return (
    <div className="pf-list">
      {items.map((x, i) => (
        <div key={i} className="pf-item">
          <span className="pf-dot" style={{ background: hue(x.main) }} aria-hidden="true">
            {initial(x.main)}
          </span>
          <div>
            <b>{x.main}</b>
            {x.sub && <small>{x.sub}</small>}
          </div>
        </div>
      ))}
    </div>
  );
}

function WeekPane({ days }: { days: { day: string; slots: Slot[] }[] }) {
  return (
    <div className="pf-week">
      {days.map((d) => (
        <section key={d.day} className="pf-day">
          <header className="pf-day-h">
            {d.day}
            <small>{d.slots.length} حصص</small>
          </header>
          <ul className="pf-slots">
            {d.slots.map((s) => (
              <li key={s.period} className="pf-slot" style={{ background: hue(s.main) }}>
                <span className="pf-n">{s.period}</span>
                <div>
                  <b>{s.main}</b>
                  <small>
                    {s.sub && <span>{s.sub}</span>}
                    {s.time && (
                      <span className="pf-time" dir="ltr">
                        <Clock size={11} /> {s.time}
                      </span>
                    )}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function ProfileModal({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    apiFetch<Profile>(`/api/admin/users/${userId}/profile`, {
      loadingLabel: ar ? "جاري عرض بيانات الملف..." : "Loading profile...",
    })
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : t.common.errorGeneric));
  }, [userId, t.common.errorGeneric, ar]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const panes = useMemo<Pane[]>(() => {
    if (!data) return [];
    const empty = <div className="pf-empty">{t.common.noData}</div>;
    const result: Pane[] = [];

    if (data.facts.length) {
      result.push({ id: "facts", label: "البيانات", content: <FactsPane facts={data.facts} /> });
    }
    data.sections.forEach((s, i) => {
      if (s.kind === "list") {
        result.push({
          id: `s${i}`,
          label: s.title,
          count: s.items.length,
          content: s.items.length ? <ListPane items={s.items} /> : empty,
        });
      } else {
        result.push({
          id: `s${i}`,
          label: s.title,
          count: s.days.reduce((n, d) => n + d.slots.length, 0),
          content: s.days.length ? <WeekPane days={s.days} /> : empty,
        });
      }
    });
    return result;
  }, [data, t.common.noData]);

  const active = panes[Math.min(tab, panes.length - 1)];
  const roleLabel = data ? t.common.roleLabels[data.role as keyof typeof t.common.roleLabels] ?? data.role : "";
  const isActive = data?.status === "active";

  return (
    <div className="pf-back" onClick={onClose}>
      <style>{styles}</style>
      <div className="pf" role="dialog" aria-modal="true" aria-label={data?.name} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pf-x" onClick={onClose} aria-label={t.common.close}>
          <X size={18} />
        </button>

        {/* ---------- الهيدر ---------- */}
        <header className="pf-head">
          <span className="pf-av" aria-hidden="true">{data ? initial(data.name) : "…"}</span>

          <div className="pf-id">
            <h3 className="pf-name">{data?.name ?? "جاري التحميل..."}</h3>
            {data && (
              <>
                <span className="pf-user" dir="ltr">@{data.username}</span>
                <div className="pf-chips">
                  <span className="pf-chip">{roleLabel}</span>
                  <span className={`pf-chip ${isActive ? "" : "is-off"}`}>
                    <i /> {isActive ? "نشط" : "موقوف"}
                  </span>
                </div>
              </>
            )}
          </div>

          {data && data.stats.length > 0 && (
            <div className="pf-stats">
              {data.stats.map((s) => (
                <div key={s.label} className="pf-stat">
                  <b>{s.value}</b>
                  <small>{s.label}</small>
                </div>
              ))}
            </div>
          )}
        </header>

        {/* ---------- التابات ---------- */}
        {panes.length > 0 && (
          <nav className="pf-tabs" role="tablist">
            {panes.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={p === active}
                className={`pf-tab ${p === active ? "is-on" : ""}`}
                onClick={() => setTab(i)}
              >
                {p.label}
                {p.count !== undefined && <b>{p.count}</b>}
              </button>
            ))}
          </nav>
        )}

        {/* ---------- المحتوى ---------- */}
        <div className="pf-body">
          {error && <div className="alert-box alert-box--error">{error}</div>}
          {!data && !error && (
            <NotebookLoader
              variant="card"
              label={ar ? "جاري عرض البيانات..." : "Loading profile..."}
              sublabel={ar ? "بنجهّز ملف الطالب والجدول والنتائج" : "Gathering student profile & records"}
            />
          )}
          {active?.content}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const styles = `
@keyframes pf-in{from{opacity:0;transform:translateY(20px) scale(.98)}to{opacity:1;transform:none}}
@keyframes pf-shim{to{background-position:-200% 0}}

.pf-back{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:1rem;background:rgba(7,23,61,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.pf{position:relative;display:flex;flex-direction:column;width:min(880px,100%);height:min(680px,92dvh);overflow:hidden;background:#fffdf6;border-radius:26px;
  box-shadow:0 8px 0 var(--accent,#ffc43c),0 30px 60px rgba(0,0,0,.3);animation:pf-in .3s cubic-bezier(.2,.8,.2,1) backwards}

/* زر الإغلاق */
.pf-x{position:absolute;top:1rem;inset-inline-end:1rem;z-index:3;display:grid;place-items:center;width:38px;height:38px;border:0;border-radius:50%;background:#fff;color:var(--navy,#07173d);cursor:pointer;transition:background .2s,rotate .2s}
.pf-x:hover{background:var(--accent,#ffc43c);rotate:90deg}
.pf-x:focus-visible,.pf-tab:focus-visible{outline:3px solid var(--blue,#1b5cff);outline-offset:2px}

/* الهيدر: الديكور متقصوص جواه بس */
.pf-head{position:relative;flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:1rem 1.4rem;padding:1.5rem;padding-inline-end:4.2rem;color:#fff;background:var(--navy,#07173d);overflow:hidden;isolation:isolate}
.pf-head::before{content:"";position:absolute;z-index:-1;width:220px;height:220px;top:-120px;inset-inline-start:-60px;background:var(--accent,#ffc43c);border-radius:58% 42% 55% 45%/46% 54% 46% 54%;opacity:.95}
.pf-head::after{content:"";position:absolute;z-index:-1;inset:0;background-image:radial-gradient(rgba(255,255,255,.12) 1.5px,transparent 1.5px);background-size:20px 20px;mask-image:linear-gradient(to left,#000,transparent 70%);-webkit-mask-image:linear-gradient(to left,#000,transparent 70%)}

.pf-av{flex:none;display:grid;place-items:center;width:84px;height:84px;font:800 2.3rem var(--f-display,inherit);color:var(--navy,#07173d);background:#ffe47e;border:4px solid #fffdf6;border-radius:58% 42% 55% 45%/46% 54% 46% 54%;rotate:-4deg}
.pf-id{flex:1 1 200px;min-width:0}
.pf-name{margin:0;font:700 1.45rem/1.4 var(--f-display,inherit);color:#fff;overflow-wrap:anywhere}
.pf-user{display:block;font-size:.8rem;font-weight:700;color:rgba(255,255,255,.65)}
.pf-chips{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.6rem}
.pf-chip{display:inline-flex;align-items:center;gap:.35rem;padding:.2rem .8rem;font-size:.78rem;font-weight:800;color:var(--navy,#07173d);background:#fffdf6;border-radius:999px}
.pf-chip i{width:8px;height:8px;border-radius:50%;background:#16a34a}
.pf-chip.is-off i{background:#e11d48}

.pf-stats{display:flex;flex-wrap:wrap;gap:.5rem}
.pf-stat{min-width:78px;padding:.5rem .8rem;text-align:center;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);border-radius:16px}
.pf-stat b{display:block;font:700 1.4rem/1.1 var(--f-display,inherit);color:#ffe47e}
.pf-stat small{font-size:.72rem;font-weight:700;color:rgba(255,255,255,.78)}

/* التابات */
.pf-tabs{flex:none;display:flex;gap:.4rem;padding:.9rem 1.5rem .6rem;overflow-x:auto;scrollbar-width:none}
.pf-tabs::-webkit-scrollbar{display:none}
.pf-tab{flex:none;display:inline-flex;align-items:center;gap:.4rem;padding:.45rem 1rem;font:800 .84rem var(--f-body,inherit);color:#5b6b84;background:#fff;border:1.5px solid #e8e1cc;border-radius:999px;cursor:pointer;transition:background .2s,color .2s}
.pf-tab:hover{color:var(--navy,#07173d)}
.pf-tab.is-on{color:#fff;background:var(--navy,#07173d);border-color:var(--navy,#07173d)}
.pf-tab b{padding:0 .45rem;font-size:.72rem;color:var(--navy,#07173d);background:var(--accent,#ffc43c);border-radius:999px}

/* الجسم: الوحيد اللي بيسكرول */
.pf-body{flex:1;min-height:0;overflow-y:auto;padding:.6rem 1.5rem 1.5rem}
.pf-empty{padding:2rem 1rem;text-align:center;font-weight:700;color:#5b6b84;background:#faf6ea;border:1.5px dashed #e8e1cc;border-radius:16px}
.pf-skel{height:70px;margin-bottom:.7rem;border:1px solid #e8e1cc;border-radius:16px;background:linear-gradient(100deg,#fff 30%,#faf6ea 50%,#fff 70%) 0 0/200% 100%;animation:pf-shim 1.4s linear infinite}

/* البيانات */
.pf-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:.7rem;margin:0}
.pf-fact{--c:#ffc43c;min-width:0;padding:.7rem .9rem;background:#fff;border:1px solid #e8e1cc;border-inline-start:5px solid var(--c);border-radius:16px}
.pf-fact:nth-child(4n+2){--c:#ff9db8}
.pf-fact:nth-child(4n+3){--c:#7fd6b5}
.pf-fact:nth-child(4n+4){--c:#8fb4ff}
.pf-fact dt{font-size:.74rem;font-weight:700;color:#5b6b84}
.pf-fact dd{margin:.1rem 0 0;font-weight:800;color:var(--navy,#07173d);overflow-wrap:anywhere}
.pf-fact a{display:inline-flex;align-items:center;gap:.35rem;color:var(--blue,#1b5cff);text-decoration:none}
.pf-fact a:hover{text-decoration:underline}

/* قوايم */
.pf-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.6rem}
.pf-item{display:flex;align-items:center;gap:.7rem;min-width:0;padding:.6rem .75rem;background:#fff;border:1px solid #e8e1cc;border-radius:16px}
.pf-dot{flex:none;display:grid;place-items:center;width:40px;height:40px;font:800 1rem var(--f-display,inherit);color:var(--navy,#07173d);border-radius:58% 42% 55% 45%/46% 54% 46% 54%}
.pf-item div{min-width:0}
.pf-item b{display:block;font-size:.88rem;line-height:1.5;color:var(--navy,#07173d);overflow-wrap:anywhere}
.pf-item small{display:block;font-size:.76rem;font-weight:600;color:#5b6b84;overflow-wrap:anywhere}

/* الجدول الأسبوعي */
.pf-week{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:.8rem;align-items:start}
.pf-day{overflow:hidden;background:#fff;border:1px solid #e8e1cc;border-radius:20px}
.pf-day-h{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.55rem .9rem;font:700 1rem var(--f-display,inherit);color:var(--navy,#07173d);background:#fff3cf;border-bottom:1px dashed #e6d79b}
.pf-day-h small{padding:.05rem .55rem;font:800 .72rem var(--f-body,inherit);color:#fff;background:var(--navy,#07173d);border-radius:999px}
.pf-slots{display:grid;gap:.35rem;margin:0;padding:.55rem;list-style:none}
.pf-slot{display:grid;grid-template-columns:28px minmax(0,1fr);gap:.55rem;align-items:center;padding:.4rem .5rem;border-radius:12px}
.pf-n{display:grid;place-items:center;width:28px;height:28px;font:800 .8rem var(--f-body,inherit);color:var(--navy,#07173d);background:rgba(255,255,255,.8);border-radius:50%}
.pf-slot b{display:block;font-size:.86rem;line-height:1.4;color:var(--navy,#07173d);overflow-wrap:anywhere}
.pf-slot small{display:flex;align-items:center;flex-wrap:wrap;gap:.2rem .5rem;font-size:.72rem;font-weight:600;color:#44526d}
.pf-time{display:inline-flex;align-items:center;gap:3px}

@media (max-width:640px){
  .pf{height:94dvh;border-radius:22px}
  .pf-head{padding:1.1rem 1rem;padding-inline-end:3.8rem;gap:.8rem 1rem}
  .pf-av{width:60px;height:60px;font-size:1.6rem;border-width:3px}
  .pf-name{font-size:1.15rem}
  .pf-stats{width:100%}
  .pf-stat{flex:1;min-width:0;padding:.4rem}
  .pf-stat b{font-size:1.15rem}
  .pf-tabs{padding-inline:1rem}
  .pf-body{padding-inline:1rem}
}
@media (prefers-reduced-motion:reduce){.pf,.pf-skel{animation:none}.pf-x{transition:none}}
`;