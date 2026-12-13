"use client";

// components/shared/ConfirmDialog.tsx
// بديل window.confirm بنفس هوية المدرسة: ورقة كراسة + شريط لاصق + تظليل أصفر للاسم.
// الاستخدام:  const confirm = useConfirm();
//             if (!(await confirm({ message: "...", subject: "اسم العنصر" }))) return;
// ولو اتنادت بنص بس:  await confirm("هل أنت متأكد؟")

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export interface ConfirmOptions {
  title?: string;
  message?: string;
  /** اسم العنصر المتأثر، بيتعمله تظليل أصفر */
  subject?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger = مسح (أحمر)، neutral = تأكيد عادي (أصفر). الافتراضي danger */
  tone?: "danger" | "neutral";
}

type ConfirmFn = (input: string | ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

// لو الـ Provider مش موجود، نرجع للـ confirm العادي بدل ما الدنيا تقع
const fallbackConfirm: ConfirmFn = async (input) =>
  window.confirm(typeof input === "string" ? input : [input.message, input.subject].filter(Boolean).join("\n\n"));

export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext) ?? fallbackConfirm;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useLanguage();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  const confirm = useCallback<ConfirmFn>((input) => {
    resolver.current?.(false);
    lastFocus.current = document.activeElement as HTMLElement | null;
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setOpts(typeof input === "string" ? { message: input } : input);
    });
  }, []);

  const close = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOpts(null);
    lastFocus.current?.focus?.();
  }, []);

  // الفوكس يبدأ على "إلغاء" عشان Enter بالغلط ما يمسحش حاجة
  useEffect(() => {
    if (opts) cancelRef.current?.focus();
  }, [opts]);

  useEffect(() => () => resolver.current?.(false), []);

  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close(false);
      return;
    }
    if (e.key !== "Tab") return;
    const first = cancelRef.current;
    const last = confirmRef.current;
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const ar = lang === "ar";
  const tone = opts?.tone ?? "danger";
  const title =
    opts?.title ??
    (tone === "danger" ? (ar ? "تأكيد الحذف" : "Confirm deletion") : ar ? "تأكيد العملية" : "Please confirm");
  const message = opts?.message ?? (tone === "danger" && !opts?.subject ? t.common.confirmDelete : undefined);
  const confirmLabel = opts?.confirmLabel ?? (tone === "danger" ? t.common.delete : t.common.yes);
  const cancelLabel = opts?.cancelLabel ?? t.common.cancel;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {opts && (
        <div
          className="modal-backdrop confirm-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close(false);
          }}
        >
          <div
            className={`confirm-card confirm-card--${tone}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            onKeyDown={onKeyDown}
          >
            <span className="confirm-tape" aria-hidden="true" />
            <div className="confirm-head">
              <span className="confirm-ico" aria-hidden="true">
                {tone === "danger" ? <Trash2 size={22} /> : <AlertTriangle size={22} />}
              </span>
              <h3 id={titleId} className="confirm-title">{title}</h3>
            </div>

            <div id={descId} className="confirm-body">
              {message && <p>{message}</p>}
              {opts.subject && (
                <p>
                  <mark className="confirm-subject">{opts.subject}</mark>
                </p>
              )}
            </div>

            <div className="confirm-actions">
              <button ref={cancelRef} type="button" className="btn-outline confirm-btn" onClick={() => close(false)}>
                {cancelLabel}
              </button>
              <button
                ref={confirmRef}
                type="button"
                className={`btn-pill-blue confirm-btn${tone === "danger" ? " confirm-btn--danger" : ""}`}
                onClick={() => close(true)}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}