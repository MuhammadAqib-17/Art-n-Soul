import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, MessageCircle, RotateCcw, Truck } from "lucide-react";
import { ArtworkGrid } from "@/components/shop/artwork-card";
import { AvailabilityBadge } from "@/components/shop/availability";
import { GalleryViewer } from "@/components/shop/gallery-viewer";
import { RecentlyViewed } from "@/components/shop/recently-viewed";
import { ShareButton } from "@/components/shop/share-button";
import { WallPreview } from "@/components/shop/wall-preview";
import { WishlistButton } from "@/components/shop/wishlist";
import { JsonLd } from "@/components/site/json-ld";
import { CatalogueNotice } from "@/components/site/notice";
import { Breadcrumbs } from "@/components/site/page-header";
import { WhatsAppIcon } from "@/components/site/social-icons";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { CustomCta } from "@/components/site/custom-cta";
import { Price } from "@/components/shop/price";
import { Cta } from "@/components/ui/cta";
import { Rise, Title } from "@/components/ui/motion";
import { brand, logos } from "@/config/brand";
import { showMockProducts } from "@/config/data-source";
import { getArtwork, getRelatedArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { getDeliveryRules } from "@/services/promotions";
import { getSiteSettings } from "@/services/settings";
import { artworkEnquiryMessage, artworkUrl, formatMedium, formatPrice, formatSize, whatsappLink } from "@/lib/format";

type Props = PageProps<"/artwork/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await load(() => getArtwork(slug));
  if (!result.ok) return { title: "Artwork" };
  if (!result.data) return { title: "Artwork not found", robots: { index: false } };
  const art = result.data;
  const description = `${art.title}: ${formatMedium(art.medium, art.surface)}, ${formatSize(art.widthCm, art.heightCm)}, ${formatPrice(art.finalPrice)}. ${art.shortDescription || art.description.split("\n")[0]}`.slice(0, 200);
  const image = art.images[0];
  return {
    title: art.seoTitle || art.title, description: art.seoDescription || description, alternates: { canonical: `/artwork/${art.slug}` },
    openGraph: { type: "website", siteName: brand.name, title: art.title, description, url: `/artwork/${art.slug}`, images: image ? [{ url: image.url, width: image.width, height: image.height, alt: image.alt }] : [logos.share.src] },
  };
}

const schemaAvailability = { available: "InStock", reserved: "LimitedAvailability", sold: "SoldOut" } as const;

export default async function ArtworkPage({ params }: Props) {
  const { slug } = await params;
  const [result, { contact, delivery }, rules] = await Promise.all([
    load(async () => { const artwork = await getArtwork(slug); return artwork && { artwork, related: await getRelatedArtworks(artwork) }; }),
    getSiteSettings(), load(getDeliveryRules),
  ]);
  if (!result.ok) return <div className="shell py-20"><CatalogueNotice failure={result} /></div>;
  if (!result.data) notFound();
  const { artwork, related } = result.data;
  const charges = rules.ok ? [rules.data.default_charge, ...rules.data.zones.map((z) => z.charge), ...rules.data.cities.flatMap((c) => c.charge ?? [])] : [];
  const lowest = Math.min(...charges), highest = Math.max(...charges);
  const contactHref = `/contact?artwork=${artwork.slug}`;
  const credit = artwork.images[0];

  const facts: [string, React.ReactNode][] = [
    ["Size", `${formatSize(artwork.widthCm, artwork.heightCm)} (width × height)`],
    ["Medium", formatMedium(artwork.medium, artwork.surface)],
    ["Type", artwork.kind === "original" ? "Original, made by hand" : "Reproduction"],
    ["Frame", artwork.isFramed ? artwork.frameDetails || "Included" : "Not included"],
    ...(artwork.sku ? [["Reference", artwork.sku] as [string, React.ReactNode]] : []),
    ...(artwork.category ? [["Category", <Link key="c" href={`/categories/${artwork.category.slug}`} className="underline underline-offset-4 hover:text-brass">{artwork.category.name}</Link>] as [string, React.ReactNode]] : []),
    ...(artwork.collections.length ? [["Collections", artwork.collections.map((c, i) => <span key={c.slug}>{i > 0 && ", "}<Link href={`/collections/${c.slug}`} className="underline underline-offset-4 hover:text-brass">{c.name}</Link></span>)] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <div className="shell pt-3"><Breadcrumbs items={[{ href: "/shop", label: "Shop" }, ...(artwork.category ? [{ href: `/categories/${artwork.category.slug}`, label: artwork.category.name }] : [])]} current={artwork.title} /></div>
      <div className="shell grid gap-x-[3.5vw] gap-y-7 pb-12 pt-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(21rem,1fr)] lg:pb-16">
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start"><GalleryViewer key={artwork.id} images={artwork.images} title={artwork.title} /></div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {artwork.category && <Link href={`/categories/${artwork.category.slug}`} className="hm-chip !min-h-8 !text-[0.8125rem]">{artwork.category.name}</Link>}
            <AvailabilityBadge value={artwork.availability} className="rounded-full bg-sage/70 px-3 py-2" />
            {artwork.isNew && artwork.canBuy && <span className="rounded-full bg-wall px-3 py-2 text-[0.8125rem] font-semibold leading-none text-white">New</span>}
          </div>
          <h1 className="title-lg mt-3">{artwork.title}</h1>
          <p className="mt-1.5 text-umber">{formatMedium(artwork.medium, artwork.surface)}, {formatSize(artwork.widthCm, artwork.heightCm)}</p>
          {artwork.shortDescription && !artwork.description.startsWith(artwork.shortDescription) && <p className="mt-3 max-w-[52ch]">{artwork.shortDescription}</p>}

          <div className="panel mt-5 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Price artwork={artwork} className="font-display text-[1.75rem] !font-semibold leading-none" />
              {artwork.offerLabel && artwork.canBuy && <p className="rounded-full bg-madder px-3 py-1.5 text-[0.8125rem] font-semibold leading-none text-white">{artwork.offerLabel}</p>}
            </div>
            <div className="mt-5 grid gap-2.5">
              {artwork.canBuy ? (
                <>
                  <ButtonLink href={`/checkout?artwork=${artwork.slug}`} prefetch={false} className="!min-h-13 !text-base">Buy now</ButtonLink>
                  <p className="mb-1 flex items-center justify-center gap-2 text-center text-[0.8125rem] text-umber"><Banknote className="size-4 text-brass" strokeWidth={1.6} aria-hidden />{artwork.isDemo && showMockProducts ? "Sample piece. The order form opens, but it cannot be sent." : "Cash on delivery. No account needed."}</p>
                </>
              ) : (
                <CustomCta look="note" slug={artwork.slug} heading="Want a similar artwork?" className="mb-1" label="Request something similar"
                  text={artwork.availability === "sold" ? "This one has gone to a new home. The artist can paint another in the same spirit, in your size and colours." : "This one is reserved for somebody else. The artist can paint another in the same spirit, in your size and colours."} />
              )}
              {contact.whatsapp ? <a href={whatsappLink(contact.whatsapp, artworkEnquiryMessage(artwork))} target="_blank" rel="noreferrer" className={buttonClass("outline")}><WhatsAppIcon className="size-5" />Ask on WhatsApp</a>
                : <ButtonLink href={contactHref} variant="outline"><MessageCircle className="size-4.5" strokeWidth={1.7} aria-hidden />Ask about this piece</ButtonLink>}
              <div className="grid grid-cols-2 gap-2.5"><WishlistButton id={artwork.id} title={artwork.title} variant="full" /><ShareButton title={artwork.title} url={artworkUrl(artwork.slug)} /></div>
            </div>
            {rules.ok && (
              <ul className="mt-5 grid gap-3 border-t border-line pt-4 text-[0.9375rem]">
                <li className="flex gap-3"><Truck className="mt-0.5 size-5 shrink-0 text-brass" strokeWidth={1.5} aria-hidden /><span><span className="font-semibold">Delivery </span><span className="text-umber">{lowest === highest ? formatPrice(lowest) : `${formatPrice(lowest)} to ${formatPrice(highest)}, depending on your city`}{delivery.free_from !== null && `, free from ${formatPrice(delivery.free_from)}`}. {delivery.estimate && `Usually ${delivery.estimate}. `}{delivery.pickup_enabled && "You can also collect it from the studio."}</span> <Link href="/shipping" className="hm-link whitespace-nowrap text-sm">How delivery works</Link></span></li>
                <li className="flex gap-3"><RotateCcw className="mt-0.5 size-5 shrink-0 text-brass" strokeWidth={1.5} aria-hidden /><span><span className="font-semibold">Returns </span><Link href="/returns" className="hm-link text-sm">Read how they work</Link></span></li>
              </ul>
            )}
          </div>

          <section className="mt-7"><h2 className="title-md">About this piece</h2><div className="mt-2.5 space-y-3 text-umber">{artwork.description.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="max-w-[62ch]">{p}</p>)}</div></section>
          <section className="mt-7">
            <h2 className="title-md">Details</h2>
            <dl className="mt-3 overflow-hidden rounded-2xl border border-line text-[0.9375rem]">
              {facts.map(([term, value]) => <div key={term} className="grid grid-cols-[6.5rem_1fr] gap-4 px-4 py-2.5 odd:bg-card even:bg-linen/45"><dt className="text-umber">{term}</dt><dd className="font-medium">{value}</dd></div>)}
            </dl>
          </section>
          {artwork.canBuy && <CustomCta look="note" slug={artwork.slug} heading="Want something made just for you?" text="Ask for a painting like this one, in your own size, colours or subject. You agree the price before work begins." className="mt-6" />}
          {artwork.isDemo && (
            <p className="mt-5 rounded-xl bg-linen px-4 py-3 text-[0.8125rem] leading-relaxed text-umber">
              <strong className="font-semibold text-ink">Demonstration listing.</strong> The title, price and description are examples.
              {credit?.credit && <> Image: {credit.sourceUrl ? <a href={credit.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{credit.credit}</a> : credit.credit}, CC0.</>}
            </p>
          )}
        </div>
      </div>

      <section className="hm-panel">
        <div className="shell section grid items-center gap-x-[5vw] gap-y-7 lg:grid-cols-[1fr_1.7fr]">
          <div><Title text="How big is it, *really?*" /><Rise delay={0.1}><p className="mt-3 max-w-[42ch] text-umber">Photographs make every painting look the same size. Here it is at true scale over a piece of furniture. For your own wall, cut a sheet of newspaper to {formatSize(artwork.widthCm, artwork.heightCm)} and tape it up for a day.</p></Rise></div>
          <Rise delay={0.1}><WallPreview artwork={artwork} /></Rise>
        </div>
      </section>

      {related.length > 0 && (
        <section className="shell section">
          <div className="hm-head"><h2 className="title-lg">You may also like</h2><Cta href={artwork.category ? `/categories/${artwork.category.slug}` : "/shop"} tone="pill">See more like this</Cta></div>
          <ArtworkGrid artworks={related} className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4" />
        </section>
      )}
      <RecentlyViewed key={artwork.slug} slug={artwork.slug} />

      <JsonLd data={{
        "@context": "https://schema.org", "@type": ["Product", "VisualArtwork"], name: artwork.title, description: artwork.description, url: artworkUrl(artwork.slug), sku: artwork.sku || artwork.slug,
        image: artwork.images.map((i) => i.url), artMedium: artwork.medium, artworkSurface: artwork.surface || undefined, category: artwork.category?.name,
        width: { "@type": "QuantitativeValue", value: artwork.widthCm, unitCode: "CMT" }, height: { "@type": "QuantitativeValue", value: artwork.heightCm, unitCode: "CMT" },
        offers: { "@type": "Offer", price: artwork.finalPrice, priceCurrency: brand.currency, availability: `https://schema.org/${schemaAvailability[artwork.availability]}`, url: artworkUrl(artwork.slug) },
      }} />
    </>
  );
}
