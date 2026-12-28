import type { Metadata } from "next";
import { GalleryManager } from "@/components/admin/gallery-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listAdminGallery } from "@/services/admin";

export const metadata: Metadata = { title: "Studio photos" };

export default async function GalleryAdminPage() {
  await requireAdmin();
  return <><AdminHeader title="Studio photos" text="Photographs of the studio, the artist and work in progress. They appear on the homepage and the About, Services, Custom Art and Studio Gallery pages." /><GalleryManager items={await listAdminGallery()} /></>;
}
