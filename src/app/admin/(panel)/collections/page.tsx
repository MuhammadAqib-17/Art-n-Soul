import type { Metadata } from "next";
import { TaxonomyManager } from "@/components/admin/taxonomy-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listTaxonomy } from "@/services/admin";

export const metadata: Metadata = { title: "Collections" };

export default async function CollectionsPage() {
  await requireAdmin();
  return <><AdminHeader title="Collections" text="Group pieces by mood, season or subject. An artwork can be in several collections." /><TaxonomyManager kind="collection" items={await listTaxonomy("collections")} /></>;
}
