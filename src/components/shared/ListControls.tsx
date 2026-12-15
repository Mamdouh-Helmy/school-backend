"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

/** يرجّع القيمة بعد ما المستخدم يوقف كتابة */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** 1 … 7 8 9 … 400 */
function windowed(page: number, pages: number): (number | "…")[] {
  const nums = [...new Set([1, pages, page - 1, page, page + 1])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

const styles = `
.lc-search{position:relative;display:flex;align-items:center;flex:1 1 260px;min-width:220px;max-width:380px}
.lc-search > svg{position:absolute;inset-inline-start:.85rem;color:var(--muted);pointer-events:none}
.lc-search input{padding-inline:2.4rem}
.lc-clear{position:absolute;inset-inline-end:.45rem;display:grid;place-items:center;width:26px;height:26px;padding:0;color:var(--muted);background:var(--paper-soft);border:0;border-radius:50%;cursor:pointer}
.lc-clear:hover{color:#dc2626;background:#fee2e2}
.lc-meta{margin:0 0 .8rem;font-size:.82rem;font-weight:700;color:var(--muted)}
.lc-meta b{color:var(--navy)}
.lc-loading{opacity:.5;pointer-events:none;transition:opacity .15s}
.lc-pager{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.8rem;margin-top:1rem}
.lc-info{font-size:.82rem;font-weight:700;color:var(--muted)}
.lc-nums{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem}
.lc-pg{display:grid;place-items:center;min-width:36px;height:36px;padding:0 .5rem;font:800 .84rem var(--f-body);color:var(--navy);background:#fff;border:1.5px solid var(--line);border-radius:12px;cursor:pointer;transition:background .2s}
.lc-pg:hover:not(:disabled){background:var(--accent-soft)}
.lc-pg:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.lc-pg:disabled{opacity:.4;cursor:not-allowed}
.lc-pg.is-on{color:var(--navy);background:var(--accent);border-color:var(--navy)}
.lc-gap{padding:0 .2rem;color:var(--muted);font-weight:800}
`;

export function ListStyles() {
  return <style>{styles}</style>;
}

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const { t } = useLanguage();
  return (
    <div className="lc-search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        className="form-input"
        style={{ width: "100%" }}
        value={value}
        maxLength={60}
        placeholder={placeholder ?? t.common.search}
        aria-label={placeholder ?? t.common.search}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className="lc-clear" onClick={() => onChange("")} aria-label={t.common.close}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function Pager({
  page,
  total,
  limit,
  onPage,
}: {
  page: number;
  total: number;
  limit: number;
  onPage: (p: number) => void;
}) {
  const { lang, dir } = useLanguage();
  const ar = lang === "ar";
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total <= limit) return null;

  const fmt = (n: number) => n.toLocaleString(ar ? "ar-EG" : "en-US");
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const Prev = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Next = dir === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <nav className="lc-pager" aria-label={ar ? "الصفحات" : "Pagination"}>
      <span className="lc-info">
        {ar ? `عرض ${fmt(from)}–${fmt(to)} من ${fmt(total)}` : `Showing ${fmt(from)}–${fmt(to)} of ${fmt(total)}`}
      </span>
      <div className="lc-nums">
        <button type="button" className="lc-pg" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={ar ? "السابق" : "Previous"}>
          <Prev size={16} />
        </button>
        {windowed(page, pages).map((n, i) =>
          n === "…" ? (
            <span key={`g${i}`} className="lc-gap">…</span>
          ) : (
            <button key={n} type="button" className={`lc-pg ${n === page ? "is-on" : ""}`} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>
              {fmt(n)}
            </button>
          )
        )}
        <button type="button" className="lc-pg" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={ar ? "التالي" : "Next"}>
          <Next size={16} />
        </button>
      </div>
    </nav>
  );
}