import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArtworkForm } from "@/components/admin/artwork-form";
import { AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { getAdminArtwork, getTaxonomyOptions } from "@/services/admin";

export const metadata: Metadata = { title: "Edit artwork" };

export default async function EditArtworkPage({ params }: PageProps<"/admin/artworks/[id]">) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const [artwork, options] = await Promise.all([getAdminArtwork(id), getTaxonomyOptions()]);
  if (!artwork) notFound();
  return <><AdminHeader title={artwork.title}><ButtonLink href="/admin/artworks" variant="outline" size="sm">Back to artworks</ButtonLink></AdminHeader><ArtworkForm key={artwork.updated_at} artwork={artwork} {...options} /></>;
}
