"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { updateArtworkQuick } from "@/services/actions/admin";
import type { Availability } from "@/types/database";
import { useAction } from "./controls";

type Row = { id: string; title: string; price: number; availability: Availability; stock_quantity: number; on_hold: boolean; is_featured: boolean; is_published: boolean };

function NumberCell({ value: saved, label, save, width }: { value: number; label: string; width: string; save: (value: number) => ReturnType<typeof updateArtworkQuick> }) {
  const { pending, perform } = useAction();
  const [value, setValue] = useState(String(saved));
  const commit = () => {
    const next = Number(value.replace(/[,\s]/g, ""));
    if (!value.trim() || !Number.isInteger(next) || next < 0) return setValue(String(saved));
    if (next !== saved) perform(() => save(next), undefined, () => setValue(String(saved)));
  };
  return <input value={value} disabled={pending} inputMode="numeric" aria-label={label} onChange={(e) => setValue(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setValue(String(saved)); }} className={`field !min-h-10 !px-2.5 text-right text-sm tabular-nums ${width}`} />;
}
export function PriceCell({ row }: { row: Row }) {
  return <NumberCell value={row.price} label={`Price of ${row.title}`} width="!w-28" save={(price) => updateArtworkQuick(row.id, { price })} />;
}
export function StockCell({ row }: { row: Row }) {
  return <NumberCell value={row.stock_quantity} label={`Stock of ${row.title}`} width="!w-18" save={(stock_quantity) => updateArtworkQuick(row.id, { stock_quantity })} />;
}
export function HoldCell({ row }: { row: Row }) {
  const { pending, perform } = useAction();
  return <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4.5 accent-wall" checked={row.on_hold} disabled={pending} aria-label={`Hold ${row.title}`} onChange={() => perform(() => updateArtworkQuick(row.id, { on_hold: !row.on_hold }))} />{row.on_hold ? "On hold" : "Hold"}</label>;
}
export function FeaturedCell({ row }: { row: Row }) {
  const { pending, perform } = useAction();
  return <button type="button" disabled={pending} aria-pressed={row.is_featured} aria-label={`Feature ${row.title}`} onClick={() => perform(() => updateArtworkQuick(row.id, { is_featured: !row.is_featured }))} className="grid size-11 place-items-center rounded-lg transition-colors hover:bg-linen"><Star className={`size-4.5 ${row.is_featured ? "fill-brass text-brass" : "text-umber"}`} strokeWidth={1.6} /></button>;
}
export function PublishedCell({ row }: { row: Row }) {
  const { pending, perform } = useAction();
  return <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4.5 accent-wall" checked={row.is_published} disabled={pending} aria-label={`Show ${row.title} in the shop`} onChange={() => perform(() => updateArtworkQuick(row.id, { is_published: !row.is_published }))} />{row.is_published ? "Live" : "Draft"}</label>;
}
