import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkGrid } from "@/components/shop/artwork-card";
import { CustomCta } from "@/components/site/custom-cta";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { PageHeader } from "@/components/site/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { getCategories, listArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { brand, logos } from "@/config/brand";
import { filtersToQuery, parseFilters, sortOptions } from "@/lib/shop-filters";

type Props = PageProps<"/categories/[slug]">;
const find = async (slug: string) => (await getCategories()).find((c) => c.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await load(() => find(slug));
  const c = result.ok ? result.data : undefined;
  if (!c) return { title: "Category" };
  const description = `${c.description} Prices, sizes and close-up photographs on every piece.`.trim();
  return { title: c.name, description, alternates: { canonical: `/categories/${slug}` }, openGraph: { type: "website", siteName: brand.name, title: c.name, description, url: `/categories/${slug}`, images: [c.imageUrl || logos.share.src] } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { page, sort } = parseFilters(await searchParams);
  const result = await load(async () => {
    const all = await getCategories();
    const category = all.find((c) => c.slug === slug);
    return category && { category, others: all.filter((c) => c.slug !== slug), list: await listArtworks({ ...parseFilters({}), category: [slug], page, sort }) };
  });
  if (!result.ok) return <div className="shell py-20"><CatalogueNotice failure={result} /></div>;
  if (!result.data) notFound();
  const { category, others, list } = result.data;
  const url = (n: number, by = sort) => `/categories/${slug}${filtersToQuery({ ...parseFilters({}), page: n, sort: by })}`;
  return (
    <>
      <PageHeader title={category.name} crumbs={[{ href: "/categories", label: "Categories" }]} image={category.imageUrl ? { url: category.imageUrl } : null}>{category.description}</PageHeader>
      <div className="shell pb-14 pt-7 lg:pb-20">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <p className="font-semibold">{list.total} {list.total === 1 ? "work" : "works"}</p>
          <nav aria-label="Sort" className="no-scrollbar -mx-[var(--gutter)] flex gap-2 overflow-x-auto px-[var(--gutter)] sm:mx-0 sm:px-0">{sortOptions.map((o) => <Link key={o.value} href={url(1, o.value)} scroll={false} aria-current={o.value === sort ? "true" : undefined} className="hm-chip">{o.label}</Link>)}</nav>
        </div>
        {list.items.length ? <><ArtworkGrid key={url(list.page)} artworks={list.items} priorityCount={4} /><Pagination page={list.page} pages={list.pages} href={url} /></> : (
          <EmptyState title="Nothing hanging here yet" text="New pieces will be added to this category. In the meantime, everything else is in the shop."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>
        )}
      </div>
      <CustomCta look="picture" image={list.items[1]?.images[0] ?? list.items[0]?.images[0]} heading="Commission your own artwork" text={`The artist takes requests in this style too. Tell her the subject and the size, and she will suggest how to make it work.`} />
      {others.length > 0 && (
        <nav aria-label="Other categories" className="shell section"><h2 className="title-md">Keep looking</h2><ul className="mt-4 flex flex-wrap gap-2.5">{others.map((c) => <li key={c.id}><Link href={`/categories/${c.slug}`} className="hm-chip">{c.name}</Link></li>)}</ul></nav>
      )}
    </>
  );
}
