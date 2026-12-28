import type { Metadata } from "next";
import { ResourceManager, type Field } from "@/components/admin/resource-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { formatPrice, scheduleStatus } from "@/lib/format";
import { getCouponUse, listResource } from "@/services/admin";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "Coupons" };
const fields: Field[] = [
  { name: "code", label: "Code", type: "text", max: 24, placeholder: "WELCOME10", hint: "Letters, numbers and hyphens. Capitals do not matter." },
  { name: "description", label: "Note to yourself", type: "text", max: 160, optional: true },
  { name: "kind", label: "Kind", type: "select", options: [{ value: "percentage", label: "Percentage off" }, { value: "amount", label: "Fixed amount off" }, { value: "free_delivery", label: "Free delivery" }] },
  { name: "value", label: "Percent off", type: "number", when: { field: "kind", is: ["percentage"] } }, { name: "value", label: "Amount off the order", type: "number", when: { field: "kind", is: ["amount"] } },
  { name: "max_discount", label: "Never more than", type: "number", optional: true, when: { field: "kind", is: ["percentage"] } },
  { name: "min_order", label: "Order must be at least", type: "number", hint: "0 means any order." },
  { name: "usage_limit", label: "Total uses", type: "number", optional: true, hint: "Blank means no limit." }, { name: "per_customer_limit", label: "Uses for each customer", type: "number", optional: true, hint: "Counted by phone number." },
  { name: "combines", label: "Can be used on pieces already on offer", type: "checkbox", initial: true },
  { name: "starts_at", label: "Starts", type: "date", optional: true }, { name: "ends_at", label: "Ends", type: "date", optional: true }, { name: "is_active", label: "Switched on", type: "checkbox", initial: true },
];

export default async function CouponsPage() {
  await requireAdmin();
  const [rows, uses] = await Promise.all([listResource("coupons"), getCouponUse()]);
  return (
    <>
      <AdminHeader title="Coupons" text="Customers type these at checkout, one per order. A coupon comes off after any discount on the piece itself." />
      <ResourceManager kind="coupons" one="coupon" many="coupons" fields={fields} deleteNote="To keep the record of past use, switch it off instead." rows={(rows as unknown as Tables<"coupons">[]).map((c) => ({
        id: c.id, title: c.code, status: scheduleStatus(c), values: { ...c },
        note: [c.kind === "percentage" ? `${c.value}% off` : c.kind === "amount" ? `${formatPrice(c.value)} off` : "Free delivery", c.min_order > 0 && `from ${formatPrice(c.min_order)}`, `used ${uses[c.id] ?? 0}${c.usage_limit ? ` of ${c.usage_limit}` : ""} times`, c.description, c.is_demo && "demonstration"].filter(Boolean).join(", "),
      }))} />
    </>
  );
}
