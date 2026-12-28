import type { Metadata } from "next";
import { TaxonomyManager } from "@/components/admin/taxonomy-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listTaxonomy } from "@/services/admin";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdmin();
  return <><AdminHeader title="Categories" text="Every artwork belongs to one category. They appear in the shop menu, the filters and the footer." /><TaxonomyManager kind="category" items={await listTaxonomy("categories")} /></>;
}
