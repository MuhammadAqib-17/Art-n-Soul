import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { getCategories, getCollections, getSitemapEntries } from "@/services/catalogue";
import { load } from "@/services/public-client";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/categories", "/collections", "/offers", "/about", "/custom-art", "/gallery", "/services", "/contact", "/track", "/faq", "/shipping", "/returns", "/privacy", "/terms"];
  const result = await load(() => Promise.all([getSitemapEntries(), getCollections(), getCategories()]));
  const [artworks, collections, categories] = result.ok ? result.data : [[], [], []];
  return [
    ...pages.map((path) => ({ url: brand.siteUrl + path })),
    ...categories.map((c) => ({ url: `${brand.siteUrl}/categories/${c.slug}` })),
    ...collections.map((c) => ({ url: `${brand.siteUrl}/collections/${c.slug}` })),
    ...artworks.map((a) => ({ url: `${brand.siteUrl}/artwork/${a.slug}`, lastModified: a.updated_at })),
  ];
}
