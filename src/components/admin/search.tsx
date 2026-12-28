"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/format";
import { artworkImageUrl } from "@/lib/supabase/env";
import { searchArtworks } from "@/services/actions/commerce";
import { Sheet } from "../ui/sheet";
import type { NavItem } from "./nav";

type Found = Awaited<ReturnType<typeof searchArtworks>>;
const places = [["orders", "orders", "number, name or phone"], ["customers", "customers", "name, phone, email or city"], ["requests", "custom requests", "number, name or phone"], ["enquiries", "enquiries", "name or words"]] as const;
const row = "flex min-h-12 items-center gap-3 rounded-xl px-3 text-[0.9375rem] transition-colors hover:bg-linen focus-visible:bg-linen";

/** Jumps to a page, an artwork, or a list already filtered by what was typed. Ctrl K or / opens it. */
export function DashboardSearch({ pages }: { pages: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ for: string; list: Found } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [at, setAt] = useState(pathname);
  if (at !== pathname) { setAt(pathname); setOpen(false); setQ(""); }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]");
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); setOpen(true); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  useEffect(() => { if (open) { const t = setTimeout(() => input.current?.focus(), 60); return () => clearTimeout(t); } }, [open]);

  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    let old = false;
    const timer = setTimeout(() => { void searchArtworks(term).then((l) => { if (!old) setFound({ for: term, list: l }); }).catch(() => { if (!old) setFound({ for: term, list: [] }); }); }, 250);
    return () => { old = true; clearTimeout(timer); };
  }, [term]);

  const matching = pages.filter((p) => p.label.toLowerCase().includes(term.toLowerCase())).slice(0, term ? 6 : 8);
  const loading = term.length >= 2 && found?.for !== term;
  const move = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const links = [...(list.current?.querySelectorAll("a") ?? [])], now = links.indexOf(document.activeElement as HTMLAnchorElement);
    const next = e.key === "ArrowDown" ? now + 1 : now - 1;
    if (next < 0) input.current?.focus(); else links[Math.min(next, links.length - 1)]?.focus();
  };
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="flex size-11 items-center justify-center gap-2.5 rounded-xl text-[0.9375rem] transition-colors lg:h-11 lg:w-[min(24rem,32vw)] lg:justify-start lg:border lg:border-line lg:bg-card lg:px-3.5 lg:text-umber lg:hover:border-brass">
        <Search className="size-5 lg:size-4.5" strokeWidth={1.7} aria-hidden /><span className="sr-only lg:hidden">Search the dashboard</span><span className="flex-1 text-left max-lg:hidden">Search or jump to…</span><kbd aria-hidden className="rounded-md border border-line bg-paper px-1.5 font-sans text-xs max-lg:hidden">Ctrl K</kbd>
      </button>
      <Sheet open={open} onClose={close} side="center" label="Search the dashboard" className="!h-auto overflow-hidden rounded-2xl border border-line bg-card text-ink shadow-panel">
        <div onKeyDown={move} className="flex max-h-[80dvh] flex-col">
          <div className="flex items-center gap-2 border-b border-line pl-4 pr-2">
            <Search className="size-5 shrink-0 text-brass" aria-hidden />
            <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order, customer, artwork or page" aria-label="Search orders, customers, artworks and pages" maxLength={80} className="h-15 min-w-0 flex-1 bg-transparent px-1 !outline-none [&::-webkit-search-cancel-button]:hidden placeholder:text-umber" />
            <button type="button" onClick={close} aria-label="Close search" className="grid size-11 place-items-center rounded-lg hover:bg-linen"><X className="size-5" /></button>
          </div>
          <div ref={list} className="overflow-y-auto p-2.5" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) close(); }}>
            {term && (
              <ul>{places.map(([path, name, by]) => <li key={path}><Link href={`/admin/${path}?q=${encodeURIComponent(term)}`} className={row}><Search className="size-4 text-brass" aria-hidden /><span className="min-w-0 flex-1 truncate">Find “{term}” in <strong className="font-semibold">{name}</strong></span><span className="text-[0.8125rem] text-umber max-sm:hidden">{by}</span></Link></li>)}</ul>
            )}
            {term.length >= 2 && (
              <div className="mt-2 border-t border-line pt-2" aria-live="polite">
                <p className="px-3 pb-1 pt-1.5 text-[0.8125rem] font-semibold text-umber">Artworks</p>
                {loading ? <div role="status" className="grid gap-2 p-2"><span className="sr-only">Searching</span><span className="skeleton h-10" /><span className="skeleton h-10" /></div>
                  : found?.list.length ? <ul>{found.list.slice(0, 5).map((a) => <li key={a.id}><Link href={`/admin/artworks/${a.id}`} className={row}><span className="adm-thumb size-10">{a.image && <Image src={artworkImageUrl(a.image)} alt="" fill sizes="40px" className="object-cover" />}</span><span className="min-w-0 flex-1 truncate font-medium">{a.title}</span><span className="text-sm tabular-nums text-umber">{formatPrice(a.price)}</span></Link></li>)}</ul>
                  : <p className="px-3 py-2 text-[0.9375rem] text-umber">No artwork matches.</p>}
              </div>
            )}
            {matching.length > 0 && (
              <div className={term ? "mt-2 border-t border-line pt-2" : ""}>
                <p className="px-3 pb-1 pt-1.5 text-[0.8125rem] font-semibold text-umber">Go to</p>
                <ul>{matching.map(({ href, label, Icon }) => <li key={href}><Link href={href} className={`${row} group`}><Icon className="size-4.5 text-brass" strokeWidth={1.7} aria-hidden /><span className="flex-1">{label}</span><ArrowRight className="size-4 text-umber opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden /></Link></li>)}</ul>
              </div>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
