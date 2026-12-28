import type { Metadata } from "next";
import { ResourceManager, type Field } from "@/components/admin/resource-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listResource } from "@/services/admin";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "WhatsApp messages" };
const usedFor = { order: "Orders", request: "Custom requests", customer: "Customer profiles" };
const fields: Field[] = [
  { name: "label", label: "Name", type: "text", max: 60 }, { name: "used_for", label: "Shown on", type: "select", options: Object.entries(usedFor).map(([value, label]) => ({ value, label })) },
  { name: "body", label: "Message", type: "textarea", max: 1500, hint: "Filled in for you: {customer_name} {brand} {order_number} {request_number} {artwork_name} {price} {delivery_charge} {address} {courier} {tracking_number} {tracking_link} {ready_date}" },
  { name: "key", label: "Short name", type: "text", max: 40, placeholder: "order_thanks", hint: "Lowercase letters and underscores. Must be unique." }, { name: "position", label: "Position", type: "number" },
];

export default async function TemplatesPage() {
  await requireAdmin();
  const rows = (await listResource("message_templates")) as unknown as Tables<"message_templates">[];
  return (
    <>
      <AdminHeader title="WhatsApp messages" text="Ready-made texts for the WhatsApp buttons. Nothing is sent by itself: WhatsApp opens with the text, and you press send." />
      <ResourceManager kind="message_templates" one="message" many="messages" fields={fields} rows={rows.map((t) => ({ id: t.key, title: t.label, note: `${usedFor[t.used_for]}. ${t.body}`, values: { ...t } }))} />
    </>
  );
}
