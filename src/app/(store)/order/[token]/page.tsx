import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Stroke } from "@/components/ui/motion";
import { CustomCta } from "@/components/site/custom-cta";
import { CatalogueNotice } from "@/components/site/notice";
import { WhatsAppIcon } from "@/components/site/social-icons";
import { buttonClass } from "@/components/ui/button";
import { orderStatusLabels, paymentLabels } from "@/config/statuses";
import { formatDate, formatDateTime, formatPrice, orderMessage, whatsappLink } from "@/lib/format";
import { getOrderByToken } from "@/services/orders";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";
import type { OrderStatus } from "@/types/database";

// The address contains the customer's private key to this order.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

const steps: OrderStatus[] = ["pending_confirmation", "confirmed", "processing", "ready_to_dispatch", "dispatched", "delivered"];
const explain: Record<OrderStatus, string> = {
  pending_confirmation: "The studio will call or message you to confirm the order. The piece is held for you until then.",
  confirmed: "Your order is confirmed and will be packed soon.", processing: "Your artwork is being prepared and packed.", ready_to_dispatch: "It is packed and waiting for the courier.",
  dispatched: "It is on its way. Please keep the cash ready.", delivered: "Delivered. Thank you for giving it a home.", cancelled: "This order was cancelled and nothing is owed.",
  returned: "This order was returned.", failed_delivery: "The courier could not deliver it. The studio will contact you to arrange another try.",
};

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[token]">) {
  const [{ token }, query, { contact, delivery }] = await Promise.all([params, searchParams, getSiteSettings()]);
  const result = await load(() => getOrderByToken(token));
  if (!result.ok) return <div className="shell py-20"><CatalogueNotice failure={result} /></div>;
  if (!result.data) notFound();
  const order = result.data;
  const placed = query.placed === "1" && order.status === "pending_confirmation";
  const first = order.items[0];
  const reached = new Map(order.history.map((h) => [h.status, h.created_at]));
  const onTrack = steps.includes(order.status);
  const row = "flex justify-between gap-6";
  return (
    <div className="shell pb-16 pt-8 sm:pt-12 lg:pb-20">
      <header className="on-wall relative grid items-end gap-x-[4vw] gap-y-6 overflow-hidden rounded-3xl bg-linear-120 from-[#144a36] to-wall-deep p-6 text-white shadow-lift sm:p-9 lg:grid-cols-[1.6fr_1fr] lg:p-11">
        <Stroke rotate={-14} className="-right-16 -top-6 w-[26rem] opacity-15" />
        <div>
          {placed && <span className="mb-4 grid size-12 place-items-center rounded-full bg-glow text-wall-deep"><Check className="size-6" strokeWidth={2.4} aria-hidden /></span>}
          <p className="text-white/85">Order <strong data-testid="order-number" className="font-semibold tracking-wide text-white">{order.order_number}</strong>, {formatDate(order.created_at)}</p>
          <h1 className="title-xl mt-2 max-w-[18ch]">{placed ? "Thank you. Your order is in." : orderStatusLabels[order.status]}</h1>
          <p className="lede mt-3 max-w-[52ch] text-white/90">{explain[order.status]}{order.cancel_reason && order.status === "cancelled" && ` Reason: ${order.cancel_reason}`}</p>
        </div>
        <div className="relative lg:justify-self-end">
          {contact.whatsapp && <a href={whatsappLink(contact.whatsapp, orderMessage(order.order_number, first?.title ?? "", order.total))} target="_blank" rel="noreferrer" className={buttonClass("paper")}><WhatsAppIcon className="size-5" />{placed ? "Confirm on WhatsApp" : "Ask about this order"}</a>}
          <p className="mt-3 max-w-[38ch] text-sm text-white/85">Keep this page’s address to come back later, or use your order number and phone on the <Link href="/track" className="text-white underline underline-offset-4">tracking page</Link>.</p>
        </div>
      </header>

      <div className="grid gap-5 pt-5 lg:grid-cols-[1fr_1.15fr] lg:gap-7 lg:pt-7">
        <section className="panel self-start p-5 sm:p-7">
          <h2 className="title-md">Progress</h2>
          <ol className="mt-4">
            {(onTrack ? steps : [...new Set(order.history.map((h) => h.status))]).map((step) => {
              const at = reached.get(step);
              return (
                <li key={step} aria-current={step === order.status ? "step" : undefined} className={`relative flex min-h-13 items-center gap-3.5 py-2 not-last:after:absolute not-last:after:left-[0.8125rem] not-last:after:top-[calc(50%+0.875rem)] not-last:after:h-[calc(100%-1.75rem)] not-last:after:w-0.5 ${at ? "not-last:after:bg-leaf" : "text-umber not-last:after:bg-line"} ${step === order.status ? "font-semibold" : ""}`}>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${at ? "border-leaf bg-leaf text-white" : "border-line bg-paper"}`}>{at && <Check className="size-3.5" strokeWidth={3} aria-hidden />}</span>
                  <span className="flex-1">{orderStatusLabels[step]}</span>{at && <span className="text-sm font-normal text-umber">{formatDateTime(at)}</span>}
                </li>
              );
            })}
          </ol>
          {(order.tracking_number || order.courier_name) && (
            <div className="mt-5 rounded-xl bg-linen px-5 py-4"><h3 className="text-xl">Courier</h3><p className="mt-1">{[order.courier_name, order.tracking_number].filter(Boolean).join(", ")}</p>{order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer" className="hm-link mt-2 inline-block">Follow the parcel</a>}</div>
          )}
        </section>
        <section className="panel self-start p-5 sm:p-7">
          <h2 className="sr-only">What you ordered</h2>
          <ul className="grid gap-5">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-4">
                {item.imageUrl && <span className="relative size-22 shrink-0 overflow-hidden rounded-xl bg-linen"><Image src={item.imageUrl} alt="" fill sizes="88px" className="object-contain p-1.5" /></span>}
                <span className="min-w-0 flex-1">{item.artwork ? <Link href={`/artwork/${item.artwork.slug}`} className="font-semibold leading-tight hover:text-brass">{item.title}</Link> : <span className="font-semibold leading-tight">{item.title}</span>}<span className="block text-sm text-umber">{item.details}</span><span className="block text-sm text-umber">Quantity {item.quantity}</span></span>
              </li>
            ))}
          </ul>
          <dl className="mt-6 grid gap-2.5 border-t border-line pt-5 text-[0.9375rem] tabular-nums">
            <div className={row}><dt>Artwork</dt><dd>{formatPrice(order.subtotal)}</dd></div>
            {order.discount_total > 0 && <div className={`${row} text-madder`}><dt>Offer</dt><dd>−{formatPrice(order.discount_total)}</dd></div>}
            {order.coupon_discount > 0 && <div className={`${row} text-madder`}><dt>Coupon {order.coupon_code}</dt><dd>−{formatPrice(order.coupon_discount)}</dd></div>}
            <div className={row}><dt>Delivery{!order.self_pickup && order.delivery_estimate && <span className="block text-[0.8125rem] text-umber">{order.delivery_estimate}</span>}</dt><dd>{order.delivery_charge ? formatPrice(order.delivery_charge) : "Free"}</dd></div>
            <div className={`${row} mt-2 border-t border-line pt-4 text-lg font-semibold`}><dt>{order.payment_status === "unpaid" ? "To pay in cash" : `Total, ${paymentLabels[order.payment_status].toLowerCase()}`}</dt><dd>{formatPrice(order.total)}</dd></div>
          </dl>
          <div className="mt-6 border-t border-line pt-5 text-[0.9375rem]">
            <h3 className="text-xl">{order.self_pickup ? "Collection" : "Delivery to"}</h3>
            <p className="mt-1">{order.full_name}, {order.phone}</p>
            <p className="text-umber">{order.self_pickup ? delivery.pickup_address || "The studio will send you the address." : [order.address, order.city, order.postal_code].filter(Boolean).join(", ")}</p>
            {order.delivery_instructions && <p className="text-umber">{order.delivery_instructions}</p>}
          </div>
        </section>
      </div>
      <CustomCta look="line" className="mt-7" heading="A wall left over?" text="The artist can paint a companion to this piece, or something entirely your own." label="Commission your own artwork" />
    </div>
  );
}
