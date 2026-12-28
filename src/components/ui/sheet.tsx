"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

const placement = {
  left: "h-dvh w-[min(24rem,88vw)]",
  right: "ml-auto h-dvh w-[min(26rem,92vw)]",
  top: "w-full",
  center: "m-auto max-h-[92dvh] w-[min(30rem,calc(100vw-2rem))]",
  full: "h-dvh w-screen",
} as const;

/** Animated drawer or modal built on the native dialog element. */
export function Sheet({ open, onClose, side, label, className, children }: {
  open: boolean; onClose: () => void; side: keyof typeof placement; label: string; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      const frame = requestAnimationFrame(() => (dialog.dataset.shown = "true"));
      return () => cancelAnimationFrame(frame);
    }
    dialog.dataset.shown = "false";
    const timer = setTimeout(() => { dialog.close(); setMounted(false); }, 380);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      data-side={side}
      className={clsx("sheet", placement[side])}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      {mounted && <div className={clsx("sheet-body h-full", className)}>{children}</div>}
    </dialog>
  );
}
