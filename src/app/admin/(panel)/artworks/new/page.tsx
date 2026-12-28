import type { Metadata } from "next";
import { ArtworkForm } from "@/components/admin/artwork-form";
import { AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { getTaxonomyOptions } from "@/services/admin";

export const metadata: Metadata = { title: "Add artwork" };

export default async function NewArtworkPage() {
  await requireStaff();
  const options = await getTaxonomyOptions();
  return <><AdminHeader title="Add artwork"><ButtonLink href="/admin/artworks" variant="outline" size="sm">Back to artworks</ButtonLink></AdminHeader><ArtworkForm {...options} /></>;
}
