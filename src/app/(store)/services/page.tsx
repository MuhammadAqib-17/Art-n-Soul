import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Brush, Check, Gift, MessageCircle, Palette, UserRound } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { CustomCta } from "@/components/site/custom-cta";
import { Group, Item } from "@/components/ui/motion";
import { getGalleryImages } from "@/services/catalogue";
import { load } from "@/services/public-client";

export const metadata: Metadata = { title: "Services", description: "Original paintings, portraits, custom artwork, personalised gifts and help choosing a piece for your room.", alternates: { canonical: "/services" } };

const services = [
  { Icon: Brush, title: "Original paintings", text: "Finished oils, acrylics and works on paper, ready to go to a new home.", points: ["Oil, acrylic, charcoal and pencil", "Sizes for a shelf or a whole wall", "Prices shown on every piece"], href: "/shop", action: "Shop all artwork" },
  { Icon: UserRound, title: "Portraits", text: "A likeness drawn or painted from your photograph.", points: ["Single portraits, couples and families", "Pencil, charcoal, pastel or oil", "An early look before it is finished"], href: "/custom-art#request", action: "Request a portrait" },
  { Icon: Palette, title: "Custom artwork", text: "A painting made around your idea, your place or your room.", points: ["Landscapes from your own photographs", "Abstracts mixed to your colours", "Size and price agreed first"], href: "/custom-art", action: "How commissions work" },
  { Icon: Gift, title: "Personalised gifts", text: "Small originals for weddings, birthdays and new homes.", points: ["Names and dates worked in on request", "Good for smaller budgets", "Tell the artist the date early"], href: "/custom-art#request", action: "Plan a gift" },
  { Icon: MessageCircle, title: "Help choosing", text: "Not sure what suits the space? Send a photograph of the wall.", points: ["Advice on size and placement", "Extra photos or video in daylight", "No obligation to buy"], href: "/contact?subject=Help+choosing+a+piece", action: "Ask for advice" },
];

export default async function ServicesPage() {
  const photos = await load(getGalleryImages);
  const image = photos.ok ? photos.data.find((p) => p.section === "process") : undefined;
  return (
    <>
      <PageHeader title="What the studio *can do for you*" eyebrow="Services" current="Services" image={image ? { url: image.url, alt: image.alt } : null}>Buy something finished, commission something new, or ask for a second opinion on a bare wall.</PageHeader>
      <div className="shell section">
        <Group className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-6">
          {services.map(({ Icon, ...s }, i) => (
            <Item key={s.title} className={i < 3 ? "lg:col-span-2" : "lg:col-span-3"}>
              <Link href={s.href} className="panel group flex h-full flex-col p-5 transition-[translate,box-shadow,border-color] duration-500 ease-soft hover:-translate-y-1.5 hover:border-gold hover:shadow-panel sm:p-7">
                <span className="hm-coin group-hover:!bg-wall group-hover:!text-white"><Icon className="size-6" strokeWidth={1.5} aria-hidden /></span>
                <h2 className="title-md mt-4">{s.title}</h2>
                <span className="mt-1.5 block text-umber">{s.text}</span>
                <ul className="mb-5 mt-4 grid gap-2 text-[0.9375rem]">{s.points.map((p) => <li key={p} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-leaf" strokeWidth={2.4} aria-hidden />{p}</li>)}</ul>
                <span className="mt-auto inline-flex items-center gap-2 border-t border-line pt-4 font-semibold text-brass">{s.action}<ArrowRight className="size-4 transition-transform duration-500 group-hover:translate-x-1" aria-hidden /></span>
              </Link>
            </Item>
          ))}
        </Group>
      </div>
      <CustomCta look="photo" image={photos.ok ? photos.data.find((p) => p.section === "commission") : undefined} heading="Request a custom portrait" text="Send a clear photograph and say how big you imagine it. The artist replies with ideas and a price." label="Request a custom portrait" />
    </>
  );
}
