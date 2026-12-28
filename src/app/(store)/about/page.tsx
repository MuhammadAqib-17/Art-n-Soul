import type { Metadata } from "next";
import Image from "next/image";
import { Brush, Tag, ZoomIn } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { CustomCta } from "@/components/site/custom-cta";
import { Cta } from "@/components/ui/cta";
import { Group, Item, Rise, Title, Unveil } from "@/components/ui/motion";
import { brand } from "@/config/brand";
import { getGalleryImages } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";

export const metadata: Metadata = { title: "About the artist", description: "The artist behind the work, how she paints, and what matters to her in the studio.", alternates: { canonical: "/about" } };

const fallback = `${brand.name} is one artist working from her own studio in Pakistan. She paints in oil and acrylic, draws in pencil and charcoal, and accepts commissions alongside her own work.\n\nThe pieces here range from valleys and water to flowers and faces. What ties them together is light, and the patience to look at it for long enough.`;

const principles = [
  { Icon: Brush, title: "Made once", text: "Each piece in the shop is a single original, painted or drawn by hand." },
  { Icon: Tag, title: "Shown as it is", text: "Medium, size, price and availability are on every page. There is nothing to unlock and nobody to call for a quote." },
  { Icon: ZoomIn, title: "Seen up close", text: "Close-ups and a view to scale, so that what arrives is what you expected." },
];

export default async function AboutPage() {
  const [settings, photos] = await Promise.all([getSiteSettings(), load(getGalleryImages)]);
  const images = photos.ok ? photos.data : [];
  const portrait = images.find((i) => i.section === "artist");
  const studio = images.filter((i) => i.section === "studio");
  const story = (settings.content.about_text || fallback).split(/\n{2,}/).filter(Boolean);
  const [first, ...rest] = story;
  return (
    <>
      <PageHeader title="The artist, her brushes and a *good window*" eyebrow="About the artist" current="About">{first}</PageHeader>
      <section className="shell section grid items-center gap-x-[5vw] gap-y-8 lg:grid-cols-[1.1fr_1fr]">
        <Unveil className="hm-arch mx-auto aspect-[5/5.2] w-full max-w-lg border-[6px] border-card shadow-[0_0_0_1px_var(--color-gilt),0_30px_44px_-30px_rgb(74_48_18/0.8)]">
          <Image src={portrait?.url ?? "/home/studio.webp"} alt={portrait?.alt ?? ""} fill preload sizes="(min-width: 1024px) 45vw, 92vw" quality={85} className="object-cover object-[62%_50%]" />
        </Unveil>
        <div>
          <Title text="One pair of *hands*" />
          <Rise delay={0.1}>
            <div className="mt-4 max-w-[58ch] space-y-4 text-[1.0625rem] leading-relaxed text-umber">{(rest.length ? rest : ["Every picture in the shop is drawn, painted and packed in the same studio, by the person who answers your message."]).map((p, i) => <p key={i}>{p}</p>)}</div>
            <div className="mt-6 flex flex-wrap gap-3"><Cta href="/shop">Shop all artwork</Cta><Cta href="/contact" tone="line">Contact the artist</Cta></div>
            {portrait?.credit && <p className="mt-6 text-[0.8125rem] text-umber">The photographs on this page are demonstration images and do not show the artist.</p>}
          </Rise>
        </div>
      </section>

      <section className="hm-panel">
        <div className="shell section">
          <Title text="What matters in *this studio*" />
          <Group className="mt-6 grid gap-3 sm:gap-5 md:grid-cols-3">
            {principles.map(({ Icon, title, text }) => <Item key={title} className="hm-box p-5 sm:p-7"><span className="hm-coin"><Icon className="size-6" strokeWidth={1.5} aria-hidden /></span><h3 className="mt-4 text-xl">{title}</h3><p className="mt-1.5 text-[0.9375rem] text-umber">{text}</p></Item>)}
          </Group>
        </div>
      </section>

      {studio.length > 0 && (
        <section className="shell section">
          <div className="hm-head"><Title text="A look around *the room*" /><Cta href="/gallery" tone="pill">Visit the gallery</Cta></div>
          <Group className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {studio.slice(0, 4).map((photo) => <Item key={photo.id} as="li"><figure className="hm-tile aspect-[4/5]"><Image src={photo.url} alt={photo.alt} fill sizes="(min-width: 1024px) 22vw, 46vw" className="object-cover" /><figcaption className="hm-tile-label !text-sm">{photo.caption}</figcaption></figure></Item>)}
          </Group>
        </section>
      )}
      <div className="shell pb-14 lg:pb-20"><CustomCta look="line" heading="Commission your own artwork" text="She paints to order alongside her own work: portraits, places and pieces made for one particular wall." /></div>
    </>
  );
}
