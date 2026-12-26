"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectProps {
  options: MultiSelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  "aria-label"?: string;
}

export function MultiSelect({
  options,
  value,
  onChange,
  placeholder,
  disabled = false,
  "aria-label": ariaLabel,
}: MultiSelectProps) {
  const { lang, dir } = useLanguage();
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const allSelected = options.length > 0 && value.length === options.length;
  const selectedLabels = options.filter((o) => value.includes(o.value)).map((o) => o.label);

  let displayText = placeholder ?? (ar ? "اختر..." : "Select...");
  if (selectedLabels.length === 1) {
    displayText = selectedLabels[0];
  } else if (allSelected && options.length > 1) {
    displayText = ar ? `كل الفصول (${options.length})` : `All classes (${options.length})`;
  } else if (selectedLabels.length > 1) {
    displayText = ar
      ? `${selectedLabels.length} فصول محددة (${selectedLabels.slice(0, 2).join("، ")}${selectedLabels.length > 2 ? "..." : ""})`
      : `${selectedLabels.length} selected`;
  }

  function toggle(val: string) {
    onChange(value.includes(val) ? value.filter((x) => x !== val) : [...value, val]);
  }

  return (
    <div ref={rootRef} dir={dir} style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        data-state={open ? "open" : "closed"}
        data-placeholder={value.length === 0 ? "" : undefined}
        className="ui-select-trigger"
        onClick={() => !disabled && setOpen((o) => !o)}
      >
        <span>{displayText}</span>
        <span className="ui-select-chevron" aria-hidden="true">
          <ChevronDown size={15} />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="ui-select-content"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            insetInlineStart: 0,
            width: "100%",
            minWidth: 220,
            maxHeight: 280,
            display: "flex",
            flexDirection: "column",
            zIndex: 220,
          }}
        >
          {options.length > 1 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.45rem 0.7rem",
                borderBottom: "1px solid #ece3ce",
                background: "#faf6ea",
              }}
            >
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#5b6b84" }}>
                {ar ? `المحدد: ${value.length} من ${options.length}` : `${value.length} / ${options.length} selected`}
              </span>
              <button
                type="button"
                className="btn-outline"
                style={{ padding: "0.18rem 0.55rem", fontSize: "0.72rem", borderRadius: 999 }}
                onClick={() => onChange(allSelected ? [] : options.map((o) => o.value))}
              >
                {allSelected ? (ar ? "إلغاء الكل" : "Clear all") : ar ? "تحديد الكل" : "Select all"}
              </button>
            </div>
          )}

          <div className="ui-select-viewport" style={{ overflowY: "auto", maxHeight: 225 }}>
            {options.length === 0 ? (
              <div style={{ padding: "0.75rem", fontSize: "0.82rem", color: "var(--muted)", textAlign: "center" }}>
                {ar ? "لا توجد فصول" : "No classes"}
              </div>
            ) : (
              options.map((o) => {
                const checked = value.includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    data-state={checked ? "checked" : "unchecked"}
                    className="ui-select-item"
                    style={{ width: "100%", border: 0, background: checked ? "#fff3cf" : "transparent", textAlign: "start" }}
                    onClick={() => toggle(o.value)}
                  >
                    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{o.label}</span>
                    <span
                      className="ui-select-check"
                      aria-hidden="true"
                      style={
                        checked
                          ? undefined
                          : { background: "#fff", border: "1.5px solid #cbd5e1" }
                      }
                    >
                      {checked && <Check size={13} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
