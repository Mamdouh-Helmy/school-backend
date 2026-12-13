"use client";

// بيحط data-label على كل خلية من عنوان العمود، فالـ CSS يحوّل الجداول لكروت على الموبايل
import { useEffect, useRef, type ReactNode } from "react";

export function ResponsiveTables({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const label = () => {
      root.querySelectorAll("table.data-table").forEach((table) => {
        const heads = Array.from(table.querySelectorAll(":scope > thead > tr > th"), (th) => th.textContent?.trim() ?? "");
        table.querySelectorAll<HTMLTableCellElement>(":scope > tbody > tr > td").forEach((td) => {
          const text = td.colSpan > 1 ? "" : heads[td.cellIndex] ?? "";
          if (td.dataset.label !== text) td.dataset.label = text;
        });
      });
    };

    label();
    // تغيير الـ attributes مش متراقب، فمفيش loop
    const observer = new MutationObserver(label);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);

  return <div ref={ref}>{children}</div>;
}