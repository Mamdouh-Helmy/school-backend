// components/shared/SidebarNav.tsx
"use client";

// "فواصل الكشكول": لسان بلون الصفحة بيتزحلق على العنصر النشط ويلحم السايدبار بالمحتوى
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { PortalNavItem } from "@/components/shared/PortalShell";

interface SidebarNavProps {
  items: PortalNavItem[];
  activeTab: string;
  onSelect: (id: string) => void;
}

const STICKERS = ["#ffc43c", "#ff9fba", "#7fe0bd", "#9dbdff", "#c9b3ff"];

export function SidebarNav({ items, activeTab, onSelect }: SidebarNavProps) {
  const navRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<{ y: number; h: number } | null>(null);

  const measure = () => {
    const el = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const next = el ? { y: el.offsetTop, h: el.offsetHeight } : null;
    setTab((prev) => (prev?.y === next?.y && prev?.h === next?.h ? prev : next));
  };

  // بعد كل render (تغيير التبويب أو اللغة) نحدّث مكان اللسان
  useLayoutEffect(measure);

  // ولو المقاس اتغير (تحميل الخط / تغيير الشاشة)
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    nav.querySelectorAll("button").forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [items.length]);

  // العنصر النشط يفضل ظاهر لو القايمة طويلة (من غير ما نحرك الصفحة نفسها)
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !el) return;
    const top = el.offsetTop - 20;
    const bottom = el.offsetTop + el.offsetHeight + 20;
    if (top < nav.scrollTop) nav.scrollTop = top;
    else if (bottom > nav.scrollTop + nav.clientHeight) nav.scrollTop = bottom - nav.clientHeight;
  }, [activeTab]);

  return (
    <nav ref={navRef} className="nx-nav" aria-label="Portal Navigation">
      {tab && <span className="nx-tab" aria-hidden="true" style={{ height: tab.h, translate: `0 ${tab.y}px` }} />}

      {items.map((item, i) => (
        <Fragment key={item.id}>
          {item.group && item.group !== items[i - 1]?.group && <p className="nx-group">{item.group}</p>}
          <button
            type="button"
            className={`nx-nav-item ${activeTab === item.id ? "is-active" : ""}`}
            aria-current={activeTab === item.id ? "page" : undefined}
            onClick={() => onSelect(item.id)}
            style={{ "--s": STICKERS[i % STICKERS.length] } as CSSProperties}
          >
            <span className="nx-nav-ico">{item.icon}</span>
            <span className="nx-nav-label">{item.label}</span>
          </button>
        </Fragment>
      ))}
    </nav>
  );
}