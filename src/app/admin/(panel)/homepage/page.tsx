import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ResourceManager, type Field } from "@/components/admin/resource-manager";
import { leftOut } from "@/components/home/order";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listResource } from "@/services/admin";
import { sectionLabels, type SectionKey } from "@/services/content";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "Homepage" };
const fields: Field[] = [
  { name: "is_visible", label: "Show this section", type: "checkbox" }, { name: "position", label: "Position", type: "number", hint: "Lower numbers come first." },
  { name: "heading", label: "Heading", type: "text", max: 100, optional: true, hint: "Blank uses the built-in heading." }, { name: "body", label: "Text", type: "textarea", max: 400, optional: true, hint: "Blank uses the built-in text. Some sections have none." },
];
const elsewhere = [
  ["/admin/settings", "Heading, introduction, announcement bar, artist story, custom artwork words, contact and social links"], ["/admin/banners", "Hero and promotional banners"],
  ["/admin/artworks?show=featured", "Featured artwork: the star in the artworks list"], ["/admin/collections", "Featured collections"], ["/admin/gallery", "Photographs of the artist and the studio"],
];

export default async function HomepagePage() {
  await requireAdmin();
  const rows = (await listResource("homepage_sections")) as unknown as Tables<"homepage_sections">[];
  return (
    <>
      <AdminHeader title="Homepage" text="Choose which sections appear, their order and their words. A section with nothing to show, such as offers when there are none, hides itself." />
      <ResourceManager kind="homepage_sections" one="section" many="sections. Run supabase/seed.sql to add them" canAdd={false} canDelete={false} fields={fields} rows={rows.map((s) => ({ id: s.key, title: sectionLabels[s.key as SectionKey] ?? s.key, note: `Position ${s.position}${s.heading ? `, “${s.heading}”` : ""}`, status: leftOut.includes(s.key as SectionKey) ? { text: "Left out of the page design", tone: "off" } : s.is_visible ? { text: "Shown", tone: "on" } : { text: "Hidden", tone: "off" }, values: { ...s } }))} />
      <Panel title="Set in other places" className="mt-5"><ul className="adm-list">{elsewhere.map(([href, label]) => <li key={href}><Link href={href!} className="flex min-h-12 items-center justify-between gap-4 px-5 py-2.5 hover:text-brass">{label}<ArrowRight className="size-4 shrink-0 text-brass" aria-hidden /></Link></li>)}</ul></Panel>
    </>
  );
}
