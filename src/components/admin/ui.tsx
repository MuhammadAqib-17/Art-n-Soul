import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Inbox, type LucideIcon } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "../ui/status-badge";

export function AdminHeader({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 lg:mb-6">
      <div className="min-w-0"><h1 className="break-words text-[1.625rem] sm:text-[1.875rem]">{title}</h1>{text && <p className="mt-1 max-w-[76ch] text-[0.9375rem] text-umber">{text}</p>}</div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </header>
  );
}
/** The one card every module is built from. `more` is a link in the corner of the heading. */
export function Panel({ title, id, more, children, className = "" }: { title?: string; id?: string; more?: { href: string; label: string }; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`panel min-w-0 scroll-mt-24 overflow-hidden ${className}`}>
      {title && <div className="flex min-h-13 items-center justify-between gap-4 border-b border-line px-5 py-2.5"><h2 className="text-lg">{title}</h2>{more && <Link href={more.href} className="group inline-flex min-h-9 shrink-0 items-center gap-1.5 text-sm font-semibold text-brass hover:text-ink">{more.label}<ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden /></Link>}</div>}
      {children}
    </section>
  );
}
/** One figure with its name, a short explanation and, if it has one, the page behind it. */
export function Stat({ label, value, note, Icon, href, urgent = false }: { label: string; value: string | number; note?: string; Icon: LucideIcon; href?: string; urgent?: boolean }) {
  const inside = (
    <>
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${urgent ? "bg-glow text-wall-deep" : "bg-linen text-brass"}`}><Icon className="size-5" strokeWidth={1.7} aria-hidden /></span>
      <span className="min-w-0"><span className={`block text-sm ${urgent ? "text-white/90" : "text-umber"}`}>{label}</span><span className="block font-display text-[1.625rem] font-semibold leading-tight tracking-[-0.02em] tabular-nums">{value}</span>{note && <span className={`mt-0.5 block text-[0.8125rem] leading-snug ${urgent ? "text-white/85" : "text-umber"}`}>{note}</span>}</span>
    </>
  );
  const look = `flex h-full items-start gap-4 p-4 sm:p-5 ${urgent ? "on-wall rounded-2xl bg-linear-120 from-moss to-wall-deep text-white shadow-lift" : "panel"}`;
  return href ? <Link href={href} className={`${look} transition-[translate,border-color] duration-300 ease-soft hover:-translate-y-0.5 hover:border-gold`}>{inside}</Link> : <div className={look}>{inside}</div>;
}
export function AdminError({ detail }: { detail: string }) {
  return <div role="alert" className="flex gap-3.5 rounded-2xl border border-madder/35 bg-madder/6 px-5 py-4 text-[0.9375rem]"><CircleAlert className="mt-0.5 size-5 shrink-0 text-madder" aria-hidden /><div className="min-w-0"><strong className="font-semibold">This list could not be loaded.</strong> Refresh the page. If it keeps happening, check that the SQL migrations have been run. <span className="block break-words text-sm text-umber">{detail}</span></div></div>;
}
export function AdminEmpty({ children }: { children: ReactNode }) {
  return <div className="px-5 py-10 text-center text-umber"><span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-linen text-brass"><Inbox className="size-5.5" strokeWidth={1.5} aria-hidden /></span><p className="mx-auto max-w-[48ch] text-[0.9375rem]">{children}</p></div>;
}
/** A line of advice inside a page. */
export function Note({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-gold/45 bg-glow/15 px-4 py-3 text-[0.9375rem] ${className}`}>{children}</div>;
}
export const StatusText = StatusBadge;

export function History({ items }: { items: { id: string; element: ReactNode; note: string; created_at: string }[] }) {
  return <ol className="grid gap-0 p-5">{[...items].reverse().map((h) => <li key={h.id} className="relative border-l-2 border-line pb-5 pl-5 last:border-transparent last:pb-0"><span aria-hidden className="absolute -left-[0.4375rem] top-1.5 size-3 rounded-full border-2 border-card bg-gold" />{h.element}<span className="mt-1 block text-[0.8125rem] text-umber">{formatDateTime(h.created_at)}</span>{h.note && <span className="mt-0.5 block break-words text-sm">{h.note}</span>}</li>)}</ol>;
}
