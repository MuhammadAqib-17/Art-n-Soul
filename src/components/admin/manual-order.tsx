"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useIdempotencyKey } from "@/hooks/use-submit";
import { formatPrice } from "@/lib/format";
import { artworkImageUrl } from "@/lib/supabase/env";
import { createManualOrder, searchArtworks } from "@/services/actions/commerce";
import type { FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Input, Select, Textarea } from "../ui/field";
import { useAction } from "./controls";
import { Panel } from "./ui";

type Found = Awaited<ReturnType<typeof searchArtworks>>[number];

export function ManualOrder({ cities, pickup, customer }: { cities: string[]; pickup: boolean; customer?: { full_name: string; phone: string; email: string; city: string; address: string } }) {
  const router = useRouter();
  const key = useIdempotencyKey();
  const { pending, perform } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [chosen, setChosen] = useState<Found | null>(null);
  const [collect, setCollect] = useState(false);
  useEffect(() => {
    if (chosen) return;
    let old = false;
    const timer = setTimeout(() => { void searchArtworks(q).then((list) => { if (!old) setFound(list); }).catch(() => {}); }, 250);
    return () => { old = true; clearTimeout(timer); };
  }, [q, chosen]);

  return (
    <form noValidate className="grid items-start gap-4 xl:grid-cols-[1fr_24rem]" onSubmit={(event) => {
      event.preventDefault();
      const node = event.currentTarget;
      if (!chosen) return setErrors({ artwork_id: "Choose the artwork first." });
      setErrors({});
      const input = { ...Object.fromEntries(new FormData(node)), artwork_id: chosen.id, self_pickup: String(collect), idempotency_key: key.get(), expected_total: 0 };
      perform(() => createManualOrder(input), (r) => { if (r.data) { router.push(`/admin/orders/${r.data.id}`); return "moved"; } }, (r) => { setErrors(r.errors ?? {}); requestAnimationFrame(() => node.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); });
    }}>
      <Panel title="Customer"><div className="grid gap-5 p-5 sm:grid-cols-2">
        <Input label="Full name" name="full_name" required defaultValue={customer?.full_name} error={errors.full_name} />
        <Input label="Phone or WhatsApp" name="phone" type="tel" required placeholder="0300 1234567" defaultValue={customer?.phone} error={errors.phone} />
        <Input label="Email" name="email" type="email" optional defaultValue={customer?.email} error={errors.email} wrapClass="sm:col-span-2" />
        {pickup && <Checkbox className="sm:col-span-2" label="Customer collects it from the studio" checked={collect} onChange={(e) => setCollect(e.target.checked)} />}
        {!collect && <><Input label="City" name="city" required list="order-cities" defaultValue={customer?.city} error={errors.city} /><datalist id="order-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist><Input label="Postal code" name="postal_code" optional error={errors.postal_code} />
          <Textarea label="Full address" name="address" required rows={3} className="!min-h-24" wrapClass="sm:col-span-2" defaultValue={customer?.address} error={errors.address} /></>}
        <Input label="Delivery instructions" name="delivery_instructions" optional wrapClass="sm:col-span-2" error={errors.delivery_instructions} />
        <Textarea label="Order notes" name="customer_note" optional rows={2} className="!min-h-20" wrapClass="sm:col-span-2" error={errors.customer_note} />
      </div></Panel>
      <Panel title="Artwork"><div className="grid gap-5 p-5">
        {chosen ? (
          <div className="flex items-center gap-4"><span className="adm-thumb size-16">{chosen.image && <Image src={artworkImageUrl(chosen.image)} alt="" fill sizes="64px" className="object-cover" />}</span><span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{chosen.title}</span><span className="text-sm text-umber">{formatPrice(chosen.price)}, {chosen.free} free</span></span><Button size="sm" variant="outline" onClick={() => setChosen(null)}>Change</Button></div>
        ) : (
          <div>
            <span className="relative block"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-umber" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Find an artwork" aria-label="Find an artwork" aria-invalid={errors.artwork_id ? true : undefined} className="field !pl-10" /></span>
            {errors.artwork_id && <p role="alert" className="mt-1.5 text-[0.8125rem] font-medium text-madder">{errors.artwork_id}</p>}
            <ul className="mt-2 max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">{found.map((a) => <li key={a.id}><button type="button" disabled={a.free < 1} onClick={() => setChosen(a)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-linen/60 disabled:opacity-50"><span className="adm-thumb size-10">{a.image && <Image src={artworkImageUrl(a.image)} alt="" fill sizes="40px" className="object-cover" />}</span><span className="min-w-0 flex-1 truncate">{a.title}</span><span className="text-sm text-umber">{a.free < 1 ? "None free" : formatPrice(a.price)}</span></button></li>)}{!found.length && <li className="px-3 py-4 text-sm text-umber">Nothing found.</li>}</ul>
          </div>
        )}
        <Select key={chosen?.id} label="Quantity" name="quantity" defaultValue="1">{Array.from({ length: Math.max(1, Math.min(chosen?.free ?? 1, 20)) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select>
        <Input label="Coupon" name="coupon" optional maxLength={24} error={errors.coupon} />
        <p className="text-sm text-umber">Running offers and the delivery charge for the city are added automatically, as on the website. You can change the delivery charge afterwards.</p>
        <Button type="submit" pending={pending}>Create order</Button>
      </div></Panel>
    </form>
  );
}
