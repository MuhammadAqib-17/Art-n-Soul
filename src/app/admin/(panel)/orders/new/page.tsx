import type { Metadata } from "next";
import { ManualOrder } from "@/components/admin/manual-order";
import { AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { getCustomer } from "@/services/admin";
import { getDeliveryRules } from "@/services/promotions";
import { getSiteSettings } from "@/services/settings";

export const metadata: Metadata = { title: "New order" };

export default async function NewOrderPage({ searchParams }: PageProps<"/admin/orders/new">) {
  await requireStaff();
  const { customer: id } = await searchParams;
  const [rules, { delivery }, c] = await Promise.all([getDeliveryRules(), getSiteSettings(), typeof id === "string" ? getCustomer(id) : null]);
  return <><AdminHeader title="New order" text="For orders taken by phone, on WhatsApp or in person."><ButtonLink href="/admin/orders" variant="outline" size="sm">Back to orders</ButtonLink></AdminHeader><ManualOrder cities={rules.cities.map((x) => x.city)} pickup={delivery.pickup_enabled} customer={c ? { full_name: c.full_name, phone: c.phone, email: c.email ?? "", city: c.city, address: c.address } : undefined} /></>;
}
