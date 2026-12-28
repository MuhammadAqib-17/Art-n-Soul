"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import type { Quote } from "@/services/pricing";
import { formatPrice } from "@/lib/format";
import { useIdempotencyKey, useSubmit } from "@/hooks/use-submit";
import { checkoutSchema } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Honeypot, Input, Select, Textarea } from "../ui/field";
import { FormMessage } from "./feedback";

type Address = { id: string; label: string; full_name: string; phone: string; city: string; address: string; postal_code: string | null };
type Props = {
  artwork: { id: string; title: string; details: string; imageUrl: string | null; maxQuantity: number };
  initial: Quote; cities: string[]; pickup: { enabled: boolean; address: string };
  defaults: { name: string; email: string; phone: string; city: string }; addresses: Address[]; emailUpdates: boolean;
};
const json = (body: unknown) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function CheckoutForm({ artwork, initial, cities, pickup, defaults, addresses, emailUpdates }: Props) {
  const router = useRouter();
  const key = useIdempotencyKey();
  const [quantity, setQuantity] = useState(1);
  const [city, setCity] = useState(defaults.city);
  const [collect, setCollect] = useState(false);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState(initial);
  const asked = JSON.stringify([quantity, city, collect, coupon]);
  const [answered, setAnswered] = useState(asked);
  // Busy from the first keystroke, so nobody can order against a total that is about to change.
  const busy = asked !== answered;
  const [problem, setProblem] = useState("");
  const [address, setAddress] = useState<Address | null>(null);

  // The server works out every figure; this only asks again when something changes.
  useEffect(() => {
    if (asked === answered) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/orders/quote", { ...json({ artwork_id: artwork.id, quantity, city, self_pickup: collect, coupon }), signal: abort.signal });
        const body = (await res.json()) as { quote?: Quote; message?: string };
        if (body.quote) { setQuote(body.quote); setProblem(""); } else setProblem(body.message ?? "The total could not be updated.");
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setProblem("The total could not be updated. Check your connection.");
      }
      setAnswered(asked);
    }, 350);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [artwork.id, quantity, city, collect, coupon, asked, answered]);

  const { status, errors, message, onSubmit, formRef } = useSubmit<{ token: string }>(
    checkoutSchema,
    (form) => fetch("/api/orders", json(Object.fromEntries(form))),
    {
      prepare: (form) => {
        form.set("idempotency_key", key.get()); form.set("artwork_id", artwork.id); form.set("quantity", String(quantity));
        form.set("self_pickup", String(collect)); form.set("coupon", coupon); form.set("expected_total", String(quote.total));
      },
      onDone: ({ token }) => router.push(`/order/${token}?placed=1`),
      onFail: (reply) => { if (reply.quote) setQuote(reply.quote as Quote); },
    },
  );
  const value = (field: "full_name" | "phone" | "address" | "postal_code", fallback = "") => address?.[field] ?? fallback;

  const row = "flex justify-between gap-6";
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="relative grid gap-x-7 gap-y-5 lg:grid-cols-[1.45fr_1fr] xl:gap-x-10">
      <Honeypot />
      <div className="grid content-start gap-5">
        <fieldset className="panel grid gap-x-4 gap-y-5 p-5 sm:grid-cols-2 sm:p-7" key={address?.id ?? "new"}>
          <legend className="sr-only">Where should it go?</legend>
          <h2 aria-hidden className="title-md sm:col-span-2">Where should it go?</h2>
          {addresses.length > 0 && !collect && (
            <Select label="Saved address" wrapClass="sm:col-span-2" value={address?.id ?? ""} onChange={(e) => { const next = addresses.find((a) => a.id === e.target.value) ?? null; setAddress(next); if (next) setCity(next.city); }}>
              <option value="">Enter a new address</option>
              {addresses.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.address}, {a.city}</option>)}
            </Select>
          )}
          <Input label="Full name" name="full_name" autoComplete="name" required defaultValue={value("full_name", defaults.name)} error={errors.full_name} />
          <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" required placeholder="0300 1234567" defaultValue={value("phone", defaults.phone)} error={errors.phone} hint="We confirm every order by phone or WhatsApp." />
          <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" optional wrapClass="sm:col-span-2" defaultValue={defaults.email} error={errors.email} hint={emailUpdates ? "Add it if you would like updates by email." : undefined} />
          {pickup.enabled && <Checkbox className="sm:col-span-2" label="I will collect it from the studio" hint={pickup.address || "The address is shared when your order is confirmed."} checked={collect} onChange={(e) => setCollect(e.target.checked)} />}
          {!collect && (
            <>
              <Input label="City" name="city" autoComplete="address-level2" required list="cities" value={city} onChange={(e) => setCity(e.target.value)} error={errors.city} />
              <datalist id="cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
              <Input label="Postal code" name="postal_code" autoComplete="postal-code" optional maxLength={12} defaultValue={value("postal_code")} error={errors.postal_code} />
              <Textarea label="Full address" name="address" autoComplete="street-address" required rows={3} className="!min-h-24" wrapClass="sm:col-span-2" placeholder="House, street, area, nearest landmark" defaultValue={value("address")} error={errors.address} />
              <Input label="Delivery instructions" name="delivery_instructions" optional maxLength={500} wrapClass="sm:col-span-2" placeholder="Call before coming, leave with the guard" error={errors.delivery_instructions} />
            </>
          )}
        </fieldset>
        <fieldset className="panel p-5 sm:p-7">
          <legend className="sr-only">Anything the artist should know?</legend>
          <h2 aria-hidden className="title-md mb-4">Anything the artist should know?</h2>
          <Textarea label="Order notes" name="customer_note" optional rows={3} maxLength={1000} error={errors.customer_note} />
        </fieldset>
      </div>

      <section aria-label="Your order" className="panel self-start !bg-linen p-5 sm:p-7 lg:sticky lg:top-24">
        <div className="flex gap-4">
          {artwork.imageUrl && <span className="relative size-22 shrink-0 overflow-hidden rounded-xl bg-paper"><Image src={artwork.imageUrl} alt="" fill sizes="88px" className="object-contain p-1.5" /></span>}
          <div className="min-w-0"><h2 className="text-xl leading-tight">{artwork.title}</h2><p className="mt-1 text-sm text-umber">{artwork.details}</p></div>
        </div>
        {artwork.maxQuantity > 1 && (
          <Select label="Quantity" wrapClass="mt-5" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
            {Array.from({ length: Math.min(artwork.maxQuantity, 10) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </Select>
        )}
        <div className="mt-5 flex items-end gap-2">
          <Input label="Coupon" optional maxLength={24} autoCapitalize="characters" wrapClass="flex-1" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setCoupon(code.trim()); } }} />
          {coupon && code.trim() === coupon ? <Button variant="outline" size="sm" className="!min-h-12" onClick={() => { setCoupon(""); setCode(""); }}>Remove</Button>
            : <Button variant="outline" size="sm" className="!min-h-12" onClick={() => setCoupon(code.trim())}>Apply</Button>}
        </div>
        <div aria-live="polite" className="text-sm">
          {coupon !== "" && !busy && (quote.couponMessage ? <p className="mt-2 font-medium text-madder">{quote.couponMessage}</p> : quote.couponCode === coupon ? <p className="mt-2 font-medium text-leaf">{coupon} is applied.</p> : null)}
        </div>
        <dl className={`mt-6 grid gap-2.5 border-t border-umber/25 pt-5 text-[0.9375rem] tabular-nums transition-opacity ${busy ? "opacity-50" : ""}`} aria-busy={busy}>
          <div className={row}><dt>{quote.quantity > 1 ? `Artwork (${quote.quantity} × ${formatPrice(quote.listPrice)})` : "Artwork"}</dt><dd>{formatPrice(quote.subtotal)}</dd></div>
          {quote.discountTotal > 0 && <div className={`${row} text-madder`}><dt>{quote.offerLabel}</dt><dd>−{formatPrice(quote.discountTotal)}</dd></div>}
          {quote.couponDiscount > 0 && <div className={`${row} text-madder`}><dt>Coupon {quote.couponCode}</dt><dd>−{formatPrice(quote.couponDiscount)}</dd></div>}
          <div className={row}><dt>Delivery{quote.deliveryReason && <span className="block text-[0.8125rem] text-umber">{quote.deliveryReason}</span>}{!quote.deliveryReason && quote.deliveryEstimate && <span className="block text-[0.8125rem] text-umber">{quote.deliveryEstimate}</span>}</dt><dd>{quote.deliveryCharge ? formatPrice(quote.deliveryCharge) : "Free"}</dd></div>
          <div className={`${row} mt-2 items-baseline border-t border-umber/25 pt-4 text-lg font-semibold`}><dt>To pay in cash</dt><dd data-testid="total" className="flex items-center gap-2 text-[1.375rem]">{busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}{formatPrice(quote.total)}</dd></div>
        </dl>
        <p className="mt-5 text-sm text-umber">Cash on delivery. You pay the courier when the parcel arrives; nothing is charged here.</p>
        <div className="mt-5 grid gap-4">
          <FormMessage>{message ?? problem}</FormMessage>
          <Button type="submit" pending={status !== "idle"} disabled={busy} className="!min-h-13 !text-base">{status === "idle" ? `Place order, ${formatPrice(quote.total)}` : "Placing your order"}</Button>
        </div>
      </section>
    </form>
  );
}
