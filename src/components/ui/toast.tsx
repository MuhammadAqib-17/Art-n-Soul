"use client";

import { AnimatePresence, m } from "framer-motion";
import { Check, CircleAlert, X } from "lucide-react";
import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; text: string; tone: "success" | "error" };
const ToastContext = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)), []);
  const show = useCallback((text: string, tone: Toast["tone"] = "success") => {
    const id = ++next.current;
    setToasts((all) => [...all.slice(-2), { id, text, tone }]);
    setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4000);
  }, [dismiss]);

  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 sm:left-auto sm:right-6 sm:items-end">
        <AnimatePresence>
          {toasts.map(({ id, text, tone }) => (
            <m.div key={id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.3 }}
              className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl border border-white/10 bg-wall-deep py-1.5 pl-4 pr-1.5 text-sm text-paper shadow-panel">
              {tone === "success" ? <Check className="size-4 shrink-0 text-glow" aria-hidden /> : <CircleAlert className="size-4 shrink-0 text-[#eba494]" aria-hidden />}
              <span className="py-1.5">{text}</span>
              <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss" className="grid size-9 shrink-0 place-items-center rounded-lg text-paper/80 hover:text-paper"><X className="size-4" /></button>
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}
