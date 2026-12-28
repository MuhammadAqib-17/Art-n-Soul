import type { Metadata } from "next";
import { PolicyText } from "@/components/site/legal";
import { formatPrice } from "@/lib/format";
import { getDeliveryRules } from "@/services/promotions";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Delivery", description: "Delivery charges, times and how cash on delivery works.", alternates: { canonical: "/shipping" } };

const draft = `## How it works
Every order is paid in cash when it arrives. After you order, the studio calls or messages you to confirm the piece and the address. Nothing leaves the studio before that.

## Packing
Pieces are wrapped and boxed by hand. Works on paper travel flat.

## On the day
Please have the exact amount ready for the courier, and make sure somebody is at the address. If a delivery fails, the studio will contact you to arrange another try.

## Collecting it yourself
When collection is offered, you can choose it at checkout and there is no delivery charge.`;

export default async function ShippingPage() {
  const [{ policies, delivery }, rules] = await Promise.all([getSiteSettings(), load(getDeliveryRules)]);
  const zones = rules.ok ? rules.data.zones.map((z) => ({ ...z, cities: rules.data.cities.filter((c) => c.zone_id === z.id) })).filter((z) => z.cities.length) : [];
  const special = zones.flatMap((z) => z.cities.filter((c) => c.charge !== null && c.charge !== z.charge));
  return (
    <PolicyText title="Delivery" intro="What it costs, how long it takes, and how paying in cash works." text={policies.shipping || draft} draft={!policies.shipping}>
      <h2 className="title-md">Charges</h2>
      <dl className="mt-4 overflow-hidden rounded-2xl border border-line bg-card">
        {zones.map((z) => <div key={z.id} className="grid gap-x-6 border-b border-line px-5 py-4 last:border-0 sm:grid-cols-[1fr_auto]"><dt>{z.cities.map((c) => c.city).join(", ")}{z.estimate && <span className="block text-sm text-umber">{z.estimate}</span>}</dt><dd className="font-medium tabular-nums">{formatPrice(z.charge)}</dd></div>)}
        {special.map((c) => <div key={c.city} className="grid gap-x-6 border-b border-line px-5 py-4 last:border-0 sm:grid-cols-[1fr_auto]"><dt>{c.city}</dt><dd className="font-medium tabular-nums">{formatPrice(c.charge!)}</dd></div>)}
        <div className="grid gap-x-6 border-b border-line px-5 py-4 last:border-0 sm:grid-cols-[1fr_auto]"><dt>{zones.length ? "Everywhere else in Pakistan" : "Across Pakistan"}{delivery.estimate && <span className="block text-sm text-umber">{delivery.estimate}</span>}</dt><dd className="font-medium tabular-nums">{formatPrice(delivery.default_charge)}</dd></div>
      </dl>
      {delivery.free_from !== null && <p className="mt-4 rounded-xl bg-sage/60 px-4 py-3 font-medium">Delivery is free on orders from {formatPrice(delivery.free_from)}.</p>}
    </PolicyText>
  );
}
