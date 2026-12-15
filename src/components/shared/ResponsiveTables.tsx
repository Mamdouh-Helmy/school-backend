"use client";

// 1) data-label لكل خلية (كروت الموبايل)  2) تقسيم أي جدول طويل لصفحات
import { useEffect, useRef, type ReactNode } from "react";

const PAGE_SIZE = 10;

export function ResponsiveTables({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const bars = new Map<HTMLTableElement, HTMLElement>();
    const pageOf = new WeakMap<HTMLTableElement, number>();

    const paginate = (table: HTMLTableElement) => {
      // الجداول الداخلية، واللي ليها pager من السيرفر، نسيبها
      if (table.parentElement?.closest("table")) return;
      if (table.closest(".panel-card")?.querySelector(".pager")) {
        bars.get(table)?.remove();
        bars.delete(table);
        table.querySelectorAll("tr[data-off]").forEach((tr) => tr.removeAttribute("data-off"));
        return;
      }

      // صف التفاصيل (colspan) بيفضل مع الصف اللي قبله
      const groups: HTMLTableRowElement[][] = [];
      table.querySelectorAll<HTMLTableRowElement>(":scope > tbody > tr").forEach((tr) => {
        const detail = tr.cells.length === 1 && tr.cells[0].colSpan > 1;
        if (detail && groups.length) groups[groups.length - 1].push(tr);
        else groups.push([tr]);
      });

      const total = groups.length;
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const page = Math.min(pageOf.get(table) ?? 1, pages);
      pageOf.set(table, page);
      groups.forEach((rows, i) => {
        const off = Math.floor(i / PAGE_SIZE) !== page - 1;
        rows.forEach((tr) => tr.toggleAttribute("data-off", off));
      });

      let bar = bars.get(table);
      if (pages === 1) {
        bar?.remove();
        bars.delete(table);
        return;
      }
      if (!bar) {
        bar = document.createElement("nav");
        bar.className = "tp";
        (table.closest(".table-scroll") ?? table).after(bar);
        bars.set(table, bar);
      }

      const ar = document.documentElement.lang === "ar";
      const sig = `${page}/${pages}/${total}/${ar}`;
      if (bar.dataset.sig === sig) return;
      bar.dataset.sig = sig;

      const button = (label: string, to: number, disabled = false) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.disabled = disabled;
        if (label === String(page)) b.setAttribute("aria-current", "page");
        b.onclick = () => {
          pageOf.set(table, to);
          paginate(table);
        };
        return b;
      };

      const info = document.createElement("span");
      const from = (page - 1) * PAGE_SIZE + 1;
      const to = Math.min(page * PAGE_SIZE, total);
      info.textContent = ar ? `${from}–${to} من ${total}` : `${from}–${to} of ${total}`;

      const list = document.createElement("div");
      list.append(button(ar ? "السابق" : "Prev", page - 1, page === 1));
      let last = 0;
      for (let n = 1; n <= pages; n++) {
        if (n !== 1 && n !== pages && Math.abs(n - page) > 1) continue;
        if (n - last > 1) list.append("…");
        list.append(button(String(n), n));
        last = n;
      }
      list.append(button(ar ? "التالي" : "Next", page + 1, page === pages));
      bar.replaceChildren(info, list);
    };

    const update = () => {
      bars.forEach((bar, table) => {
        if (!table.isConnected) {
          bar.remove();
          bars.delete(table);
        }
      });
      root.querySelectorAll<HTMLTableElement>("table.data-table").forEach((table) => {
        const heads = Array.from(table.querySelectorAll(":scope > thead > tr > th"), (th) => th.textContent?.trim() ?? "");
        table.querySelectorAll<HTMLTableCellElement>(":scope > tbody > tr > td").forEach((td) => {
          const text = td.colSpan > 1 ? "" : heads[td.cellIndex] ?? "";
          if (td.dataset.label !== text) td.dataset.label = text;
        });
        paginate(table);
      });
    };

    update();
    // تغيير الـ attributes مش متراقب، فمفيش loop
    const observer = new MutationObserver(update);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      bars.forEach((bar) => bar.remove());
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}