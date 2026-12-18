"use client";

/**
 * مكتبة الحقول المخصصة (بديل input / textarea / date / time / color / checkbox).
 * كلها بنفس توقيع الـ Select: onChange={(e) => setX(e.target.value)}
 * الستايل في app/fields.css
 *
 * رسائل التحقق: بدل فقاعة المتصفح الافتراضية، كل حقل بيعرض Tip مخصص
 * تحته (ar/en). تقدر تغيّر النص بـ errorMessage على أي حقل.
 */
import { createPortal } from "react-dom";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as RKeyboardEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from "react";
import {
  AlertCircle,
  Calendar,
  Check as CheckIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Eye,
  EyeOff,
  Minus,
  Palette,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export type FieldChange = { target: { value: string } };

interface Common {
  id?: string;
  name?: string;
  className?: string;
  style?: CSSProperties;
  title?: string;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  /** يستبدل رسالة التحقق الافتراضية */
  errorMessage?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");
const strip = (c?: string) => (c ?? "").replace(/\bform-(input|select|textarea)\b/g, "").trim();
const evt = (value: string): FieldChange => ({ target: { value } });
const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayISO = () => {
  const t = new Date();
  return toISO(t.getFullYear(), t.getMonth(), t.getDate());
};
function parseISO(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}

/* ------------------------------------------------------------------ */
/* Validation: رسالة مخصصة بدل فقاعة المتصفح                            */
/* ------------------------------------------------------------------ */

type Kind = "text" | "number" | "area" | "date" | "time";
type Validatable = HTMLInputElement | HTMLTextAreaElement;

function messageFor(el: Validatable, ar: boolean, kind: Kind): string {
  const v = el.validity;

  if (v.valueMissing) {
    switch (kind) {
      case "date":
        return ar ? "اختار التاريخ الأول" : "Please pick a date";
      case "time":
        return ar ? "اختار الوقت الأول" : "Please pick a time";
      case "number":
        return ar ? "اكتب رقم الأول" : "Please enter a number";
      case "area":
        return ar ? "اكتب النص هنا، الحقل ده مطلوب" : "This field can't be empty";
      default:
        return ar ? "الحقل ده مطلوب، اكتب البيانات الأول" : "This field is required";
    }
  }
  if (v.tooShort) {
    return ar ? `لازم تكتب ${el.minLength} أحرف على الأقل` : `Enter at least ${el.minLength} characters`;
  }
  if (v.tooLong) {
    return ar ? `الحد الأقصى ${el.maxLength} حرف` : `Maximum ${el.maxLength} characters`;
  }
  if (v.typeMismatch) {
    const type = (el as HTMLInputElement).type;
    if (type === "email") return ar ? "اكتب إيميل صحيح، مثلاً name@example.com" : "Enter a valid email, e.g. name@example.com";
    if (type === "url") return ar ? "اكتب رابط صحيح يبدأ بـ https://" : "Enter a valid link starting with https://";
    return ar ? "القيمة دي مش بالشكل المطلوب" : "This value has the wrong format";
  }
  if (v.patternMismatch) {
    return ar ? "الصيغة مش مظبوطة، راجع اللي كتبته" : "That format isn't valid, please check it";
  }
  return ar ? "القيمة دي مش صحيحة" : "This value isn't valid";
}

function useFieldError(opts: { ar: boolean; kind: Kind; custom?: string; value: string | number | undefined }) {
  const { ar, kind, custom, value } = opts;
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const uid = useId();

  // أول ما القيمة تتغير الرسالة تختفي
  useEffect(() => {
    setError(null);
  }, [value]);

  const onInvalid = useCallback(
    (e: SyntheticEvent<Validatable>, focusEl?: HTMLElement | null) => {
      e.preventDefault(); // يمنع فقاعة المتصفح
      const el = e.currentTarget;
      setError(custom ?? messageFor(el, ar, kind));
      setTick((n) => n + 1);

      // أول حقل غلط في الفورم هو اللي ياخد الفوكس (المتصفح مش هيعملها لأننا منعنا الفقاعة)
      const form = el.form;
      if (!form || form.querySelector(":invalid") === el) {
        const target = focusEl ?? el;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    },
    [ar, kind, custom]
  );

  return { error, tick, tipId: `${uid}-err`, onInvalid };
}

function Tip({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <span id={id} className="ui-tip" role="alert">
      <AlertCircle size={14} aria-hidden="true" />
      <span>{message}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* TextField / SearchField                                             */
/* ------------------------------------------------------------------ */

export interface TextFieldProps extends Common {
  value: string;
  onChange: (e: FieldChange) => void;
  type?: "text" | "search" | "password" | "email" | "tel" | "url";
  placeholder?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email" | "url" | "search";
  autoComplete?: string;
  dir?: "ltr" | "rtl" | "auto";
  icon?: ReactNode;
  clearable?: boolean;
  onBlur?: () => void;
  onKeyDown?: (e: RKeyboardEvent<HTMLInputElement>) => void;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(p, ref) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [reveal, setReveal] = useState(false);
  const v = useFieldError({ ar, kind: "text", custom: p.errorMessage, value: p.value });
  const isPwd = p.type === "password";
  const type = isPwd ? (reveal ? "text" : "password") : !p.type || p.type === "search" ? "text" : p.type;
  const canClear = !!p.clearable && !!p.value && !p.disabled;
  const invalid = !!p["aria-invalid"] || !!v.error;

  return (
    <span
      className={cx("ui-field", strip(p.className))}
      style={p.style}
      data-disabled={p.disabled || undefined}
      data-invalid={invalid || undefined}
    >
      {p.icon && <span className="ui-field-ico" aria-hidden="true">{p.icon}</span>}
      <input
        ref={ref}
        id={p.id}
        name={p.name}
        type={type}
        className="ui-field-input"
        value={p.value}
        placeholder={p.placeholder}
        disabled={p.disabled}
        required={p.required}
        autoFocus={p.autoFocus}
        maxLength={p.maxLength}
        minLength={p.minLength}
        pattern={p.pattern}
        inputMode={p.inputMode}
        autoComplete={p.autoComplete}
        enterKeyHint={p.type === "search" ? "search" : undefined}
        dir={p.dir}
        title={p.title}
        aria-label={p["aria-label"]}
        aria-invalid={invalid || undefined}
        aria-describedby={v.error ? v.tipId : p["aria-describedby"]}
        onChange={(e) => p.onChange(evt(e.target.value))}
        onInvalid={(e) => v.onInvalid(e)}
        onBlur={p.onBlur}
        onKeyDown={p.onKeyDown}
      />
      {canClear && (
        <button type="button" className="ui-field-btn" onClick={() => p.onChange(evt(""))} aria-label={ar ? "مسح" : "Clear"}>
          <X size={14} />
        </button>
      )}
      {isPwd && (
        <button
          type="button"
          className="ui-field-btn"
          onClick={() => setReveal((s) => !s)}
          aria-label={reveal ? (ar ? "إخفاء" : "Hide") : ar ? "إظهار" : "Show"}
        >
          {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      )}
      <Tip key={v.tick} id={v.tipId} message={v.error} />
    </span>
  );
});

export function SearchField(p: Omit<TextFieldProps, "type" | "icon">) {
  const { t } = useLanguage();
  return (
    <TextField
      {...p}
      type="search"
      icon={<Search size={16} />}
      clearable={p.clearable ?? true}
      placeholder={p.placeholder ?? t.common.search}
      aria-label={p["aria-label"] ?? p.placeholder ?? t.common.search}
    />
  );
}

/* ------------------------------------------------------------------ */
/* TextArea: ورقة كراسة، بتكبر مع الكتابة، وعدّاد تحتها                  */
/* ------------------------------------------------------------------ */

export interface TextAreaProps extends Common {
  value: string;
  onChange: (e: FieldChange) => void;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  dir?: "ltr" | "rtl" | "auto";
  counter?: boolean;
  /** بدون إطار: الستايل كله من inputClassName */
  bare?: boolean;
  inputClassName?: string;
  /** يكبر مع الكتابة (الافتراضي true) */
  autoGrow?: boolean;
}

const AREA_MAX_HEIGHT = 360;

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(p, ref) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const inner = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLTextAreaElement);
  const v = useFieldError({ ar, kind: "area", custom: p.errorMessage, value: p.value });
  const invalid = !!p["aria-invalid"] || !!v.error;
  const grow = !p.bare && p.autoGrow !== false;

  useLayoutEffect(() => {
    const el = inner.current;
    if (!grow || !el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, AREA_MAX_HEIGHT)}px`;
  }, [p.value, grow]);

  const len = p.value.length;
  const ratio = p.maxLength ? len / p.maxLength : 0;

  return (
    <span
      className={cx("ui-field ui-area", p.bare && "ui-field--bare", strip(p.className))}
      style={p.style}
      data-disabled={p.disabled || undefined}
      data-invalid={invalid || undefined}
    >
      <textarea
        ref={inner}
        id={p.id}
        name={p.name}
        rows={p.rows ?? 4}
        className={p.bare ? p.inputClassName : cx("ui-field-input", p.inputClassName)}
        value={p.value}
        placeholder={p.placeholder}
        disabled={p.disabled}
        required={p.required}
        autoFocus={p.autoFocus}
        maxLength={p.maxLength}
        dir={p.dir}
        title={p.title}
        aria-label={p["aria-label"]}
        aria-invalid={invalid || undefined}
        aria-describedby={v.error ? v.tipId : p["aria-describedby"]}
        onChange={(e) => p.onChange(evt(e.target.value))}
        onInvalid={(e) => v.onInvalid(e)}
      />
      {p.counter && p.maxLength ? (
        <span className={cx("ui-area-foot", ratio >= 1 ? "is-full" : ratio >= 0.9 && "is-near")}>
          <span className="ui-count-bar" aria-hidden="true">
            <i style={{ width: `${Math.min(100, ratio * 100)}%` }} />
          </span>
          <small className="ui-count" dir="ltr">
            {len} / {p.maxLength}
          </small>
        </span>
      ) : null}
      <Tip key={v.tick} id={v.tipId} message={v.error} />
    </span>
  );
});

/* ------------------------------------------------------------------ */
/* NumberField                                                         */
/* ------------------------------------------------------------------ */

export interface NumberFieldProps extends Common {
  value: string | number;
  onChange: (e: FieldChange) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  stepper?: boolean;
  onBlur?: () => void;
}

export function NumberField(p: NumberFieldProps) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const step = p.step ?? 1;
  const v = String(p.value ?? "");
  const err = useFieldError({ ar, kind: "number", custom: p.errorMessage, value: v });
  const invalid = !!p["aria-invalid"] || !!err.error;
  const decimals = (String(step).split(".")[1] ?? "").length;
  const clamp = (n: number) => Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, n));
  const fmt = (n: number) => String(Number(n.toFixed(Math.max(decimals, 2))));
  const cur = parseFloat(v);
  const hasNum = Number.isFinite(cur);
  const re = (p.min ?? -1) < 0 ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/;

  function bump(dir: 1 | -1) {
    if (p.disabled) return;
    const next = hasNum ? cur + dir * step : p.min ?? 0;
    p.onChange(evt(fmt(clamp(next))));
  }

  function blur() {
    if (hasNum && clamp(cur) !== cur) p.onChange(evt(fmt(clamp(cur))));
    p.onBlur?.();
  }

  return (
    <span
      className={cx("ui-field ui-num", p.stepper === false && "is-plain", strip(p.className))}
      style={p.style}
      dir="ltr"
      data-disabled={p.disabled || undefined}
      data-invalid={invalid || undefined}
    >
      {p.stepper !== false && (
        <button
          type="button"
          className="ui-field-btn"
          tabIndex={-1}
          disabled={p.disabled || (hasNum && p.min !== undefined && cur <= p.min)}
          onClick={() => bump(-1)}
          aria-label={ar ? "إنقاص" : "Decrease"}
        >
          <Minus size={14} />
        </button>
      )}
      <input
        id={p.id}
        name={p.name}
        type="text"
        inputMode={step % 1 ? "decimal" : (p.min ?? -1) < 0 ? "text" : "numeric"}
        className="ui-field-input"
        value={v}
        placeholder={p.placeholder}
        disabled={p.disabled}
        required={p.required}
        autoFocus={p.autoFocus}
        title={p.title}
        aria-label={p["aria-label"]}
        aria-invalid={invalid || undefined}
        aria-describedby={err.error ? err.tipId : p["aria-describedby"]}
        onChange={(e) => (e.target.value === "" || re.test(e.target.value)) && p.onChange(evt(e.target.value))}
        onInvalid={(e) => err.onInvalid(e)}
        onBlur={blur}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") (e.preventDefault(), bump(1));
          if (e.key === "ArrowDown") (e.preventDefault(), bump(-1));
        }}
      />
      {p.stepper !== false && (
        <button
          type="button"
          className="ui-field-btn"
          tabIndex={-1}
          disabled={p.disabled || (hasNum && p.max !== undefined && cur >= p.max)}
          onClick={() => bump(1)}
          aria-label={ar ? "زيادة" : "Increase"}
        >
          <Plus size={14} />
        </button>
      )}
      <Tip key={err.tick} id={err.tipId} message={err.error} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Popover (للتاريخ / الوقت / اللون). على الموبايل بيبقى Bottom sheet   */
/* ------------------------------------------------------------------ */

function Popover({
  anchor,
  onClose,
  children,
  className,
}: {
  anchor: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const { dir } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ visibility: "hidden", top: 0, left: 0 });

  const place = useCallback(() => {
    const a = anchor.current;
    const el = ref.current;
    if (!a || !el) return;
    const r = a.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left = dir === "rtl" ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 8 && r.top - h - 6 > 8) top = r.top - h - 6;
    top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
    setPos({ top, left });
  }, [anchor, dir]);

  useLayoutEffect(place, [place]);

  useEffect(() => {
    const onScroll = (e: Event) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return;
      place();
    };
    // Escape بيقفل الـ popover بس، من غير ما يقفل المودال اللي تحته
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("keydown", onKey, true);
    ref.current?.focus({ preventScroll: true });
    const a = anchor.current;
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onKey, true);
      a?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    };
  }, [place, onClose, anchor]);

  return createPortal(
    <>
      <div className="ui-pop-scrim" onMouseDown={onClose} />
      <div ref={ref} className={cx("ui-pop", className)} style={pos} dir={dir} role="dialog" aria-modal="true" tabIndex={-1}>
        {children}
      </div>
    </>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* DateField                                                           */
/* ------------------------------------------------------------------ */

function CalendarPanel({
  value,
  min,
  max,
  canClear,
  onPick,
}: {
  value: string;
  min?: string;
  max?: string;
  canClear: boolean;
  onPick: (iso: string) => void;
}) {
  const { lang, dir } = useLanguage();
  const ar = lang === "ar";
  const locale = ar ? "ar-EG" : "en-US";
  const today = new Date();
  const sel = parseISO(value);
  const [view, setView] = useState({ y: sel?.y ?? today.getFullYear(), m: sel?.m ?? today.getMonth() });
  const [mode, setMode] = useState<"days" | "months">("days");

  const move = (dm: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + dm, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const lead = (new Date(view.y, view.m, 1).getDay() + 1) % 7; // الأسبوع بيبدأ السبت
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const dow = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 7 + ((6 + i) % 7)))
  );
  const monthNames = Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2024, m, 1)));
  const monthYear = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(view.y, view.m, 1));
  const yearOnly = new Intl.NumberFormat(locale, { useGrouping: false }).format(view.y);
  const Prev = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Next = dir === "rtl" ? ChevronLeft : ChevronRight;
  const Prev2 = dir === "rtl" ? ChevronsRight : ChevronsLeft;
  const Next2 = dir === "rtl" ? ChevronsLeft : ChevronsRight;
  const outside = (iso: string) => (!!min && iso < min) || (!!max && iso > max);
  const now = todayISO();
  const inMonths = mode === "months";

  return (
    <div className="ui-cal">
      <div className="ui-cal-head">
        <button type="button" onClick={() => move(-12)} aria-label={ar ? "السنة اللي فاتت" : "Previous year"}><Prev2 size={15} /></button>
        <button type="button" onClick={() => move(-1)} disabled={inMonths} aria-label={ar ? "الشهر اللي فات" : "Previous month"}><Prev size={15} /></button>
        <button
          type="button"
          className="ui-cal-title"
          onClick={() => setMode((m) => (m === "days" ? "months" : "days"))}
          aria-label={ar ? "اختيار الشهر" : "Choose month"}
          aria-expanded={inMonths}
        >
          <span>{inMonths ? yearOnly : monthYear}</span>
          <ChevronDown size={14} className={inMonths ? "is-flipped" : undefined} />
        </button>
        <button type="button" onClick={() => move(1)} disabled={inMonths} aria-label={ar ? "الشهر الجاي" : "Next month"}><Next size={15} /></button>
        <button type="button" onClick={() => move(12)} aria-label={ar ? "السنة الجاية" : "Next year"}><Next2 size={15} /></button>
      </div>

      {inMonths ? (
        <div className="ui-cal-months">
          {monthNames.map((name, m) => (
            <button
              key={m}
              type="button"
              className={cx(
                "ui-cal-month",
                sel && sel.y === view.y && sel.m === m && "is-sel",
                today.getFullYear() === view.y && today.getMonth() === m && "is-now"
              )}
              onClick={() => {
                setView({ y: view.y, m });
                setMode("days");
              }}
            >
              {name}
            </button>
          ))}
        </div>
      ) : (
        <div className="ui-cal-grid" role="grid">
          {dow.map((d, i) => (
            <span key={i} className={cx("ui-cal-dow", (i === 0 || i === 6) && "is-off")}>{d}</span>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <span key={`e${i}`} />;
            const iso = toISO(view.y, view.m, d);
            const col = i % 7;
            return (
              <button
                key={iso}
                type="button"
                className={cx(
                  "ui-cal-day",
                  (col === 0 || col === 6) && "is-off",
                  iso === now && "is-today",
                  iso === value.slice(0, 10) && "is-sel"
                )}
                disabled={outside(iso)}
                aria-pressed={iso === value.slice(0, 10)}
                onClick={() => onPick(iso)}
              >
                {new Intl.NumberFormat(locale).format(d)}
              </button>
            );
          })}
        </div>
      )}

      <div className="ui-pop-foot">
        <button type="button" className="ui-pop-link" disabled={outside(now)} onClick={() => onPick(now)}>
          {ar ? "النهاردة" : "Today"}
        </button>
        {canClear && (
          <button type="button" className="ui-pop-link is-danger" onClick={() => onPick("")}>
            {ar ? "مسح" : "Clear"}
          </button>
        )}
      </div>
    </div>
  );
}

export interface DateFieldProps extends Common {
  value: string;
  onChange: (e: FieldChange) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  clearable?: boolean;
}

export function DateField(p: DateFieldProps) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const v = useFieldError({ ar, kind: "date", custom: p.errorMessage, value: p.value });
  const invalid = !!p["aria-invalid"] || !!v.error;
  const parsed = parseISO(p.value);
  const label = parsed
    ? new Intl.DateTimeFormat(ar ? "ar-EG" : "en-US", { day: "numeric", month: "short", year: "numeric" }).format(
        new Date(parsed.y, parsed.m, parsed.d)
      )
    : "";
  const canClear = (p.clearable ?? !p.required) && !!p.value && !p.disabled;

  return (
    <span
      ref={anchor}
      className={cx("ui-field ui-trigger", strip(p.className))}
      style={p.style}
      data-open={open || undefined}
      data-disabled={p.disabled || undefined}
      data-invalid={invalid || undefined}
    >
      <button
        type="button"
        id={p.id}
        className="ui-trigger-btn"
        data-empty={!label || undefined}
        disabled={p.disabled}
        autoFocus={p.autoFocus}
        title={p.title}
        aria-label={p["aria-label"]}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={v.error ? v.tipId : p["aria-describedby"]}
        onClick={() => setOpen((o) => !o)}
      >
        <Calendar size={16} className="ui-field-ico ui-ico-blob" aria-hidden="true" />
        <span className="ui-trigger-text">{label || p.placeholder || (ar ? "اختار التاريخ" : "Pick a date")}</span>
      </button>
      {canClear && (
        <button type="button" className="ui-field-btn" onClick={() => p.onChange(evt(""))} aria-label={ar ? "مسح" : "Clear"}>
          <X size={14} />
        </button>
      )}
      {p.required && (
        <input
          className="ui-req"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={p.value}
          onChange={() => {}}
          onInvalid={(e) => v.onInvalid(e, anchor.current?.querySelector<HTMLElement>(".ui-trigger-btn"))}
        />
      )}
      <Tip key={v.tick} id={v.tipId} message={v.error} />
      {open && (
        <Popover anchor={anchor} onClose={close}>
          <CalendarPanel
            value={p.value}
            min={p.min}
            max={p.max}
            canClear={!p.required}
            onPick={(iso) => {
              p.onChange(evt(iso));
              close();
            }}
          />
        </Popover>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* TimeField                                                           */
/* ------------------------------------------------------------------ */

export interface TimeFieldProps extends Common {
  value: string;
  onChange?: (e: FieldChange) => void;
  /** بتتنادى مرة واحدة لما الـ popover يتقفل بعد تغيير */
  onCommit?: (value: string) => void;
  minuteStep?: number;
  placeholder?: string;
  clearable?: boolean;
  compact?: boolean;
}

export function TimeField(p: TimeFieldProps) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(p.value);
  const changed = useRef(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const hoursRef = useRef<HTMLDivElement>(null);
  const minsRef = useRef<HTMLDivElement>(null);
  const v = useFieldError({ ar, kind: "time", custom: p.errorMessage, value: p.value });
  const invalid = !!p["aria-invalid"] || !!v.error;
  const shown = open ? draft : p.value;
  const [hh, mm] = (draft || "").split(":");
  const step = p.minuteStep ?? 5;

  const minutes = (() => {
    const list = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
    const cur = mm ? Number(mm) : NaN;
    if (Number.isFinite(cur) && !list.includes(cur)) list.push(cur);
    return list.sort((a, b) => a - b);
  })();

  function openIt() {
    setDraft(p.value);
    changed.current = false;
    setOpen(true);
  }

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const close = useCallback(() => {
    setOpen(false);
    if (changed.current) p.onCommit?.(draftRef.current);
    changed.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.onCommit]);

  function set(next: string) {
    setDraft(next);
    changed.current = true;
    p.onChange?.(evt(next));
  }

  useEffect(() => {
    if (!open) return;
    for (const list of [hoursRef.current, minsRef.current]) {
      const el = list?.querySelector<HTMLElement>(".is-sel");
      if (list && el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2;
    }
  }, [open]);

  const canClear = (p.clearable ?? !p.required) && !!p.value && !p.disabled;

  return (
    <span
      ref={anchor}
      className={cx("ui-field ui-trigger", p.compact && "ui-compact", strip(p.className))}
      style={p.style}
      dir="ltr"
      data-open={open || undefined}
      data-disabled={p.disabled || undefined}
      data-invalid={invalid || undefined}
    >
      <button
        type="button"
        id={p.id}
        className="ui-trigger-btn"
        data-empty={!shown || undefined}
        disabled={p.disabled}
        title={p.title}
        aria-label={p["aria-label"]}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={v.error ? v.tipId : p["aria-describedby"]}
        onClick={() => (open ? close() : openIt())}
      >
        <Clock size={15} className="ui-field-ico ui-ico-blob" aria-hidden="true" />
        <span className="ui-trigger-text">{shown || p.placeholder || "--:--"}</span>
      </button>
      {canClear && (
        <button
          type="button"
          className="ui-field-btn"
          onClick={() => {
            p.onChange?.(evt(""));
            p.onCommit?.("");
          }}
          aria-label={ar ? "مسح" : "Clear"}
        >
          <X size={14} />
        </button>
      )}
      {p.required && (
        <input
          className="ui-req"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={p.value}
          onChange={() => {}}
          onInvalid={(e) => v.onInvalid(e, anchor.current?.querySelector<HTMLElement>(".ui-trigger-btn"))}
        />
      )}
      <Tip key={v.tick} id={v.tipId} message={v.error} />
      {open && (
        <Popover anchor={anchor} onClose={close}>
          <div className="ui-time" dir="ltr">
            <span className="ui-time-lab">{ar ? "ساعة" : "Hour"}</span>
            <span className="ui-time-lab">{ar ? "دقيقة" : "Minute"}</span>
            <div ref={hoursRef} className="ui-time-col" aria-label={ar ? "الساعة" : "Hours"}>
              {Array.from({ length: 24 }, (_, h) => (
                <button
                  key={h}
                  type="button"
                  className={cx("ui-time-opt", hh !== undefined && hh !== "" && Number(hh) === h && "is-sel")}
                  onClick={() => set(`${pad(h)}:${mm || "00"}`)}
                >
                  {pad(h)}
                </button>
              ))}
            </div>
            <div ref={minsRef} className="ui-time-col" aria-label={ar ? "الدقيقة" : "Minutes"}>
              {minutes.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={cx("ui-time-opt", mm !== undefined && mm !== "" && Number(mm) === m && "is-sel")}
                  onClick={() => set(`${hh || "08"}:${pad(m)}`)}
                >
                  {pad(m)}
                </button>
              ))}
            </div>
          </div>
          <div className="ui-pop-foot">
            <button type="button" className="ui-pop-done" onClick={close}>
              {ar ? "تم" : "Done"}
            </button>
          </div>
        </Popover>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* DateTimeField (بديل datetime-local)                                  */
/* ------------------------------------------------------------------ */

export function DateTimeField(p: Common & { value: string; onChange: (e: FieldChange) => void }) {
  const [d, t] = p.value ? p.value.split("T") : ["", ""];
  const time = (t ?? "").slice(0, 5);
  const emit = (date: string, tm: string) => p.onChange(evt(date ? `${date}T${tm || "00:00"}` : ""));
  return (
    <div className={cx("ui-dt", strip(p.className))} style={p.style}>
      <DateField
        value={d}
        required={p.required}
        disabled={p.disabled}
        errorMessage={p.errorMessage}
        aria-label={p["aria-label"]}
        onChange={(e) => emit(e.target.value, time)}
      />
      <TimeField value={time} disabled={p.disabled} clearable={false} onChange={(e) => emit(d || todayISO(), e.target.value)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ColorField (بديل input type=color)                                   */
/* ------------------------------------------------------------------ */

const SWATCHES = ["#1d4ed8", "#1b5cff", "#0e7490", "#0f8a5f", "#16a34a", "#b7791f", "#d97706", "#d94632", "#e11d48", "#9f1239", "#7c3aed", "#07173d"];
const HEX = /^#[0-9a-f]{6}$/i;

export function ColorField(p: Common & { value: string; onChange: (e: FieldChange) => void }) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(p.value);
  const anchor = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);

  return (
    <span
      ref={anchor}
      className={cx("ui-field ui-trigger", strip(p.className))}
      style={p.style}
      data-open={open || undefined}
      data-disabled={p.disabled || undefined}
    >
      <button
        type="button"
        id={p.id}
        className="ui-trigger-btn"
        disabled={p.disabled}
        aria-label={p["aria-label"]}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setText(p.value);
          setOpen((o) => !o);
        }}
      >
        <span className="ui-swatch" style={{ background: HEX.test(p.value) ? p.value : "#fff" }} aria-hidden="true" />
        <bdi dir="ltr" className="ui-trigger-text">{p.value}</bdi>
        <Palette size={15} className="ui-field-ico" aria-hidden="true" />
      </button>
      {open && (
        <Popover anchor={anchor} onClose={close}>
          <div className="ui-colors">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                className={cx("ui-color", c.toLowerCase() === p.value.toLowerCase() && "is-sel")}
                style={{ background: c }}
                aria-label={c}
                onClick={() => {
                  p.onChange(evt(c));
                  setText(c);
                }}
              />
            ))}
          </div>
          <TextField
            value={text}
            dir="ltr"
            maxLength={7}
            placeholder="#1d4ed8"
            aria-label={ar ? "كود اللون" : "Hex color"}
            onChange={(e) => {
              const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
              setText(v);
              if (HEX.test(v)) p.onChange(evt(v));
            }}
          />
          <div className="ui-pop-foot">
            <button type="button" className="ui-pop-done" onClick={close}>{ar ? "تم" : "Done"}</button>
          </div>
        </Popover>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Check (checkbox / switch)                                           */
/* ------------------------------------------------------------------ */

export function Check({
  checked,
  onChange,
  children,
  variant = "box",
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
  variant?: "box" | "switch";
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      role={variant === "switch" ? "switch" : "checkbox"}
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cx("ui-check", variant === "switch" && "ui-check--switch", className)}
      onClick={() => onChange(!checked)}
    >
      <span className="ui-check-box" aria-hidden="true">
        {variant === "box" && <CheckIcon size={14} strokeWidth={3.2} />}
      </span>
      {children && <span className="ui-check-label">{children}</span>}
    </button>
  );
}