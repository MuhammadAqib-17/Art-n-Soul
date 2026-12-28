import type { Metadata } from "next";
import Image from "next/image";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { PageHeader } from "@/components/site/page-header";
import { socialLinks } from "@/components/site/social-icons";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Cta } from "@/components/ui/cta";
import { Group, Item, Rise, Title } from "@/components/ui/motion";
import { getGalleryImages, getNewArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";
import { CustomCta } from "@/components/site/custom-cta";
import Link from "next/link";

export const metadata: Metadata = { title: "Studio gallery", description: "Brushes, palettes, work in progress and close-up details from the studio.", alternates: { canonical: "/gallery" } };

export default async function GalleryPage() {
  const [settings, result] = await Promise.all([getSiteSettings(), load(() => Promise.all([getGalleryImages(), getNewArtworks(40)]))]);
  const header = <PageHeader title="Inside *the studio*" eyebrow="Studio gallery" current="Gallery">Where the work gets made: worn brushes, open pots, and surfaces seen from a few centimetres away.</PageHeader>;
  if (!result.ok) return <>{header}<div className="shell section"><CatalogueNotice failure={result} /></div></>;
  const [photos, artworks] = result.data;
  const details = artworks.filter((a) => a.images[1]).slice(0, 8);
  const instagram = socialLinks(settings.contact).find((s) => s.label === "Instagram");
  if (!photos.length && !details.length) return <>{header}<div className="shell section"><EmptyState title="No photographs yet" text="Pictures from the studio will appear here."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState></div></>;
  return (
    <>
      {header}
      <div className="shell section">
        <div className="gap-x-3 sm:gap-x-5 [columns:2] lg:[columns:3]">
          {photos.map((photo, i) => (
            <Rise key={photo.id} delay={(i % 3) * 0.06} className="mb-3 break-inside-avoid sm:mb-5">
              <figure className="panel group overflow-hidden">
                <span className="block overflow-hidden"><Image src={photo.url} alt={photo.alt} width={photo.width} height={photo.height} preload={i < 2} sizes="(min-width: 1024px) 31vw, 46vw" className="w-full transition-transform duration-1000 ease-soft group-hover:scale-[1.05]" /></span>
                <figcaption className="px-3.5 py-3 text-sm font-semibold sm:px-5 sm:text-[0.9375rem]">{photo.caption}</figcaption>
              </figure>
            </Rise>
          ))}
        </div>
      </div>
      {details.length > 0 && (
        <section className="hm-panel">
          <div className="shell section">
            <div className="hm-head"><div><Title text="Surfaces, *up close*" /><p className="mt-2 max-w-[56ch] text-umber">Details from finished pieces. Choose one to see the whole picture.</p></div><Cta href="/shop" tone="pill">Shop all artwork</Cta></div>
            <Group className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {details.map((art) => <Item key={art.id}><Link href={`/artwork/${art.slug}`} className="hm-tile aspect-square"><Image src={art.images[1]!.url} alt={`Detail of ${art.title}`} fill sizes="(min-width: 1024px) 22vw, 46vw" className="object-cover" /><span className="hm-tile-label !text-sm">{art.title}</span></Link></Item>)}
            </Group>
          </div>
        </section>
      )}
      <CustomCta look="photo" className={details.length ? "!bg-transparent" : ""} image={photos.find((p) => p.section === "commission")} heading="Turn your ideas into art" text="Everything here began as somebody’s idea. Tell the artist yours, and add a photograph if you have one." />
      <section className="shell section flex flex-wrap items-end justify-between gap-6">
        <Title text="Something here you would like *at home?*" />
        <div className="flex flex-wrap gap-3"><ButtonLink href="/shop">Shop all artwork</ButtonLink>{instagram && <a href={instagram.href} target="_blank" rel="noreferrer" className={buttonClass("outline")}><instagram.Icon className="size-5" />Follow on Instagram</a>}</div>
      </section>
    </>
  );
}
