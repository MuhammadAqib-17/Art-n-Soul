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
import { nextRequestStatuses, orderStatusLabels, requestStatusLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { fillTemplate, formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { signReferences } from "@/services/account";
import { getRequest, getTemplates } from "@/services/admin";
import { convertRequest, setRequestStatus, updateRequestDetails } from "@/services/actions/commerce";
import { getDeliveryRules } from "@/services/promotions";
import type { RequestStatus } from "@/types/database";

export const metadata: Metadata = { title: "Custom request" };
const verbs: Record<RequestStatus, { label: string; danger?: boolean; needsReason?: boolean; note?: string }> = {
  new: { label: "New" }, contacted: { label: "Mark contacted" }, confirmed: { label: "Confirm request" }, in_progress: { label: "Start the artwork" }, artwork_ready: { label: "Artwork is ready" }, completed: { label: "Mark completed" },
  cancelled: { label: "Cancel request", danger: true, needsReason: true, note: "The customer can see that it was cancelled." },
};

export default async function RequestPage({ params }: PageProps<"/admin/requests/[id]">) {
  const user = await requireStaff();
  const { id } = await params;
  const [request, templates, rules] = await Promise.all([getRequest(id), getTemplates("request"), getDeliveryRules()]);
  if (!request) notFound();
  const images = await signReferences(request.images);
  const open = request.orders.find((o) => !["cancelled", "returned"].includes(o.status));
  const convertible = !open && request.agreed_price !== null && ["confirmed", "in_progress", "artwork_ready"].includes(request.status);
  const values = { customer_name: request.full_name, brand: brand.name, request_number: request.reference, artwork_name: request.artwork_title || request.artwork_type, price: request.agreed_price === null ? "to be agreed" : formatPrice(request.agreed_price), delivery_charge: request.delivery_charge === null ? "the courier charge" : formatPrice(request.delivery_charge), ready_date: request.estimated_completion ? formatDate(request.estimated_completion) : "a date we agree" };
  const facts = [["Type", request.artwork_type], ["Size", request.dimensions], ["Medium", request.medium], ["Budget", request.budget], ["Needed by", request.needed_by && formatDate(request.needed_by)]].filter(([, v]) => v);
  return (
    <>
      <AdminHeader title={request.reference} text={`${requestStatusLabels[request.status]}. Sent ${formatDateTime(request.created_at)}.`}><ButtonLink href="/admin/requests" variant="outline" size="sm">Back to requests</ButtonLink></AdminHeader>
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-4">
          <Panel title="What to do next"><div className="grid gap-4 p-5"><p><StatusText status={request.status}>{requestStatusLabels[request.status]}</StatusText></p>{request.cancel_reason && <p>Reason: {request.cancel_reason}</p>}<StatusSteps key={request.status} steps={nextRequestStatuses[request.status].map((s) => ({ value: s, ...verbs[s] }))} action={setRequestStatus.bind(null, id)} /></div></Panel>
          <Panel title="What they would like"><div className="p-5">
            <p className="max-w-[72ch] whitespace-pre-wrap break-words">{request.description}</p>
            <dl className="mt-5 border-t border-line text-[0.9375rem]">{facts.map(([k, v]) => <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-line py-2"><dt className="text-umber">{k}</dt><dd>{v}</dd></div>)}</dl>
            {(request.artwork ?? request.artwork_title) && (
              <div className="mt-5 flex items-center gap-4 rounded-xl bg-linen/70 p-3"><span className="adm-thumb size-16">{request.artworkImage && <Image src={request.artworkImage} alt="" fill sizes="64px" className="object-cover" />}</span><p><span className="block text-sm text-umber">Inspired by</span>{request.artwork ? <Link href={`/artwork/${request.artwork.slug}`} target="_blank" className="font-semibold underline underline-offset-4">{request.artwork.title}</Link> : <span className="font-semibold">{request.artwork_title}</span>}</p></div>
            )}
            {images.length > 0 && (
              <div className="mt-5"><h3 className="font-sans text-sm font-medium tracking-normal">Reference photographs</h3>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed URLs expire and must not be cached by the image optimiser */}
                <ul className="mt-2 flex flex-wrap gap-3">{images.map((i, n) => <li key={i.path}><a href={i.url} target="_blank" rel="noreferrer"><img src={i.url} alt={`Reference ${n + 1}, opens full size`} className="size-32 rounded-xl object-cover" /></a></li>)}</ul>
                <p className="mt-2 text-[0.8125rem] text-umber">Private. These links stop working after ten minutes; refresh the page for new ones.</p></div>
            )}
          </div></Panel>
          <Panel title="What you agreed"><div className="p-5">
            <ActionForm key={request.updated_at} submit="Save" action={updateRequestDetails.bind(null, id)} fields={[
              { name: "agreed_price", label: `Agreed price (${brand.currency})`, type: "number", value: request.agreed_price }, { name: "delivery_charge", label: `Delivery charge (${brand.currency})`, type: "number", value: request.delivery_charge },
              { name: "estimated_completion", label: "Ready around", type: "date", value: request.estimated_completion },
            ]} />
          </div></Panel>
          <Panel title="Cash on delivery order"><div className="p-5">
            {request.orders.length > 0 && <ul className="mb-4 grid gap-1">{request.orders.map((o) => <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="font-medium underline underline-offset-4">{o.order_number}</Link>, {orderStatusLabels[o.status].toLowerCase()}</li>)}</ul>}
            {convertible ? (
              <ActionForm submit="Create the order" goTo="/admin/orders" action={convertRequest.bind(null, id)} confirm={`The order will be for ${formatPrice(request.agreed_price!)} plus delivery.`} fields={[
                { name: "full_name", label: "Name", value: request.full_name, required: true }, { name: "phone", label: "Phone", type: "tel", value: request.phone, required: true }, { name: "email", label: "Email", type: "email", value: request.email },
                { name: "city", label: "City", value: request.customer?.city, required: true, list: rules.cities.map((c) => c.city) }, { name: "address", label: "Full address", type: "textarea", value: request.customer?.address, required: true, wide: true },
                { name: "postal_code", label: "Postal code" }, { name: "delivery_charge", label: `Delivery charge (${brand.currency})`, type: "number", value: request.delivery_charge ?? rules.default_charge, required: true }, { name: "delivery_instructions", label: "Delivery instructions", wide: true },
              ]} />
            ) : !open && <p className="text-umber">{request.status === "cancelled" ? "A cancelled request cannot become an order." : "Save the agreed price and confirm the request first. Then the order can be created here."}</p>}
          </div></Panel>
          <Notes entity="request" id={id} notes={request.notes} userId={user.id} />
        </div>
        <div className="grid gap-4">
          <Panel title="Customer"><div className="grid gap-5 p-5">
            <div><p className="text-lg font-semibold">{request.full_name}</p><p>{request.phone}</p>{request.email && <p className="break-all">{request.email}</p>}{request.customer_id && <Link href={`/admin/customers/${request.customer_id}`} className="mt-2 inline-block text-sm font-semibold text-brass hover:text-ink">Customer profile</Link>}</div>
            <div className="border-t border-line pt-5"><WhatsAppComposer key={request.updated_at} phone={request.phone} messages={templates.map((t) => ({ label: t.label, text: fillTemplate(t.body, values) }))} /></div>
          </div></Panel>
          <Panel title="History"><History items={request.history.map((h) => ({ ...h, label: requestStatusLabels[h.status], element: <StatusText status={h.status}>{requestStatusLabels[h.status]}</StatusText> }))} /></Panel>
        </div>
      </div>
    </>
  );
}
