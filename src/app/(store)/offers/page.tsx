import type { Metadata } from "next";
import { Tag } from "lucide-react";
import { ArtworkGrid } from "@/components/shop/artwork-card";
import { PromoBanner } from "@/components/site/banner";
import { CustomCta } from "@/components/site/custom-cta";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { PageHeader } from "@/components/site/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { listArtworks } from "@/services/catalogue";
import { getBanners, getDiscounts } from "@/services/promotions";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";
import { formatDate, formatPrice } from "@/lib/format";
import { parseFilters } from "@/lib/shop-filters";

export const metadata: Metadata = { title: "Offers and discounts", description: "Paintings and drawings at a reduced price, and current delivery offers.", alternates: { canonical: "/offers" } };

export default async function OffersPage({ searchParams }: PageProps<"/offers">) {
  const { page } = parseFilters(await searchParams);
  const [{ delivery }, result] = await Promise.all([getSiteSettings(), load(() => Promise.all([listArtworks({ ...parseFilters({}), offer: true, page }), getDiscounts(), getBanners()]))]);
  const header = <PageHeader title="Offers and *discounts*" eyebrow="Lower prices for now" current="Offers">Pieces that cost less for a while. The price you see already has the best offer taken off.</PageHeader>;
  if (!result.ok) return <>{header}<div className="shell section"><CatalogueNotice failure={result} /></div></>;
  const [list, discounts, banners] = result.data;
  const now = new Date();
  const running = discounts.filter((d) => (!d.starts_at || new Date(d.starts_at) <= now) && (!d.ends_at || new Date(d.ends_at) > now));
  const lines = running.map((d) => ({ id: d.id, name: d.name, text: [d.kind === "percentage" ? `${d.value}% off` : d.kind === "amount" ? `${formatPrice(d.value)} off` : d.min_order ? `Free delivery from ${formatPrice(d.min_order)}` : "Free delivery", d.ends_at && `until ${formatDate(d.ends_at)}`].filter(Boolean).join(", ") }));
  if (delivery.free_from !== null) lines.push({ id: "free", name: "Free delivery", text: `On orders from ${formatPrice(delivery.free_from)}` });
  const banner = banners.find((b) => b.placement === "offers");
  return (
    <>
      {header}
      {banner && <PromoBanner banner={banner} />}
      <div className="shell section">
        {lines.length > 0 && <ul aria-label="Running offers" className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{lines.map((l) => <li key={l.id} className="flex items-center gap-4 rounded-2xl border border-dashed border-gold/70 bg-card p-4 sm:p-5"><span className="hm-coin"><Tag className="size-5.5" strokeWidth={1.5} aria-hidden /></span><span><span className="block font-semibold leading-tight">{l.name}</span><span className="mt-0.5 block text-[0.9375rem] text-umber">{l.text}</span></span></li>)}</ul>}
        {list.items.length ? <><ArtworkGrid artworks={list.items} priorityCount={4} /><Pagination page={list.page} pages={list.pages} href={(n) => `/offers${n > 1 ? `?page=${n}` : ""}`} /></> : (
          <EmptyState icon={Tag} title="No reduced prices today" text="Works on paper and smaller canvases are usually the gentlest on a budget."><ButtonLink href="/shop?sort=price-asc">See the lowest prices first</ButtonLink></EmptyState>
        )}
        <CustomCta look="line" className="mt-12" heading="Working with a set budget?" text="Say what you would like to spend, and the artist will suggest a size and medium that fit it." />
      </div>
    </>
  );
}
