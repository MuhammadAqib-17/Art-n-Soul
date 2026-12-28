import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AvailabilityBadge } from "@/components/shop/availability";
import { FeaturedCell, PriceCell, PublishedCell, StockCell } from "@/components/admin/artwork-row";
import { DeleteButton, TableFilters, TableWrap } from "@/components/admin/controls";
import { AdminEmpty, AdminError, AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { brand } from "@/config/brand";
import { deleteArtwork } from "@/services/actions/admin";
import { requireStaff } from "@/lib/auth";
import { getTaxonomyOptions, listAdminArtworks, listParams, pageHref } from "@/services/admin";
import { formatMedium } from "@/lib/format";

export const metadata: Metadata = { title: "Artworks" };

export default async function ArtworksPage({ searchParams }: PageProps<"/admin/artworks">) {
  await requireStaff();
  const raw = await searchParams;
  const params = listParams(raw);
  const [list, options] = await Promise.all([listAdminArtworks(params), getTaxonomyOptions()]);
  return (
    <>
      <AdminHeader title="Artworks" text="Change price, stock and visibility right in the list. Open a piece to edit everything else."><ButtonLink href="/admin/artworks/new" size="sm"><Plus className="size-4" aria-hidden />Add artwork</ButtonLink></AdminHeader>
      <TableFilters placeholder="Search artworks" filters={[
        { name: "category", label: "Category", options: options.categories.map((c) => ({ value: c.id, label: c.name })) },
        { name: "availability", label: "Availability", options: [{ value: "available", label: "Available" }, { value: "reserved", label: "Reserved" }, { value: "sold", label: "Sold out" }] },
        { name: "show", label: "Show", options: [{ value: "live", label: "Live" }, { value: "draft", label: "Drafts" }, { value: "featured", label: "Featured" }, { value: "new", label: "New arrivals" }, { value: "offer", label: "With a discounted price" }, { value: "demo", label: "Demonstration" }] },
      ]} />
      {!list.ok ? <AdminError detail={list.detail} /> : (
        <>
          <p className="mb-2.5 text-sm font-medium text-umber">{list.total} {list.total === 1 ? "artwork" : "artworks"}</p>
          <TableWrap label="Artworks">
            <table className="adm-table adm-stack md:min-w-[58rem]">
              <thead><tr><th>Artwork</th><th>Category</th><th className="!text-right">Price ({brand.currency})</th><th className="!text-right">Stock</th><th>Availability</th><th>Featured</th><th>In the shop</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {list.rows.map((row) => (
                  <tr key={row.id}>
                    <td data-main><Link href={`/admin/artworks/${row.id}`} className="group flex items-center gap-3.5"><span className="adm-thumb size-14">{row.imageUrl && <Image src={row.imageUrl} alt="" fill sizes="56px" className="object-cover" />}</span><span><span className="block font-semibold leading-snug group-hover:text-brass">{row.title}</span><span className="block text-[0.8125rem] text-umber">{formatMedium(row.medium, row.surface)}{row.sku && `, ${row.sku}`}{row.is_demo && ", demonstration"}</span></span></Link></td>
                    <td data-label="Category" className="text-sm">{row.category?.name}</td>
                    <td data-label="Price" className="text-right"><PriceCell key={row.price} row={row} /></td>
                    <td data-label="Stock" className="text-right"><StockCell key={row.stock_quantity} row={row} /></td><td data-label="Availability"><AvailabilityBadge value={row.availability} /></td><td data-label="Featured"><FeaturedCell row={row} /></td><td data-label="In the shop"><PublishedCell row={row} /></td>
                    <td data-corner className="text-right"><DeleteButton compact name={row.title} description="The artwork and its photographs will be removed for good. To hide it instead, untick “In the shop”." action={deleteArtwork.bind(null, row.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.rows.length && <AdminEmpty>{params.q || params.category || params.availability || params.show ? "No artworks match. Try clearing a filter." : "No artworks yet. Add the first one."}</AdminEmpty>}
          </TableWrap>
          <Pagination page={params.page} pages={list.pages} href={(n) => pageHref("/admin/artworks", raw, n)} />
        </>
      )}
    </>
  );
}
