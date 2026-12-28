import type { ReactNode } from "react";
import { X } from "lucide-react";

/** The fixed top and bottom of an editing drawer; the fields scroll between them. */
export function SheetHead({ title, onClose, label = "Close" }: { title: string; onClose: () => void; label?: string }) {
  return <div className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 border-b border-line bg-card pl-5 pr-3"><h2 className="min-w-0 break-words py-2 text-xl">{title}</h2><button type="button" onClick={onClose} aria-label={label} className="grid size-11 shrink-0 place-items-center rounded-lg transition-colors hover:bg-linen"><X className="size-5" /></button></div>;
}
export const SheetFields = ({ children }: { children: ReactNode }) => <div className="grid flex-1 content-start gap-5 p-5">{children}</div>;
export const SheetFoot = ({ children }: { children: ReactNode }) => <div className="sticky bottom-0 z-10 flex gap-2.5 border-t border-line bg-card px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 *:flex-1">{children}</div>;
