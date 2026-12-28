import type { Metadata } from "next";
import { ResourceManager, type Field } from "@/components/admin/resource-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { scheduleStatus } from "@/lib/format";
import { mediaUrl } from "@/lib/supabase/env";
import { listResource } from "@/services/admin";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "Banners" };
const places = { hero: "Top of the homepage", promo: "Homepage promotion", offers: "Offers page" };
const fields: Field[] = [
  { name: "placement", label: "Where it appears", type: "select", options: Object.entries(places).map(([value, label]) => ({ value, label })), hint: "At the top of the homepage, the first running banner replaces the gallery wall if it has an image. The offers page also shows only the first." },
  { name: "heading", label: "Heading", type: "text", max: 80 }, { name: "body", label: "Text", type: "textarea", max: 240, optional: true },
  { name: "cta_label", label: "Button", type: "text", max: 40, optional: true, placeholder: "See the offers" }, { name: "cta_href", label: "Button leads to", type: "text", optional: true, placeholder: "/offers" },
  { name: "image_path", label: "Image", type: "image", hint: "Wide. About 2000 by 1000 pixels." }, { name: "mobile_image_path", label: "Image for phones", type: "image", hint: "Tall. About 900 by 1200 pixels. Without one, phones show the wide image." },
  { name: "alt", label: "Image description", type: "text", max: 300, optional: true, hint: "For people who cannot see it. Leave blank if the image is only decoration." },
  { name: "position", label: "Position", type: "number", hint: "Lower numbers come first." }, { name: "starts_at", label: "Starts", type: "date", optional: true }, { name: "ends_at", label: "Ends", type: "date", optional: true }, { name: "is_active", label: "Switched on", type: "checkbox", initial: true },
];

export default async function BannersPage() {
  await requireAdmin();
  const rows = (await listResource("banners")) as unknown as Tables<"banners">[];
  const url = (path: string | null) => (path ? mediaUrl(path) : null);
  return (
    <>
      <AdminHeader title="Banners" text="Pictures with a message, for the homepage and the offers page. They can start and stop by themselves." />
      <ResourceManager kind="banners" one="banner" many="banners" fields={fields} rows={rows.map((b) => ({ id: b.id, title: b.heading, note: `${places[b.placement]}${b.is_demo ? ", demonstration" : ""}`, status: scheduleStatus(b), imageUrl: url(b.image_path ?? b.mobile_image_path), imageUrls: { image_path: url(b.image_path), mobile_image_path: url(b.mobile_image_path) }, values: { ...b } }))} />
    </>
  );
}
