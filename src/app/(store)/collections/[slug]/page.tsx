import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkGrid } from "@/components/shop/artwork-card";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { CustomCta } from "@/components/site/custom-cta";
import { Breadcrumbs } from "@/components/site/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { getCollections, listArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { brand, logos } from "@/config/brand";
import { parseFilters } from "@/lib/shop-filters";

type Props = PageProps<"/collections/[slug]">;
const find = async (slug: string) => (await getCollections()).find((c) => c.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await load(() => find(slug));
  const c = result.ok ? result.data : undefined;
  if (!c) return { title: "Collection" };
  return { title: c.name, description: c.description || c.subtitle, alternates: { canonical: `/collections/${slug}` }, openGraph: { type: "website", siteName: brand.name, title: c.name, description: c.subtitle, url: `/collections/${slug}`, images: [c.imageUrl || logos.share.src] } };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { page } = parseFilters(await searchParams);
  const result = await load(async () => {
    const all = await getCollections(), collection = all.find((c) => c.slug === slug);
    return collection && { collection, others: all.filter((c) => c.slug !== slug), list: await listArtworks({ ...parseFilters({}), collection: [slug], page }) };
  });
  if (!result.ok) return <div className="shell py-20"><CatalogueNotice failure={result} /></div>;
  if (!result.data) notFound();
  const { collection, others, list } = result.data;
  return (
    <>
      <header className="on-wall relative overflow-hidden bg-wall-deep text-white">
        {collection.imageUrl && <Image src={collection.imageUrl} alt="" fill sizes="100vw" preload quality={85} className="object-cover object-[50%_35%]" />}
        <span aria-hidden className="absolute inset-0 bg-linear-to-r from-wall-deep/95 via-wall-deep/75 to-wall-deep/25 max-md:bg-linear-to-t" />
        <div className="shell relative flex min-h-[19rem] flex-col pb-9 pt-3 sm:min-h-[24rem] lg:pb-12">
          <div className="[&_*]:!text-white/90 [&_a:hover]:!text-glow"><Breadcrumbs items={[{ href: "/collections", label: "Collections" }]} current={collection.name} /></div>
          <div className="mt-auto pt-14">
            <p className="hm-eyebrow hm-in !text-[#ecc987]">Collection, {list.total} {list.total === 1 ? "work" : "works"}</p>
            <h1 className="title-xl hm-in mt-1.5">{collection.name}</h1>
            <p className="hm-in mt-3 max-w-[54ch] text-white/90">{collection.description || collection.subtitle}</p>
          </div>
        </div>
      </header>
      <div className="shell section">
        {list.items.length ? <><ArtworkGrid artworks={list.items} /><Pagination page={list.page} pages={list.pages} href={(n) => `/collections/${slug}${n > 1 ? `?page=${n}` : ""}`} /></> : (
          <EmptyState title="Nothing hanging here yet" text="New pieces will be added to this collection. In the meantime, everything else is in the shop."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>
        )}
      </div>
      {others.length > 0 && (
        <nav aria-label="Other collections" className="shell pb-14"><h2 className="title-md">More collections</h2><ul className="mt-4 flex flex-wrap gap-2.5">{others.map((c) => <li key={c.id}><Link href={`/collections/${c.slug}`} className="hm-chip">{c.name}</Link></li>)}</ul></nav>
      )}
      <CustomCta look="picture" image={list.items[0]?.images[0]} slug={list.items[0]?.slug} heading="Create something unique" text={`Like the feeling of ${collection.name}? Ask for a new piece in the same spirit, made to your size and colours.`} />
    </>
  );
}
