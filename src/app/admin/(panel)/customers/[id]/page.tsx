import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Notes } from "@/components/admin/notes";
import { AdminEmpty, AdminHeader, Panel, StatusText } from "@/components/admin/ui";
import { WhatsAppComposer } from "@/components/admin/whatsapp-composer";
import { ButtonLink } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { orderStatusLabels, requestStatusLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { fillTemplate, formatDate, formatPrice } from "@/lib/format";
import { getCustomer, getTemplates } from "@/services/admin";
import { updateCustomer } from "@/services/actions/commerce";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  const user = await requireStaff();
  const { id } = await params;
  const [customer, templates] = await Promise.all([getCustomer(id), getTemplates("customer")]);
  if (!customer) notFound();
  const item = "relative flex flex-wrap items-center justify-between gap-x-5 gap-y-1 px-5 py-3";
  return (
    <>
      <AdminHeader title={customer.full_name} text={`${customer.user_id ? "Has an account" : "Guest"}, customer since ${formatDate(customer.created_at)}. ${customer.completed} delivered ${customer.completed === 1 ? "order" : "orders"} worth ${formatPrice(customer.spent)}.`}>
        <ButtonLink href={`/admin/orders/new?customer=${id}`} size="sm">New order</ButtonLink><ButtonLink href="/admin/customers" variant="outline" size="sm">Back to customers</ButtonLink>
      </AdminHeader>
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Orders"><ul className="adm-list">{customer.orders.map((o) => <li key={o.id} className={item}><Link href={`/admin/orders/${o.id}`} className="font-semibold after:absolute after:inset-0">{o.order_number}</Link><span className="text-sm text-umber">{formatDate(o.created_at)}</span><StatusText status={o.status}>{orderStatusLabels[o.status]}</StatusText><span className="tabular-nums">{formatPrice(o.total)}</span></li>)}</ul>{!customer.orders.length && <AdminEmpty>No orders.</AdminEmpty>}</Panel>
          <Panel title="Custom requests"><ul className="adm-list">{customer.requests.map((r) => <li key={r.id} className={item}><Link href={`/admin/requests/${r.id}`} className="font-semibold after:absolute after:inset-0">{r.reference}</Link><span className="text-sm text-umber">{r.artwork_type}, {formatDate(r.created_at)}</span><StatusText status={r.status}>{requestStatusLabels[r.status]}</StatusText></li>)}</ul>{!customer.requests.length && <AdminEmpty>No requests.</AdminEmpty>}</Panel>
          <Notes entity="customer" id={id} notes={customer.notes} userId={user.id} />
        </div>
        <div className="grid gap-4">
          <Panel title="Contact"><div className="p-5"><WhatsAppComposer phone={customer.phone} messages={templates.map((t) => ({ label: t.label, text: fillTemplate(t.body, { customer_name: customer.full_name, brand: brand.name }) }))} /></div></Panel>
          <Panel title="Details"><div className="p-5"><ActionForm key={customer.updated_at} submit="Save details" action={updateCustomer.bind(null, id)} fields={[{ name: "full_name", label: "Name", value: customer.full_name, required: true, wide: true }, { name: "email", label: "Email", type: "email", value: customer.email, wide: true }, { name: "city", label: "City", value: customer.city, wide: true }, { name: "address", label: "Address", type: "textarea", value: customer.address, wide: true }]} /></div></Panel>
        </div>
      </div>
    </>
  );
}
