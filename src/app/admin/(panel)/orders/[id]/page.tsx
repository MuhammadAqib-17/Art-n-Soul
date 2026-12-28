import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Notes } from "@/components/admin/notes";
import { StatusSteps } from "@/components/admin/status-panel";
import { AdminHeader, History, Panel, StatusText } from "@/components/admin/ui";
import { WhatsAppComposer } from "@/components/admin/whatsapp-composer";
import { ButtonLink } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { nextOrderStatuses, orderStatusLabels, paymentLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { fillTemplate, formatDateTime, formatPrice } from "@/lib/format";
import { getOrder, getTemplates } from "@/services/admin";
import { setOrderStatus, setPaymentStatus, updateOrderDetails } from "@/services/actions/commerce";
import { emailChannel } from "@/services/email";
import { getSiteSettings } from "@/services/settings";
import type { OrderStatus } from "@/types/database";

export const metadata: Metadata = { title: "Order" };
const verbs: Partial<Record<OrderStatus, { label: string; note?: string; danger?: boolean; needsReason?: boolean }>> = {
  confirmed: { label: "Confirm order" }, processing: { label: "Start packing" }, ready_to_dispatch: { label: "Ready to dispatch" }, dispatched: { label: "Mark dispatched", note: "Add the courier and tracking number first if you have them." },
  delivered: { label: "Mark delivered", note: "The piece leaves your stock and the amount counts as revenue." }, failed_delivery: { label: "Delivery failed", danger: true, note: "The piece stays held until you send it again, cancel or take it back." },
  returned: { label: "Mark returned", danger: true, note: "The piece goes back into stock." }, cancelled: { label: "Cancel order", danger: true, needsReason: true, note: "The piece goes back on sale. The customer can see the reason." },
};

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const user = await requireStaff();
  const { id } = await params;
  const [order, templates, { delivery }] = await Promise.all([getOrder(id), getTemplates("order"), getSiteSettings()]);
  if (!order) notFound();
  const link = `${brand.siteUrl}/order/${order.tracking_token}`;
  const address = order.self_pickup ? "Collecting from the studio" : [order.address, order.city, order.postal_code].filter(Boolean).join(", ");
  const values = { customer_name: order.full_name, brand: brand.name, order_number: order.order_number, artwork_name: order.items.map((i) => i.title).join(", "), price: formatPrice(order.total), address, courier: order.courier_name || "our courier", tracking_number: order.tracking_number, tracking_link: order.tracking_url || link, delivery_charge: formatPrice(order.delivery_charge), ready_date: "", request_number: order.request?.reference };
  const steps = nextOrderStatuses[order.status].map((s) => ({ value: s, ...(verbs[s] ?? { label: orderStatusLabels[s] }), ...(s === "dispatched" && emailChannel.enabled && { note: `${verbs.dispatched!.note} The customer gets an email if they gave an address.` }) }));
  const pay = order.payment_status === "unpaid" ? !["dispatched", "delivered"].includes(order.status) ? [] : [{ value: "collected", label: "Cash collected" }] : order.payment_status === "collected" ? [{ value: "refunded", label: "Mark refunded", danger: true, note: "Use this after you have given the money back." }, { value: "unpaid", label: "Undo" }] : [];
  const row = "flex justify-between gap-6";
  return (
    <>
      <AdminHeader title={order.order_number} text={`${orderStatusLabels[order.status]}, ${paymentLabels[order.payment_status].toLowerCase()}. Placed ${formatDateTime(order.created_at)}${order.source === "manual" ? " by the studio" : order.source === "custom_request" ? " from a custom request" : " on the website"}.`}>
        <ButtonLink href={`/admin/orders/${id}/invoice`} target="_blank" variant="outline" size="sm">Print invoice</ButtonLink><ButtonLink href="/admin/orders" variant="outline" size="sm">Back to orders</ButtonLink>
      </AdminHeader>
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-4">
          <Panel title="What to do next"><div className="grid gap-4 p-5"><p className="flex flex-wrap gap-2"><StatusText status={order.status}>{orderStatusLabels[order.status]}</StatusText><StatusText status={order.payment_status === "collected" ? "completed" : "closed"}>{paymentLabels[order.payment_status]}</StatusText></p>
            {order.status === "pending_confirmation" && order.reserved_until && <p className="text-[0.9375rem] text-umber">Held until {formatDateTime(order.reserved_until)}. After that it is cancelled automatically.</p>}
            {order.cancel_reason && <p>Reason: {order.cancel_reason}</p>}
            <StatusSteps key={order.status} steps={steps} action={setOrderStatus.bind(null, id)} />
          </div></Panel>
          <Panel title="Artwork and amount">
            <ul className="divide-y divide-line">{order.items.map((i) => <li key={i.id} className="flex items-center gap-4 px-5 py-3.5"><span className="adm-thumb size-16">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="64px" className="object-cover" />}</span><span className="min-w-0 flex-1">{i.artwork_id ? <Link href={`/admin/artworks/${i.artwork_id}`} className="font-semibold leading-snug hover:text-brass">{i.title}</Link> : <span className="font-semibold leading-snug">{i.title}</span>}<span className="block text-sm text-umber">{[i.details, i.sku].filter(Boolean).join(", ")}</span></span><span className="text-right tabular-nums">{i.quantity > 1 && <span className="text-sm text-umber">{i.quantity} × {formatPrice(i.unit_price)}<br /></span>}{formatPrice(i.line_total)}</span></li>)}</ul>
            <dl className="grid gap-1.5 border-t border-line p-5 text-[0.9375rem] tabular-nums">
              <div className={row}><dt>Original price</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              {order.discount_total > 0 && <div className={row}><dt>Offer</dt><dd>−{formatPrice(order.discount_total)}</dd></div>}
              {order.coupon_discount > 0 && <div className={row}><dt>Coupon {order.coupon_code}</dt><dd>−{formatPrice(order.coupon_discount)}</dd></div>}
              <div className={row}><dt>Delivery</dt><dd>{formatPrice(order.delivery_charge)}</dd></div>
              <div className={`${row} mt-1 border-t border-line pt-3 text-lg font-semibold`}><dt>To collect</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
            <div className="flex flex-wrap items-center gap-4 border-t border-line p-5"><p className="mr-auto">{paymentLabels[order.payment_status]}{order.collected_at && order.payment_status === "collected" && <span className="text-umber">, {formatDateTime(order.collected_at)}</span>}</p>{pay.length > 0 ? <StatusSteps key={order.payment_status} steps={pay} action={setPaymentStatus.bind(null, id)} /> : order.payment_status === "unpaid" && !["cancelled", "returned"].includes(order.status) && <span className="text-[0.9375rem] text-umber">The button to record the cash appears once the order is dispatched.</span>}</div>
          </Panel>
          <Panel title="Delivery details"><div className="p-5">
            <ActionForm key={order.updated_at} submit="Save details" action={updateOrderDetails.bind(null, id)} fields={[
              { name: "full_name", label: "Name", value: order.full_name, required: true }, { name: "phone", label: "Phone", type: "tel", value: order.phone, required: true },
              { name: "email", label: "Email", type: "email", value: order.email }, { name: "city", label: "City", value: order.city, required: true },
              { name: "address", label: "Address", type: "textarea", value: order.address, required: true, wide: true }, { name: "postal_code", label: "Postal code", value: order.postal_code },
              { name: "delivery_charge", label: "Delivery charge", type: "number", value: order.delivery_charge, required: true }, { name: "delivery_instructions", label: "Delivery instructions", value: order.delivery_instructions, wide: true },
              { name: "courier_name", label: "Courier", value: order.courier_name, list: delivery.couriers }, { name: "tracking_number", label: "Tracking number", value: order.tracking_number },
              { name: "tracking_url", label: "Tracking link", type: "url", value: order.tracking_url }, { name: "delivery_estimate", label: "Delivery time", value: order.delivery_estimate },
            ]} />
          </div></Panel>
          <Notes entity="order" id={id} notes={order.notes} userId={user.id} />
        </div>
        <div className="grid gap-4">
          <Panel title="Customer"><div className="grid gap-5 p-5">
            <div><p className="text-lg font-semibold">{order.full_name}</p><p>{order.phone}</p>{order.email && <p className="break-all">{order.email}</p>}<p className="mt-1.5 text-umber">{address}</p>{order.customer_note && <p className="mt-3 rounded-xl bg-linen/70 px-4 py-3">“{order.customer_note}”</p>}
              <p className="mt-3 flex flex-wrap gap-x-5 text-sm">{order.customer_id && <Link href={`/admin/customers/${order.customer_id}`} className="font-semibold text-brass hover:text-ink">Customer profile</Link>}{order.request && <Link href={`/admin/requests/${order.request.id}`} className="font-semibold text-brass hover:text-ink">Request {order.request.reference}</Link>}<a href={link} target="_blank" rel="noreferrer" className="font-semibold text-brass hover:text-ink">Customer’s order page</a></p></div>
            <div className="border-t border-line pt-5"><WhatsAppComposer key={order.updated_at} phone={order.phone} messages={templates.map((t) => ({ label: t.label, text: fillTemplate(t.body, values) }))} /></div>
          </div></Panel>
          <Panel title="History"><History items={order.history.map((h) => ({ ...h, label: orderStatusLabels[h.status], element: <StatusText status={h.status}>{orderStatusLabels[h.status]}</StatusText> }))} /></Panel>
        </div>
      </div>
    </>
  );
}
