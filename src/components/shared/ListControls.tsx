"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SearchField } from "@/components/shared/Fields";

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
@media(max-width:560px){.lc-pager{justify-content:center}.lc-info{width:100%;text-align:center}}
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
  return (
    <SearchField
      className="lc-search"
      value={value}
      maxLength={60}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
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