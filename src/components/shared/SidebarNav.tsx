// components/shared/SidebarNav.tsx
"use client";

import { Fragment } from "react";
import type { PortalNavItem } from "@/components/shared/PortalShell";

interface SidebarNavProps {
  items: PortalNavItem[];
  activeTab: string;
  onSelect: (id: string) => void;
}

export function SidebarNav({ items, activeTab, onSelect }: SidebarNavProps) {
  return (
    <nav className="nx-nav" aria-label="Portal Navigation">
      {items.map((item, i) => (
        <Fragment key={item.id}>
          {/* العنوان بيظهر مرة واحدة أول ما المجموعة تتغير */}
          {item.group && item.group !== items[i - 1]?.group && <p className="nx-group">{item.group}</p>}
          <button
            type="button"
            className={`nx-nav-item ${activeTab === item.id ? "is-active" : ""}`}
            aria-current={activeTab === item.id ? "page" : undefined}
            onClick={() => onSelect(item.id)}
          >
            <span className="nx-nav-ico">{item.icon}</span>
            <span className="nx-nav-label">{item.label}</span>
          </button>
        </Fragment>
      ))}
    </nav>
  );
}