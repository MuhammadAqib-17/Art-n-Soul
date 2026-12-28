import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/print-button";
import { LogoPicture } from "@/components/site/logo";
import { brand } from "@/config/brand";
import { paymentLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getOrder } from "@/services/admin";
import { getSiteSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: PageProps<"/admin/orders/[id]/invoice">) {
  await requireStaff();
  const [order, { contact }] = await Promise.all([getOrder((await params).id), getSiteSettings()]);
  if (!order) notFound();
  const cell = "border-b border-line py-3 align-top";
  const line = (label: string, value: string, strong = false) => <tr className={strong ? "text-lg font-semibold" : ""}><td colSpan={3} className="py-1.5 pr-6 text-right">{label}</td><td className="py-1.5 text-right tabular-nums">{value}</td></tr>;
  return (
    <main className="mx-auto max-w-3xl bg-white px-6 py-8 text-[0.9375rem] sm:my-8 sm:rounded-2xl sm:px-12 sm:py-10 sm:shadow-panel print:m-0 print:max-w-none print:p-0 print:shadow-none">
      <PrintButton />
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-gold pb-6">
        <div><LogoPicture kind="main" eager className="h-24" /><p className="mt-2 text-umber">{[contact.location, contact.whatsapp && `+${contact.whatsapp}`, contact.email].filter(Boolean).join(", ")}</p></div>
        <div className="text-right"><h1 className="text-2xl">Invoice</h1><p>{order.order_number}</p><p className="text-umber">{formatDate(order.created_at)}</p></div>
      </header>
      <section className="grid gap-6 py-6 sm:grid-cols-2 print:grid-cols-2">
        <div><h2 className="font-sans text-sm font-semibold tracking-normal">{order.self_pickup ? "Collected by" : "Deliver to"}</h2><p className="mt-1">{order.full_name}<br />{order.phone}{!order.self_pickup && <><br />{order.address}<br />{[order.city, order.postal_code].filter(Boolean).join(" ")}</>}</p>{order.delivery_instructions && <p className="mt-1 text-umber">{order.delivery_instructions}</p>}</div>
        <div><h2 className="font-sans text-sm font-semibold tracking-normal">Payment</h2><p className="mt-1">Cash on delivery, {paymentLabels[order.payment_status].toLowerCase()}</p>{order.courier_name && <p>{[order.courier_name, order.tracking_number].filter(Boolean).join(", ")}</p>}</div>
      </section>
      <table className="w-full border-collapse">
        <thead><tr className="text-left text-sm"><th className="border-b border-ink py-2 font-semibold">Artwork</th><th className="border-b border-ink py-2 text-right font-semibold">Quantity</th><th className="border-b border-ink py-2 pr-6 text-right font-semibold">Price</th><th className="border-b border-ink py-2 text-right font-semibold">Amount</th></tr></thead>
        <tbody>{order.items.map((i) => <tr key={i.id}><td className={cell}>{i.title}<span className="block text-sm text-umber">{[i.details, i.sku].filter(Boolean).join(", ")}</span></td><td className={`${cell} text-right tabular-nums`}>{i.quantity}</td><td className={`${cell} pr-6 text-right tabular-nums`}>{formatPrice(i.list_price)}</td><td className={`${cell} text-right tabular-nums`}>{formatPrice(i.list_price * i.quantity)}</td></tr>)}</tbody>
        <tfoot>
          <tr><td colSpan={4} className="h-3" /></tr>
          {order.discount_total > 0 && line("Offer", `−${formatPrice(order.discount_total)}`)}{order.coupon_discount > 0 && line(`Coupon ${order.coupon_code ?? ""}`, `−${formatPrice(order.coupon_discount)}`)}
          {line("Delivery", formatPrice(order.delivery_charge))}{line(order.payment_status === "unpaid" ? "To pay in cash" : "Total", formatPrice(order.total), true)}
        </tfoot>
      </table>
      <p className="mt-12 text-umber">Thank you for buying from {brand.name}.</p>
    </main>
  );
}
