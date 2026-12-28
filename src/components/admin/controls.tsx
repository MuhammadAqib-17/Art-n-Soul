"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Search, Trash2, X } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/validations";
import { Button } from "../ui/button";
import { Sheet } from "../ui/sheet";
import { useToast } from "../ui/toast";

/** Runs a server action, reports the outcome and refreshes the page data. */
export function useAction() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  function perform<T>(action: () => Promise<ActionResult<T>>, done?: (result: Extract<ActionResult<T>, { ok: true }>) => void | "moved", failed?: (result: Extract<ActionResult<T>, { ok: false }>) => void) {
    start(async () => {
      try {
        const result = await action();
        toast(result.message ?? "Saved", result.ok ? "success" : "error");
        // A refresh would cut off the move to another page.
        if (result.ok) { if (done?.(result) !== "moved") router.refresh(); } else failed?.(result);
      } catch (error) {
        // Redirects (for example to sign in) travel as errors and must pass through.
        if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_")) throw error;
        toast("We could not reach the server. Please try again.", "error");
      }
    });
  }
  return { pending, perform };
}

export function DeleteButton({ name, description, action, redirectTo, compact }: { name: string; description: string; action: () => Promise<ActionResult>; redirectTo?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { pending, perform } = useAction();
  const router = useRouter();
  return (
    <>
      {compact ? <button type="button" onClick={() => setOpen(true)} aria-label={`Delete ${name}`} className="grid size-11 place-items-center rounded-lg text-umber transition-colors hover:bg-madder/8 hover:text-madder"><Trash2 className="size-4.5" strokeWidth={1.6} /></button>
        : <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="!border-madder/50 text-madder hover:!bg-madder hover:text-white"><Trash2 className="size-4" aria-hidden />Delete</Button>}
      <Sheet open={open} onClose={() => setOpen(false)} side="center" label={`Delete ${name}?`} className="!h-auto rounded-2xl border border-line bg-card p-6 text-left shadow-panel sm:p-7">
        <span className="mb-4 grid size-12 place-items-center rounded-full bg-madder/10 text-madder"><Trash2 className="size-5.5" strokeWidth={1.7} aria-hidden /></span>
        <h2 className="break-words text-xl">Delete {name}?</h2>
        <p className="mt-2 text-umber">{description}</p>
        <div className="mt-6 flex justify-end gap-2.5">
          <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Keep it</Button>
          <Button size="sm" variant="danger" pending={pending} onClick={() => perform(action, () => { setOpen(false); if (redirectTo) { router.push(redirectTo); return "moved"; } }, () => setOpen(false))}>Delete</Button>
        </div>
      </Sheet>
    </>
  );
}

type Filter = { name: string; label: string; options: { value: string; label: string }[] };
/** Search box and dropdowns that write to the URL. */
export function TableFilters({ placeholder, filters = [], children }: { placeholder: string; filters?: Filter[]; children?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete("page");
    start(() => router.push(`${pathname}?${next}`));
  };
  return (
    <div className="panel mb-4 flex flex-wrap items-center gap-2.5 p-3" aria-busy={pending}>
      <form role="search" className="relative min-w-0 flex-1 basis-60" onSubmit={(e) => { e.preventDefault(); set("q", String(new FormData(e.currentTarget).get("q")).trim()); }}>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-umber" aria-hidden />
        <input key={params.get("q")} name="q" type="search" defaultValue={params.get("q") ?? ""} placeholder={placeholder} aria-label={placeholder} maxLength={80} className="field !min-h-11 !pl-10" />
      </form>
      {filters.map((f) => <select key={f.name} aria-label={f.label} value={params.get(f.name) ?? ""} onChange={(e) => set(f.name, e.target.value)} className="field !min-h-11 !w-auto max-w-full text-sm max-sm:min-w-0 max-sm:flex-1 max-sm:basis-[42%]"><option value="">{f.label}: all</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>)}
      {children}
      {["q", "from", "to", ...filters.map((f) => f.name)].some((key) => params.get(key)) && <button type="button" onClick={() => start(() => router.push(pathname))} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-brass hover:text-ink"><X className="size-4" aria-hidden />Clear</button>}
      {pending && <span role="status" className="inline-flex items-center gap-2 text-sm text-umber"><LoaderCircle className="size-4 animate-spin" aria-hidden />Loading</span>}
    </div>
  );
}

/** From and to dates, kept in the URL beside the other filters. */
export function DateRange() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); next.delete("page"); router.push(`${pathname}?${next}`); };
  return <div className="flex flex-wrap items-center gap-2.5">{([["from", "From"], ["to", "To"]] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm text-umber">{label}<input type="date" key={params.get(key)} defaultValue={params.get(key) ?? ""} onChange={(e) => { if (!e.target.value || e.target.value > "2000") set(key, e.target.value); }} className="field !min-h-11 !w-auto text-sm" /></label>)}</div>;
}

export function TableWrap({ label, children }: { label: string; children: ReactNode }) {
  return <div role="region" aria-label={label} tabIndex={0} className="panel relative overflow-x-auto">{children}</div>;
}
