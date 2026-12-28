"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Search, SearchX, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { ArtworkCard } from "@/services/catalogue";
import { formatPrice } from "@/lib/format";
import { btn } from "../ui/cta";
import { Sheet } from "../ui/sheet";
import type { Shelf } from "./header";

type Result = { q: string; items: ArtworkCard[]; total: number; failed?: boolean };
const chip = "inline-flex min-h-10 items-center gap-2 rounded-full border border-gilt bg-white/50 px-4 text-sm font-medium transition-colors hover:border-wall hover:bg-wall hover:text-white";

/** Search over the page. Suggestions come from the same catalogue as the shop. Arrow keys move through them. */
export function SearchSheet({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: Shelf[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/artworks?q=${encodeURIComponent(term)}`, { signal: abort.signal });
        const data = (await res.json()) as { items: ArtworkCard[]; total: number };
        setResult(res.ok ? { q: term, ...data } : { q: term, items: [], total: 0, failed: true });
      } catch {
        if (!abort.signal.aborted) setResult({ q: term, items: [], total: 0, failed: true });
      }
    }, 250);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [term]);

  const current = term.length >= 2 && result?.q === term ? result : null;
  const lower = term.toLowerCase();
  // Shelves whose name matches, then the shelves the found pieces sit on.
  const found = new Set(current?.items.map((i) => i.category?.slug));
  const shelves = term.length < 2 ? categories.slice(0, 8) : [...categories.filter((c) => c.name.toLowerCase().includes(lower)), ...categories.filter((c) => !c.name.toLowerCase().includes(lower) && found.has(c.slug))].slice(0, 5);

  function move(event: KeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const stops = [...(body.current?.querySelectorAll<HTMLElement>("input, [data-stop]") ?? [])];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    event.preventDefault();
    stops[(at + (event.key === "ArrowDown" ? 1 : -1) + stops.length) % stops.length]?.focus();
  }

  return (
    <Sheet open={open} onClose={onClose} side="top" label="Search artwork" className="!h-auto max-h-dvh overflow-y-auto overscroll-contain bg-paper shadow-panel max-sm:min-h-dvh sm:rounded-b-3xl">
      <div ref={body} onKeyDown={move} className="hm-shell max-w-[76rem] pb-8 pt-4 sm:pt-6">
        <form role="search" className="flex items-center gap-2 rounded-2xl border border-gilt bg-[#fffdf9] pl-4 pr-1.5 shadow-lift transition-colors focus-within:border-brass sm:pl-5"
          onSubmit={(event) => { event.preventDefault(); if (term) { onClose(); router.push(`/shop?q=${encodeURIComponent(term)}`); } }}>
          <Search className="size-5 shrink-0 text-brass" aria-hidden />
          <input autoFocus type="search" value={q} onChange={(event) => setQ(event.target.value)} maxLength={80} aria-label="Search artwork" placeholder="Title, medium or subject" autoComplete="off" enterKeyHint="search"
            className="min-h-14 min-w-0 flex-1 bg-transparent px-1 text-lg !outline-none placeholder:text-umber/75 [&::-webkit-search-cancel-button]:hidden" />
          <button type="button" onClick={onClose} aria-label="Close search" className="grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-linen"><X className="size-5" /></button>
        </form>

        <div aria-live="polite" className="min-h-24 pt-5">
          {current && !current.failed && !current.total && (
            <div className="flex items-start gap-4 pb-6 pt-1"><span className="hm-coin max-sm:!hidden"><SearchX className="size-6" strokeWidth={1.5} aria-hidden /></span><div><p className="text-lg font-semibold">Nothing matches “{current.q}”</p><p className="mt-1 text-umber">Try a colour, a subject or a medium. Or <Link href="/custom-art" onClick={onClose} className="font-medium text-ink underline underline-offset-4">have it painted for you</Link>.</p></div></div>
          )}
          {current?.failed && <p className="pb-5 text-umber">Search is unavailable right now. Please try again in a minute.</p>}

          {term.length >= 2 && !current && (
            <div role="status" aria-label="Searching" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className={clsx("flex items-center gap-4 p-2", i > 2 && "max-sm:hidden")}><span className="skeleton size-18 shrink-0" /><span className="flex-1"><span className="skeleton block h-4 w-3/4" /><span className="skeleton mt-2.5 block h-3.5 w-1/3" /></span></div>)}
            </div>
          )}

          {current && current.total > 0 && (
            <>
              <ul aria-label="Suggestions" className="grid gap-x-3 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                {current.items.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <Link href={`/artwork/${item.slug}`} data-stop onClick={onClose} className="group flex items-center gap-4 rounded-xl p-2 transition-colors hover:bg-linen">
                      <span className="relative size-18 shrink-0 overflow-hidden rounded-lg bg-linen">{item.images[0] && <Image src={item.images[0].url} alt="" fill sizes="72px" className="object-cover transition-transform duration-500 group-hover:scale-105" />}</span>
                      <span className="min-w-0"><span className="block font-semibold leading-tight">{item.title}</span><span className="mt-0.5 block text-[0.8125rem] text-umber">{item.category?.name ?? item.medium}</span><span className="mt-0.5 block text-sm font-medium tabular-nums">{formatPrice(item.finalPrice)}{item.finalPrice < item.price && <del className="ml-2 font-normal text-umber">{formatPrice(item.price)}</del>}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={`/shop?q=${encodeURIComponent(current.q)}`} data-stop onClick={onClose} className={btn("green", "mt-4")}>See all {current.total} {current.total === 1 ? "result" : "results"}<ArrowRight className="hm-arrow size-4" aria-hidden /></Link>
            </>
          )}

          {shelves.length > 0 && (term.length < 2 || current) && (
            <div className={clsx(current && "mt-6 border-t border-line pt-5")}>
              <p className="mb-3 text-sm font-semibold text-umber">{term.length < 2 ? "Browse a category" : "In these categories"}</p>
              <ul className="flex flex-wrap gap-2">{shelves.map((c) => <li key={c.slug}><Link href={`/categories/${c.slug}`} data-stop onClick={onClose} className={chip}>{c.name}</Link></li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
