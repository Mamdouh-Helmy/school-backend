"use client";

/**
 * Drop-in replacement for the native <select>, built on Radix UI Select.
 * نفس الاستخدام القديم بالظبط:
 *   <Select value={x} onChange={(e) => setX(e.target.value)}>
 *     <option value="a">A</option>
 *   </Select>
 * (الـ option الفاضية value="" مدعومة، والـ Fragment مدعوم)
 */
import * as RS from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import {
  Children,
  Fragment,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { useLanguage } from "@/context/LanguageContext";

const EMPTY = "__empty__"; // Radix مش بيقبل value=""

interface Opt {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

interface SelectProps {
  value: string | number;
  onChange: (e: { target: { value: string } }) => void;
  children: ReactNode;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  style?: CSSProperties;
  title?: string;
  "aria-label"?: string;
}

/** يفرد الـ Fragments ويتخطى false / null / النصوص */
function flatten(children: ReactNode): ReactElement[] {
  return Children.toArray(children).flatMap((c) => {
    if (!isValidElement(c)) return [];
    if (c.type === Fragment) return flatten((c.props as { children?: ReactNode }).children);
    return [c as ReactElement];
  });
}

function parseOptions(children: ReactNode): Opt[] {
  return flatten(children).map((c) => {
    const p = c.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
    return { value: String(p.value ?? ""), label: p.children, disabled: p.disabled };
  });
}

export function Select({
  value,
  onChange,
  children,
  placeholder,
  disabled,
  required,
  className,
  style,
  title,
  "aria-label": ariaLabel,
}: SelectProps) {
  const { dir } = useLanguage();
  const opts = parseOptions(children);
  const v = String(value ?? "");
  const hasEmpty = opts.some((o) => o.value === "");
  const current = v === "" ? (hasEmpty ? EMPTY : "") : v;
  const extra = (className ?? "").replace("form-select", "").trim();

  return (
    <RS.Root
      value={current}
      onValueChange={(next) => onChange({ target: { value: next === EMPTY ? "" : next } })}
      disabled={disabled}
      required={required}
      dir={dir}
    >
      <RS.Trigger className={`ui-select-trigger ${extra}`} style={style} title={title} aria-label={ariaLabel}>
        <RS.Value placeholder={placeholder ?? "—"} />
        <RS.Icon className="ui-select-chevron">
          <ChevronDown size={15} />
        </RS.Icon>
      </RS.Trigger>

      <RS.Portal>
        <RS.Content className="ui-select-content" position="popper" sideOffset={6} collisionPadding={12} dir={dir}>
          <RS.ScrollUpButton className="ui-select-scroll">
            <ChevronUp size={14} />
          </RS.ScrollUpButton>
          <RS.Viewport className="ui-select-viewport">
            {opts.map((o, i) => (
              <RS.Item
                key={`${o.value}-${i}`}
                value={o.value === "" ? EMPTY : o.value}
                disabled={o.disabled}
                className="ui-select-item"
              >
                <RS.ItemText>{o.label}</RS.ItemText>
                <RS.ItemIndicator className="ui-select-check">
                  <Check size={13} strokeWidth={3} />
                </RS.ItemIndicator>
              </RS.Item>
            ))}
          </RS.Viewport>
          <RS.ScrollDownButton className="ui-select-scroll">
            <ChevronDown size={14} />
          </RS.ScrollDownButton>
        </RS.Content>
      </RS.Portal>
    </RS.Root>
  );
}