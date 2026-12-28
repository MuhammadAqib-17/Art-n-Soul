"use client";

import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { createContext, use, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { brand } from "@/config/brand";
import { filtersToQuery, pricePresets, sortOptions, type ShopFilters } from "@/lib/shop-filters";
import { availabilityValues } from "@/validations";
import { Button } from "../ui/button";
import { Sheet } from "../ui/sheet";

type Option = { slug: string; name: string; count: number };
type Shop = {
  filters: ShopFilters; pending: boolean; categories: Option[]; collections: Option[];
  update: (patch: Partial<ShopFilters>) => void; clear: () => void;
};
const ShopContext = createContext<Shop | null>(null);
const useShop = () => use(ShopContext)!;

/** The URL is the single source of truth for filters, so every view can be shared or bookmarked. */
export function ShopProvider({ filters, categories, collections, children }: Pick<Shop, "filters" | "categories" | "collections"> & { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(filters);
  const go = (next: ShopFilters) => startTransition(() => { setCurrent(next); router.push(`/shop${filtersToQuery(next)}`, { scroll: false }); });
  const value: Shop = {
    filters: current, pending, categories, collections,
    update: (patch) => go({ ...current, page: 1, ...patch }),
    clear: () => go({ q: "", category: [], collection: [], availability: [], min: undefined, max: undefined, offer: false, sort: current.sort, page: 1 }),
  };
  return <ShopContext value={value}>{children}</ShopContext>;
}

export function ShopResults({ children, skeleton }: { children: ReactNode; skeleton: ReactNode }) {
  const { pending } = useShop();
  return <div aria-busy={pending}>{pending ? skeleton : children}</div>;
}

const toggle = <T extends string>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
const availabilityLabels = { available: "Available", reserved: "Reserved", sold: "Sold out" };

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group/f border-b border-line last:border-0">
      <summary className="flex min-h-13 list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">{title}<ChevronDown className="size-4.5 text-brass transition-transform duration-300 group-open/f:rotate-180" aria-hidden /></summary>
      <fieldset className="pb-4"><legend className="sr-only">{title}</legend>{children}</fieldset>
    </details>
  );
}
function Check({ type = "checkbox", label, count, ...props }: { type?: "checkbox" | "radio"; label: string; count?: number; checked: boolean; onChange: () => void; name: string }) {
  return (
    <label className={clsx("-mx-2 flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 text-[0.9375rem] transition-colors hover:bg-linen/70", props.checked && "bg-linen/70 font-semibold")}>
      <input type={type} className="size-4.5 shrink-0 accent-wall" {...props} /><span className="flex-1">{label}</span>
      {count !== undefined && <span className="min-w-7 rounded-full bg-linen px-2 py-0.5 text-center text-xs font-medium tabular-nums text-umber">{count}</span>}
    </label>
  );
}

function PriceInputs() {
  const { filters, update } = useShop();
  const [error, setError] = useState("");
  return (
    <form noValidate onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const read = (key: string) => { const n = Number(String(form.get(key)).replace(/[,\s]/g, "")); return form.get(key) && Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined; };
      const min = read("min"), max = read("max");
      if (min !== undefined && max !== undefined && min > max) return setError("The lowest price is above the highest.");
      setError("");
      update({ min, max });
    }}>
      <div className="mt-2 flex items-center gap-2">
        <input name="min" inputMode="numeric" defaultValue={filters.min} aria-label={`Lowest price in ${brand.currency}`} placeholder="From" className="field !min-h-11 min-w-0 px-2.5 text-sm" />
        <input name="max" inputMode="numeric" defaultValue={filters.max} aria-label={`Highest price in ${brand.currency}`} placeholder="To" className="field !min-h-11 min-w-0 px-2.5 text-sm" />
        <Button type="submit" size="sm" variant="outline" className="shrink-0 !px-3">Go</Button>
      </div>
      {error && <p role="alert" className="mt-1.5 text-[0.8125rem] text-madder">{error}</p>}
    </form>
  );
}

function FilterPanel({ idPrefix }: { idPrefix: string }) {
  const { filters, update, categories, collections } = useShop();
  return (
    <>
      <Group title="Category">{categories.map((c) => <Check key={c.slug} name={`${idPrefix}-category`} label={c.name} count={c.count} checked={filters.category.includes(c.slug)} onChange={() => update({ category: toggle(filters.category, c.slug) })} />)}</Group>
      <Group title={`Price (${brand.currency})`}>
        <Check type="radio" name={`${idPrefix}-price`} label="Any price" checked={filters.min === undefined && filters.max === undefined} onChange={() => update({ min: undefined, max: undefined })} />
        {pricePresets.map((p) => <Check key={p.label} type="radio" name={`${idPrefix}-price`} label={p.label} checked={filters.min === p.min && filters.max === p.max} onChange={() => update({ min: p.min, max: p.max })} />)}
        <PriceInputs key={`${filters.min}-${filters.max}`} />
        <Check name={`${idPrefix}-offer`} label="Only pieces on offer" checked={filters.offer} onChange={() => update({ offer: !filters.offer })} />
      </Group>
      <Group title="Availability">{availabilityValues.map((v) => <Check key={v} name={`${idPrefix}-availability`} label={availabilityLabels[v]} checked={filters.availability.includes(v)} onChange={() => update({ availability: toggle(filters.availability, v) })} />)}</Group>
      <Group title="Collection">{collections.map((c) => <Check key={c.slug} name={`${idPrefix}-collection`} label={c.name} count={c.count} checked={filters.collection.includes(c.slug)} onChange={() => update({ collection: toggle(filters.collection, c.slug) })} />)}</Group>
    </>
  );
}

function useActiveFilters() {
  const { filters, update, categories, collections } = useShop();
  const n = (value: number) => value.toLocaleString("en-PK");
  const active: { key: string; label: string; remove: () => void }[] = [];
  if (filters.q) active.push({ key: "q", label: `“${filters.q}”`, remove: () => update({ q: "" }) });
  for (const slug of filters.category) active.push({ key: slug, label: categories.find((c) => c.slug === slug)?.name ?? slug, remove: () => update({ category: toggle(filters.category, slug) }) });
  if (filters.min !== undefined || filters.max !== undefined) {
    const label = filters.min === undefined ? `Up to ${n(filters.max!)}` : filters.max === undefined ? `From ${n(filters.min)}` : `${n(filters.min)} to ${n(filters.max)}`;
    active.push({ key: "price", label: `${label} ${brand.currency}`, remove: () => update({ min: undefined, max: undefined }) });
  }
  if (filters.offer) active.push({ key: "offer", label: "On offer", remove: () => update({ offer: false }) });
  for (const value of filters.availability) active.push({ key: value, label: availabilityLabels[value], remove: () => update({ availability: toggle(filters.availability, value) }) });
  for (const slug of filters.collection) active.push({ key: `c-${slug}`, label: collections.find((c) => c.slug === slug)?.name ?? slug, remove: () => update({ collection: toggle(filters.collection, slug) }) });
  return active;
}

export function ShopSidebar() {
  return <aside aria-label="Filters" className="panel hidden max-h-[calc(100dvh-7rem)] w-66 shrink-0 self-start overflow-y-auto px-5 py-1.5 lg:sticky lg:top-24 lg:block"><FilterPanel idPrefix="side" /></aside>;
}

export function ShopToolbar({ total }: { total: number }) {
  const { filters, update, clear, pending } = useShop();
  const [open, setOpen] = useState(false);
  const active = useActiveFilters();
  return (
    <div className="mb-5">
      <div className="panel flex flex-wrap items-center gap-2.5 p-2.5">
        <form role="search" className="flex min-w-0 flex-1 basis-full items-center gap-2 rounded-[0.7rem] border border-[#dcc39c] bg-[#fffdf9] pl-3.5 transition-colors focus-within:border-brass sm:basis-52" onSubmit={(event) => { event.preventDefault(); update({ q: String(new FormData(event.currentTarget).get("q")).trim() }); }}>
          <Search className="size-4.5 shrink-0 text-umber" aria-hidden />
          <input key={filters.q} name="q" type="search" defaultValue={filters.q} maxLength={80} placeholder="Search artwork" aria-label="Search artwork" enterKeyHint="search" className="min-h-11 w-full min-w-0 bg-transparent !outline-none placeholder:text-umber" />
        </form>
        <Button variant="outline" size="sm" className="flex-1 sm:flex-none lg:hidden" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <SlidersHorizontal className="size-4" aria-hidden />Filters{active.length > 0 && ` (${active.length})`}
        </Button>
        <label className="flex flex-1 items-center gap-2 text-sm sm:flex-none"><span className="text-umber max-sm:sr-only">Sort by</span>
          <select value={filters.sort} onChange={(event) => update({ sort: event.target.value as ShopFilters["sort"] })} className="field !min-h-11 !w-full text-sm sm:!w-48">
            {sortOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex min-h-10 flex-wrap items-center gap-2">
        <p aria-live="polite" className="mr-2 font-semibold">{pending ? "Updating…" : `${total} ${total === 1 ? "work" : "works"}`}</p>
        {active.map((item) => (
          <button key={item.key} type="button" onClick={item.remove} aria-label={`Remove filter ${item.label}`} className="inline-flex min-h-9 animate-page items-center gap-1.5 rounded-full border border-gilt bg-card pl-3.5 pr-2.5 text-sm font-medium transition-colors hover:border-madder hover:text-madder">{item.label}<X className="size-3.5" aria-hidden /></button>
        ))}
        {active.length > 0 && <button type="button" onClick={clear} className="min-h-9 px-2 text-sm font-medium underline underline-offset-4 hover:text-brass">Clear all</button>}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} side="right" label="Filters" className="flex flex-col bg-paper">
        <div className="flex items-center justify-between border-b border-line py-3 pl-6 pr-3"><h2 className="text-2xl">Filters</h2><button type="button" onClick={() => setOpen(false)} aria-label="Close filters" className="grid size-11 place-items-center"><X className="size-5" /></button></div>
        <div className="flex-1 overflow-y-auto px-6"><FilterPanel idPrefix="drawer" /></div>
        <div className="flex gap-3 border-t border-line bg-linen/60 p-4">
          {active.length > 0 && <Button variant="outline" onClick={clear} className="flex-1">Clear all</Button>}
          <Button onClick={() => setOpen(false)} pending={pending} className="flex-1">Show {total} {total === 1 ? "work" : "works"}</Button>
        </div>
      </Sheet>
    </div>
  );
}

export function ClearFiltersButton() {
  const { clear } = useShop();
  return <Button onClick={clear}>Clear all filters</Button>;
}
