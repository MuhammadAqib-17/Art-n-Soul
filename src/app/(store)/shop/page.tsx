import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { ArtworkGrid, ArtworkGridSkeleton } from "@/components/shop/artwork-card";
import { ClearFiltersButton, ShopProvider, ShopResults, ShopSidebar, ShopToolbar } from "@/components/shop/shop-controls";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { CustomCta } from "@/components/site/custom-cta";
import { PageHeader } from "@/components/site/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { getCategories, getCollections, getCounts, listArtworks } from "@/services/catalogue";
import { getSiteSettings } from "@/services/settings";
import { load } from "@/services/public-client";
import { filtersToQuery, parseFilters } from "@/lib/shop-filters";

type Props = PageProps<"/shop">;
const grid = "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = parseFilters(await searchParams);
  const categories = await load(getCategories);
  const only = filters.category.length === 1 && categories.ok ? categories.data.find((c) => c.slug === filters.category[0]) : undefined;
  const refined = Boolean(filters.q || filters.collection.length || filters.availability.length || filters.min !== undefined || filters.max !== undefined || filters.offer || filters.category.length > 1);
  return {
    title: only ? only.name : "Shop all artwork",
    description: only ? `${only.description} Original works with prices, sizes and close-up photographs.` : "Browse original paintings, sketches and drawings by medium, price and collection. Prices in PKR.",
    alternates: { canonical: only ? `/categories/${only.slug}` : "/shop" },
    // Filter combinations are for people, not search results.
    robots: refined ? { index: false, follow: true } : undefined,
  };
}

export default async function ShopPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const { custom_cta: cta } = await getSiteSettings();
  const result = await load(() => Promise.all([listArtworks(filters), getCategories(), getCollections(), getCounts()]));
  if (!result.ok) return <><PageHeader title="All artwork" /><div className="shell section"><CatalogueNotice failure={result} /></div></>;

  const [{ items, total, page, pages }, categories, collections, counts] = result.data;
  const only = filters.category.length === 1 ? categories.find((c) => c.slug === filters.category[0]) : undefined;
  const option = (c: { id: string; slug: string; name: string }) => ({ slug: c.slug, name: c.name, count: counts[c.id] ?? 0 });

  return (
    <ShopProvider filters={filters} categories={categories.map(option)} collections={collections.map(option)}>
      <PageHeader title={only?.name ?? "All artwork"} eyebrow={filters.q ? `Results for “${filters.q}”` : "The shop"} current={only?.name ?? "Shop"} crumbs={only ? [{ href: "/shop", label: "Shop" }] : []}>
        {only?.description ?? "Choose a piece, order it in a minute, and pay in cash when it arrives."}
      </PageHeader>
      {categories.length > 0 && (
        <nav aria-label="Shop by category" className="border-b border-line bg-card/60">
          <ul className="shell no-scrollbar flex gap-2 overflow-x-auto py-3.5">
            <li><Link href="/shop" aria-current={only || filters.category.length ? undefined : "page"} className="hm-chip">All</Link></li>
            {categories.map((c) => <li key={c.id}><Link href={`/shop${filtersToQuery({ ...parseFilters({}), sort: filters.sort, category: [c.slug] })}`} aria-current={only?.id === c.id ? "page" : undefined} className="hm-chip">{c.name}</Link></li>)}
          </ul>
        </nav>
      )}
      <div className="shell flex gap-7 pb-16 pt-7 lg:pb-20 lg:pt-9 xl:gap-9">
        <ShopSidebar />
        <div className="min-w-0 flex-1">
          <ShopToolbar total={total} />
          <ShopResults skeleton={<ArtworkGridSkeleton className={grid} />}>
            {items.length ? (
              <>
                <ArtworkGrid key={filtersToQuery({ ...filters, page })} artworks={items} className={grid} priorityCount={4} />
                <Pagination page={page} pages={pages} href={(n) => `/shop${filtersToQuery({ ...filters, page: n })}`} />
              </>
            ) : (
              <EmptyState icon={SearchX} title="Nothing matches all of that" text="Try removing a filter or searching for something broader. If you have a particular picture in mind, it can also be painted for you.">
                <ClearFiltersButton /><ButtonLink href="/custom-art" variant="outline">Commission a piece</ButtonLink>
              </EmptyState>
            )}
          </ShopResults>
          <CustomCta look="line" className="mt-12" heading={cta.heading || "Did not find the one?"} text={cta.text || "Describe the painting you had in mind and have it made: your subject, your size, your colours."} label={cta.button || undefined} />
        </div>
      </div>
    </ShopProvider>
  );
}
