import type { Metadata } from "next";
import { ResourceManager, type Field } from "@/components/admin/resource-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { formatPrice, scheduleStatus } from "@/lib/format";
import { getArtworkOptions, getTaxonomyOptions, listResource } from "@/services/admin";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  await requireAdmin();
  const [rows, { categories, collections }, artworks] = await Promise.all([listResource("discounts"), getTaxonomyOptions(), getArtworkOptions()]);
  const list = rows as unknown as Tables<"discounts">[];
  const option = (o: { id: string; name?: string; title?: string }) => ({ value: o.id, label: o.name ?? o.title ?? "" });
  const names = new Map([...categories, ...collections].map((x) => [x.id, x.name] as const).concat(artworks.map((a) => [a.id, a.title] as const)));
  const fields: Field[] = [
    { name: "name", label: "Name", type: "text", max: 80, hint: "Customers see this on the offers page." },
    { name: "kind", label: "Kind", type: "select", options: [{ value: "percentage", label: "Percentage off" }, { value: "amount", label: "Fixed amount off" }, { value: "free_delivery", label: "Free delivery" }] },
    { name: "value", label: "Percent off", type: "number", when: { field: "kind", is: ["percentage"] } },
    { name: "value", label: "Amount off each piece", type: "number", when: { field: "kind", is: ["amount"] } },
    { name: "scope", label: "Applies to", type: "select", options: [{ value: "store", label: "The whole store" }, { value: "category", label: "One category" }, { value: "collection", label: "One collection" }, { value: "artwork", label: "One artwork" }] },
    { name: "category_id", label: "Category", type: "select", options: categories.map(option), when: { field: "scope", is: ["category"] } },
    { name: "collection_id", label: "Collection", type: "select", options: collections.map(option), when: { field: "scope", is: ["collection"] } },
    { name: "artwork_id", label: "Artwork", type: "select", options: artworks.map(option), when: { field: "scope", is: ["artwork"] } },
    { name: "min_order", label: "Order must be at least", type: "number", when: { field: "kind", is: ["free_delivery"] }, hint: "0 means any order." },
    { name: "badge", label: "Words on the badge", type: "text", max: 24, optional: true, placeholder: "Eid offer", hint: "Blank shows the percentage." },
    { name: "starts_at", label: "Starts", type: "date", optional: true }, { name: "ends_at", label: "Ends", type: "date", optional: true, hint: "It stops by itself at this time." },
    { name: "is_active", label: "Switched on", type: "checkbox", initial: true },
  ];
  return (
    <>
      <AdminHeader title="Discounts" text="These apply by themselves. When several cover the same piece, the customer gets the single best price; discounts never add up." />
      <ResourceManager kind="discounts" one="discount" many="discounts" fields={fields} rows={list.map((d) => ({
        id: d.id, title: d.name, status: scheduleStatus(d), values: { ...d },
        note: `${d.kind === "percentage" ? `${d.value}% off` : d.kind === "amount" ? `${formatPrice(d.value)} off` : `Free delivery${d.min_order ? ` from ${formatPrice(d.min_order)}` : ""}`}, ${d.scope === "store" ? "whole store" : names.get(d.category_id ?? d.collection_id ?? d.artwork_id ?? "") ?? "deleted item"}${d.is_demo ? ", demonstration" : ""}`,
      }))} />
    </>
  );
}
