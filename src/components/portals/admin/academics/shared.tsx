"use client";

import { useCallback, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";

export interface ClassItem { _id: string; name: string; grade: string; year: string }
export interface SubjectItem { _id: string; name: string; code?: string }
export interface TeacherItem { _id: string; name: string }
type Ref = { _id: string; name: string };

export interface AssignmentItem {
  _id: string;
  teacher?: Ref;
  schoolClass?: Ref & { grade: string };
  subject?: Ref;
}

export interface TimetableItem {
  _id: string;
  day: number;
  period: number;
  startTime?: string;
  endTime?: string;
  subject?: Ref;
  teacher?: Ref;
}

export const PAGE_SIZE = 10;

export const classLabel = (c?: { grade: string; name: string }) => (c ? `${c.grade} · ${c.name}` : "—");

type Notice = { ok: boolean; text: string } | null;

/** ينفّذ طلب ويعرض رسالة النجاح / الخطأ */
export function useNotice() {
  const { t } = useLanguage();
  const [notice, setNotice] = useState<Notice>(null);
  const run = useCallback(
    async (task: () => Promise<unknown>, success?: string) => {
      setNotice(null);
      try {
        await task();
        if (success) setNotice({ ok: true, text: success });
        return true;
      } catch (err) {
        setNotice({ ok: false, text: err instanceof Error ? err.message : t.common.errorGeneric });
        return false;
      }
    },
    [t.common.errorGeneric]
  );
  return { notice, run, setNotice };
}

export function NoticeBox({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <div className={`alert-box alert-box--${notice.ok ? "success" : "error"}`} role="alert" style={{ whiteSpace: "pre-line" }}>
      {notice.text}
    </div>
  );
}

/** بحث + صفحات لقايمة موجودة في المتصفح */
export function usePaged<T>(list: T[], toText: (item: T) => string) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const needle = q.trim().toLowerCase();
  const found = needle ? list.filter((x) => toText(x).toLowerCase().includes(needle)) : list;
  const current = Math.min(page, Math.max(1, Math.ceil(found.length / PAGE_SIZE)));

  return {
    q,
    search: (value: string) => { setQ(value); setPage(1); },
    rows: found.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    total: found.length,
    page: current,
    setPage,
  };
}

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const { t } = useLanguage();
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <span className="pager-info">{t.common.page} {page} {t.common.of} {pages}</span>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button type="button" className="btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t.common.prev}</button>
        <button type="button" className="btn-outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t.common.next}</button>
      </div>
    </div>
  );
}
