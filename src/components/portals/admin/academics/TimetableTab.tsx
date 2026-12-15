"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Minus, Plus, RefreshCw, Trash2, User } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/shared/ConfirmDialog";
import { Select } from "@/components/shared/Select";
import { TimeField } from "@/components/shared/Fields";
import { NoticeBox, classLabel, useNotice, type AssignmentItem, type ClassItem, type TimetableItem } from "./shared";

const MAX_PERIODS = 12;
const DEFAULT_PERIODS = 6;

const TIMES: Record<number, [string, string]> = {
  1: ["08:00", "08:45"],
  2: ["08:45", "09:30"],
  3: ["09:45", "10:30"],
  4: ["10:30", "11:15"],
};
const timesFor = (period: number) => TIMES[period] ?? ["", ""];
const pad = (v = "") => (/^\d:\d{2}$/.test(v) ? `0${v}` : v);

const HUES = ["#ffe47e", "#ffd9e4", "#d6f5ea", "#dbe8ff", "#efe3c8", "#e5dcff"];
const hue = (s: string) => HUES[Array.from(s).reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];

const styles = `
.tt-sum{display:flex;flex-wrap:wrap;gap:.45rem;margin-bottom:1rem}
.tt-sum span{display:inline-flex;align-items:center;gap:.4rem;padding:.25rem .8rem;font-size:.78rem;font-weight:800;color:var(--navy);border-radius:999px;border:1px solid rgba(7,23,61,.08)}
.tt-sum small{font-weight:700;opacity:.7}
.tt-add{display:flex;align-items:flex-end;flex-wrap:wrap;gap:.8rem;margin-bottom:1rem}
.tt-add .form-field{margin:0;min-width:min(200px,100%)}
.tt-days{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:1.1rem;align-items:start}
.tt-day{min-width:0;overflow:hidden;background:#fff;border:1px solid var(--line);border-radius:20px;box-shadow:0 1px 2px rgba(60,40,10,.05)}
.tt-day-h{display:flex;align-items:center;flex-wrap:wrap;gap:.6rem;padding:.7rem .9rem;background:var(--accent-soft);border-bottom:1px dashed var(--line-strong)}
.tt-day-h h3{margin:0;flex:1;min-width:70px;font:700 1.1rem var(--f-display);color:var(--navy)}
.tt-step{display:inline-flex;align-items:center;gap:.35rem;padding:.15rem;background:#fff;border:1.5px solid var(--line);border-radius:999px}
.tt-step button{display:grid;place-items:center;width:28px;height:28px;padding:0;color:var(--navy);background:var(--accent);border:0;border-radius:50%;cursor:pointer}
.tt-step button:disabled{opacity:.4;cursor:not-allowed}
.tt-step b{min-width:3.2rem;text-align:center;font-size:.82rem;color:var(--navy)}
.tt-rm{display:grid;place-items:center;width:32px;height:32px;padding:0;color:#dc2626;background:#fee2e2;border:0;border-radius:50%;cursor:pointer}
.tt-rm:hover{background:#fecaca}
.tt-rows{display:grid;gap:.5rem;padding:.7rem}
.tt-row{display:grid;grid-template-columns:34px minmax(0,1fr);gap:.6rem;align-items:start;padding:.5rem;border:1.5px dashed var(--line);border-radius:14px}
.tt-row.is-set{border-style:solid;border-color:rgba(7,23,61,.08)}
.tt-p{display:grid;place-items:center;width:34px;height:34px;margin-top:.15rem;font:800 .9rem var(--f-body);color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:50%}
.tt-cell{display:grid;gap:.4rem;min-width:0}
.tt-teacher{display:inline-flex;align-items:center;gap:.3rem;font-size:.76rem;font-weight:700;color:var(--ink-2)}
@media(max-width:420px){.tt-row{grid-template-columns:minmax(0,1fr)}.tt-p{width:28px;height:28px;margin:0}}
`;

export function TimetableTab({ classes, ar }: { classes: ClassItem[]; ar: boolean }) {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const [classId, setClassId] = useState("");
  const [version, setVersion] = useState(0);
  const { notice, run, setNotice } = useNotice();
  const selected = classId || classes[0]?._id || "";

  async function sync() {
    const approved = await confirm({
      message: ar
        ? "مدرس كل حصة هيتغيّر حسب توزيع المدرسين، في كل الفصول. تكمل؟"
        : "Every period's teacher will be replaced by the assigned teacher, in all classes. Continue?",
      tone: "neutral",
      confirmLabel: ar ? "مزامنة" : "Sync",
    });
    if (!approved) return;

    const done = await run(async () => {
      const res = await apiFetch<{ created: number; duplicates: number; clashes: string[] }>(
        "/api/admin/timetable/sync",
        { method: "POST" }
      );
      const lines = [ar ? `تمت المزامنة. توزيعات جديدة: ${res.created}` : `Synced. New assignments: ${res.created}`];
      if (res.duplicates) {
        lines.push(
          ar
            ? `مواد ليها أكتر من مدرس (امسح الزيادة من التوزيع): ${res.duplicates}`
            : `Subjects with several teachers: ${res.duplicates}`
        );
      }
      if (res.clashes.length) lines.push(ar ? "تعارضات محتاجة تعديل:" : "Clashes to fix:", ...res.clashes);
      setNotice({ ok: !res.clashes.length, text: lines.join("\n") });
    });
    if (done) setVersion((v) => v + 1);
  }

  return (
    <div className="panel-card">
      <div className="panel-head">
        <h2 className="panel-title">{t.admin.academics.timetableTitle}</h2>
        <div className="filters-row">
          <Select className="form-select" style={{ width: "auto" }} value={selected} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => <option key={c._id} value={c._id}>{classLabel(c)}</option>)}
          </Select>
          <button type="button" className="btn-outline" onClick={sync}>
            <RefreshCw size={15} /> {ar ? "مزامنة مع التوزيع" : "Sync with assignments"}
          </button>
        </div>
      </div>
      <NoticeBox notice={notice} />
      {selected ? (
        <ClassTimetable key={`${selected}-${version}`} classId={selected} ar={ar} />
      ) : (
        <div className="empty-state">{t.common.noData}</div>
      )}
    </div>
  );
}

function ClassTimetable({ classId, ar }: { classId: string; ar: boolean }) {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const { notice, run } = useNotice();
  const [entries, setEntries] = useState<TimetableItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  // الأيام اللي الأدمن ضافها + عدد حصص كل يوم (كل يوم له عدد مختلف)
  const [counts, setCounts] = useState<Record<number, number>>({});
  const L = (a: string, e: string) => (ar ? a : e);

  const fetchData = useCallback(async () => {
    const [tt, asg] = await Promise.all([
      apiFetch<{ items: TimetableItem[] }>(`/api/admin/timetable?schoolClass=${classId}`),
      apiFetch<{ items: AssignmentItem[] }>(`/api/admin/assignments?schoolClass=${classId}`),
    ]);
    const items = tt.items || [];
    setEntries(items);
    setAssignments(asg.items || []);
    // الأيام اللي فيها حصص محفوظة لازم تفضل ظاهرة، وعدد حصصها مش أقل من آخر حصة
    setCounts((prev) => {
      const next = { ...prev };
      for (const e of items) next[e.day] = Math.max(next[e.day] ?? 0, e.period);
      return next;
    });
  }, [classId]);

  useEffect(() => {
    run(fetchData);
  }, [run, fetchData]);

  // المادة الواحدة في الفصل ليها مدرس واحد بس
  const { options, multi } = useMemo(() => {
    const m = new Map<string, { id: string; name: string; teacher: string }>();
    let multi = false;
    for (const a of assignments) {
      const id = a.subject?._id;
      if (!id) continue;
      if (m.has(id)) multi = true;
      else m.set(id, { id, name: a.subject?.name ?? "—", teacher: a.teacher?.name ?? "—" });
    }
    return { options: [...m.values()], multi };
  }, [assignments]);

  const entryAt = useMemo(() => {
    const m = new Map<string, TimetableItem>();
    for (const e of entries) m.set(`${e.day}-${e.period}`, e);
    return m;
  }, [entries]);

  const summary = useMemo(() => {
    const m = new Map<string, { name: string; teacher: string; n: number }>();
    for (const e of entries) {
      const id = e.subject?._id;
      if (!id) continue;
      const cur = m.get(id) ?? { name: e.subject?.name ?? "—", teacher: e.teacher?.name ?? "—", n: 0 };
      cur.n++;
      m.set(id, cur);
    }
    return [...m.values()];
  }, [entries]);

  const activeDays = Object.keys(counts).map(Number).sort((a, b) => a - b);
  const freeDays = t.common.days.map((_: string, i: number) => i).filter((i: number) => counts[i] === undefined);

  const mutate = (fn: () => Promise<void>) =>
    run(async () => {
      await fn();
      await fetchData();
    });

  const del = (e: TimetableItem) => apiFetch(`/api/admin/timetable/${e._id}`, { method: "DELETE" });

  async function removeDay(d: number) {
    const doomed = entries.filter((e) => e.day === d);
    if (doomed.length) {
      const ok = await confirm({
        message: L("هتتمسح كل حصص اليوم ده من الجدول.", "All periods of this day will be deleted."),
        subject: t.common.days[d],
      });
      if (!ok) return;
    }
    await mutate(async () => {
      for (const e of doomed) await del(e);
      setCounts((c) => {
        const next = { ...c };
        delete next[d];
        return next;
      });
    });
  }

  async function setCount(d: number, n: number) {
    if (n < 1 || n > MAX_PERIODS) return;
    const doomed = entries.filter((e) => e.day === d && e.period > n);
    if (doomed.length) {
      const ok = await confirm({
        message: L(`هتتمسح ${doomed.length} حصة بعد الحصة ${n}.`, `${doomed.length} period(s) after period ${n} will be deleted.`),
        subject: t.common.days[d],
      });
      if (!ok) return;
      await mutate(async () => {
        for (const e of doomed) await del(e);
        setCounts((c) => ({ ...c, [d]: n }));
      });
      return;
    }
    setCounts((c) => ({ ...c, [d]: n }));
  }

  // اختيار مادة = حفظ فوري. المدرس بيتحدد من التوزيع (في السيرفر)
  function chooseSubject(day: number, period: number, subject: string) {
    const existing = entryAt.get(`${day}-${period}`);
    return mutate(async () => {
      if (existing && !subject) {
        await del(existing);
      } else if (existing) {
        await apiFetch(`/api/admin/timetable/${existing._id}`, { method: "PATCH", body: JSON.stringify({ subject }) });
      } else if (subject) {
        const [startTime, endTime] = timesFor(period);
        await apiFetch("/api/admin/timetable", {
          method: "POST",
          body: JSON.stringify({ schoolClass: classId, subject, day, period, ...(startTime && { startTime, endTime }) }),
        });
      }
    });
  }

  function saveTime(e: TimetableItem, field: "startTime" | "endTime", value: string) {
    if (!value || pad(e[field]) === value) return;
    return mutate(async () => {
      await apiFetch(`/api/admin/timetable/${e._id}`, { method: "PATCH", body: JSON.stringify({ [field]: value }) });
    });
  }

  return (
    <>
      <style>{styles}</style>
      <NoticeBox notice={notice} />

      {assignments.length === 0 ? (
        <div className="alert-box alert-box--info">
          {ar ? "وزّع المدرسين على الفصل ده الأول من تاب التوزيع." : "Assign teachers to this class first."}
        </div>
      ) : (
        <>
          {multi && (
            <div className="alert-box alert-box--error">
              {ar
                ? "فيه مادة موزّعة على أكتر من مدرس في الفصل ده (بيانات قديمة). امسح الزيادة من تاب التوزيع، المادة ليها مدرس واحد بس."
                : "A subject is assigned to more than one teacher in this class. Remove the extra assignment."}
            </div>
          )}

          {summary.length > 0 && (
            <>
              <h4 className="ov-h3">{L("المواد ومدرسينها (عدد الحصص في الأسبوع)", "Subjects & teachers (periods per week)")}</h4>
              <div className="tt-sum">
                {summary.map((s) => (
                  <span key={s.name} style={{ background: hue(s.name) }}>
                    {s.name} <small>· {s.teacher} · {s.n}</small>
                  </span>
                ))}
              </div>
            </>
          )}

          <div className="tt-add">
            <div className="form-field">
              <label className="form-label">{L("إضافة يوم", "Add a day")}</label>
              <Select
                className="form-select"
                value=""
                disabled={freeDays.length === 0}
                onChange={(e) => e.target.value !== "" && setCounts((c) => ({ ...c, [Number(e.target.value)]: DEFAULT_PERIODS }))}
              >
                <option value="">{freeDays.length ? L("اختار اليوم...", "Pick a day...") : L("كل الأيام مضافة", "All days added")}</option>
                {freeDays.map((i: number) => <option key={i} value={i}>{t.common.days[i]}</option>)}
              </Select>
            </div>
          </div>

          {activeDays.length === 0 ? (
            <div className="empty-state">{L("ضيف يوم من القايمة فوق وابدأ ابني الجدول.", "Add a day above to start building the timetable.")}</div>
          ) : (
            <div className="tt-days">
              {activeDays.map((d) => (
                <section key={d} className="tt-day">
                  <div className="tt-day-h">
                    <h3>{t.common.days[d]}</h3>
                    <div className="tt-step" role="group" aria-label={L("عدد الحصص", "Number of periods")}>
                      <button type="button" disabled={counts[d] <= 1} onClick={() => setCount(d, counts[d] - 1)} aria-label="-"><Minus size={14} /></button>
                      <b>{counts[d]} {L("حصص", "periods")}</b>
                      <button type="button" disabled={counts[d] >= MAX_PERIODS} onClick={() => setCount(d, counts[d] + 1)} aria-label="+"><Plus size={14} /></button>
                    </div>
                    <button type="button" className="tt-rm" onClick={() => removeDay(d)} title={L("حذف اليوم", "Remove day")} aria-label={L("حذف اليوم", "Remove day")}>
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="tt-rows">
                    {Array.from({ length: counts[d] }, (_, i) => i + 1).map((p) => {
                      const e = entryAt.get(`${d}-${p}`);
                      return (
                        <div key={p} className={`tt-row ${e ? "is-set" : ""}`} style={e?.subject ? { background: hue(e.subject.name ?? "") } : undefined}>
                          <span className="tt-p">{p}</span>
                          <div className="tt-cell">
                            <Select className="form-select" value={e?.subject?._id ?? ""} onChange={(ev) => chooseSubject(d, p, ev.target.value)}>
                              <option value="">{L("— فاضية —", "— empty —")}</option>
                              {options.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.teacher}</option>)}
                            </Select>
                            {e && (
                              <>
                                <span className="tt-teacher">
                                  <User size={13} />
                                  {e.teacher?.name ?? L("بدون مدرس", "No teacher")}
                                </span>
                                <div className="tt-times" key={`${e._id}-${e.startTime}-${e.endTime}`}>
                                  <TimeField
                                    compact
                                    clearable={false}
                                    value={pad(e.startTime)}
                                    aria-label={L("من", "From")}
                                    onCommit={(v) => saveTime(e, "startTime", v)}
                                  />
                                  <TimeField
                                    compact
                                    clearable={false}
                                    value={pad(e.endTime)}
                                    aria-label={L("إلى", "To")}
                                    onCommit={(v) => saveTime(e, "endTime", v)}
                                  />
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}