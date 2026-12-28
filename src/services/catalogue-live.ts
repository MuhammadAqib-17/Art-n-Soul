import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { artworkImageUrl } from "@/lib/supabase/env";
import type { ArtworkKind, Availability, GallerySection, Tables } from "@/types/database";
import { publicClient } from "./public-client";
import { bestOffer, type Discount } from "./pricing";
import { getDiscounts } from "./promotions";
import { PAGE_SIZE, type ShopFilters } from "@/lib/shop-filters";

export const CATALOGUE_TAG = "catalogue";
const cached = { tags: [CATALOGUE_TAG], revalidate: 60 };

export type ArtImage = { url: string; alt: string; width: number; height: number; credit: string | null; sourceUrl: string | null };
export type ArtworkCard = {
  id: string; slug: string; title: string; price: number; availability: Availability;
  /** What the customer pays now. Equal to price unless an offer is running. */
  finalPrice: number; offerLabel: string | null; canBuy: boolean; maxQuantity: number; isNew: boolean; kind: ArtworkKind; sku: string; shortDescription: string;
  medium: string; surface: string; widthCm: number; heightCm: number; isDemo: boolean;
  category: { slug: string; name: string } | null;
  images: ArtImage[];
};
export type ArtworkDetail = ArtworkCard & { description: string; isFramed: boolean; frameDetails: string; seoTitle: string; seoDescription: string; categoryId: string; collections: { slug: string; name: string }[] };
export type CollectionSummary = Pick<Tables<"collections">, "id" | "slug" | "name" | "subtitle" | "description" | "is_featured"> & { imageUrl: string | null };
export type CategorySummary = Pick<Tables<"categories">, "id" | "slug" | "name" | "description"> & { imageUrl: string | null };
export type GalleryImage = ArtImage & { id: string; section: GallerySection; caption: string };

const CARD = `id, slug, title, price, availability, medium, surface, width_cm, height_cm, is_demo,
  sale_price, stock_quantity, reserved_quantity, on_hold, is_new_arrival, kind, sku, short_description, category_id,
  category:categories(slug, name),
  images:artwork_images(storage_path, alt, width, height, position, credit, source_url),
  links:artwork_collections(collection_id)` as const;
const CARD_IN_COLLECTION = `${CARD}, member:artwork_collections!inner(collection_id)` as const;

type RawImage = Pick<Tables<"artwork_images">, "storage_path" | "alt" | "width" | "height" | "position" | "credit" | "source_url">;
type RawCard = Pick<Tables<"artworks">, "id" | "slug" | "title" | "price" | "availability" | "medium" | "surface" | "width_cm" | "height_cm" | "is_demo" | "sale_price" | "stock_quantity" | "reserved_quantity" | "on_hold" | "is_new_arrival" | "kind" | "sku" | "short_description" | "category_id"> & {
  category: { slug: string; name: string } | null;
  images: RawImage[];
  links: { collection_id: string }[];
};

const toImage = (image: Omit<RawImage, "position">): ArtImage => ({
  url: artworkImageUrl(image.storage_path), alt: image.alt, width: image.width, height: image.height,
  credit: image.credit, sourceUrl: image.source_url,
});

const offerOn = (row: Pick<RawCard, "id" | "price" | "sale_price" | "category_id" | "links">, discounts: Discount[]) =>
  bestOffer({ id: row.id, price: row.price, salePrice: row.sale_price, categoryId: row.category_id, collectionIds: row.links.map((l) => l.collection_id) }, discounts);

function toCard(row: RawCard, discounts: Discount[]): ArtworkCard {
  const offer = offerOn(row, discounts);
  const free = row.stock_quantity - row.reserved_quantity;
  return {
    finalPrice: offer?.price ?? row.price, offerLabel: offer?.label ?? null, canBuy: row.availability === "available", maxQuantity: Math.max(0, Math.min(free, 20)),
    isNew: row.is_new_arrival, kind: row.kind, sku: row.sku ?? "", shortDescription: row.short_description,
    id: row.id, slug: row.slug, title: row.title, price: row.price, availability: row.availability,
    medium: row.medium, surface: row.surface, widthCm: Number(row.width_cm), heightCm: Number(row.height_cm), isDemo: row.is_demo,
    category: row.category,
    images: [...row.images].sort((a, b) => a.position - b.position).map(toImage),
  };
}

/** Rows to cards, with today's offers applied. */
const toCards = async (rows: RawCard[]) => { const discounts = await getDiscounts(); return rows.map((row) => toCard(row, discounts)); };

export const getCategories = cache(unstable_cache(async (): Promise<CategorySummary[]> => {
  const { data } = await publicClient().from("categories").select("id, slug, name, description, image_path")
    .eq("is_published", true).order("position").throwOnError();
  return data.map(({ image_path, ...row }) => ({ ...row, imageUrl: image_path && artworkImageUrl(image_path) }));
}, ["categories"], cached));

export const getCollections = cache(unstable_cache(async (): Promise<CollectionSummary[]> => {
  const { data } = await publicClient().from("collections").select("id, slug, name, subtitle, description, image_path, is_featured")
    .eq("is_published", true).order("position").throwOnError();
  return data.map(({ image_path, ...row }) => ({ ...row, imageUrl: image_path && artworkImageUrl(image_path) }));
}, ["collections"], cached));

export const getGalleryImages = cache(unstable_cache(async (): Promise<GalleryImage[]> => {
  const { data } = await publicClient().from("gallery_images")
    .select("id, section, storage_path, alt, caption, width, height, credit, source_url")
    .eq("is_published", true).order("position").throwOnError();
  return data.map((row) => ({ ...toImage(row), id: row.id, section: row.section, caption: row.caption }));
}, ["gallery"], cached));

/** How many published works sit in each category and collection, keyed by id. */
export const getCounts = cache(unstable_cache(async (): Promise<Record<string, number>> => {
  const { data } = await publicClient().from("artworks").select("category_id, links:artwork_collections(collection_id)")
    .eq("is_published", true).throwOnError();
  const counts: Record<string, number> = {};
  for (const row of data) {
    for (const id of [row.category_id, ...row.links.map((link) => link.collection_id)]) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}, ["counts"], cached));

/** Escapes LIKE wildcards so a search for "50%" means what it says. */
const likeTerm = (word: string) => `%${word.replace(/[\\%_]/g, "\\$&")}%`;

export async function listArtworks(filters: ShopFilters): Promise<{ items: ArtworkCard[]; total: number; page: number; pages: number }> {
  const [categories, collections] = await Promise.all([getCategories(), getCollections()]);
  const categoryIds = categories.filter((c) => filters.category.includes(c.slug)).map((c) => c.id);
  const collectionIds = collections.filter((c) => filters.collection.includes(c.slug)).map((c) => c.id);
  const nothing = { items: [], total: 0, page: 1, pages: 1 };
  if ((filters.category.length && !categoryIds.length) || (filters.collection.length && !collectionIds.length)) return nothing;

  // Prices depend on running offers, so price rules are applied here rather than in the
  // query. That is one light read of at most 1,000 pieces, only when it is needed.
  const byPrice = filters.offer || filters.min !== undefined || filters.max !== undefined || filters.sort === "price-asc" || filters.sort === "price-desc";

  const run = async (page: number) => {
    const db = publicClient();
    // The selects share every column the page reads; the second only adds the join.
    let query = (collectionIds.length
      ? db.from("artworks").select(CARD_IN_COLLECTION, { count: "exact" }).in("member.collection_id", collectionIds)
      : db.from("artworks").select(CARD, { count: "exact" })
    ).eq("is_published", true);
    if (categoryIds.length) query = query.in("category_id", categoryIds);
    if (filters.availability.length) query = query.in("availability", filters.availability);
    for (const word of filters.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) query = query.ilike("search_text", likeTerm(word));

    if (filters.sort === "featured") query = query.order("is_featured", { ascending: false });
    const ordered = query.order("created_at", { ascending: false }).order("id");
    return byPrice ? ordered.limit(1000) : ordered.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  };

  let page = filters.page;
  let result = await run(page);
  // PostgREST answers "range not satisfiable" for a page past the end.
  if (result.error?.code === "PGRST103") result = await run((page = 1));
  if (result.error) throw result.error;
  const cards = await toCards(result.data as RawCard[]);
  if (byPrice) {
    const matching = cards.filter((c) => (!filters.offer || c.offerLabel !== null) && c.finalPrice >= (filters.min ?? 0) && c.finalPrice <= (filters.max ?? Infinity));
    if (filters.sort === "price-asc") matching.sort((a, b) => a.finalPrice - b.finalPrice);
    if (filters.sort === "price-desc") matching.sort((a, b) => b.finalPrice - a.finalPrice);
    const pages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
    page = page > pages ? 1 : page;
    return { items: matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: matching.length, page, pages };
  }
  const total = result.count ?? 0;
  return { items: cards, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getFeaturedArtworks(limit: number) {
  const { data } = await publicClient().from("artworks").select(CARD).eq("is_published", true).eq("is_featured", true)
    .order("created_at", { ascending: false }).limit(limit).throwOnError();
  return toCards(data);
}

export async function getNewArtworks(limit: number) {
  const { data } = await publicClient().from("artworks").select(CARD).eq("is_published", true)
    .order("is_new_arrival", { ascending: false }).order("created_at", { ascending: false }).limit(limit).throwOnError();
  return toCards(data);
}

/** Published artworks for a list of ids or slugs, in the order given. */
export async function getArtworksBy(field: "id" | "slug", values: string[]) {
  if (!values.length) return [];
  const { data } = await publicClient().from("artworks").select(CARD).eq("is_published", true).in(field, values).throwOnError();
  const order = new Map(values.map((value, index) => [value, index]));
  return (await toCards(data)).sort((a, b) => (order.get(a[field]) ?? 0) - (order.get(b[field]) ?? 0));
}

export const getArtwork = cache(async (slug: string): Promise<ArtworkDetail | null> => {
  const { data } = await publicClient().from("artworks")
    .select(`${CARD}, description, is_framed, frame_details, seo_title, seo_description, shelves:artwork_collections(collection:collections(slug, name, is_published))`)
    .eq("slug", slug).eq("is_published", true).maybeSingle().throwOnError();
  if (!data) return null;
  return {
    ...(await toCards([data]))[0]!, description: data.description, isFramed: data.is_framed, frameDetails: data.frame_details, seoTitle: data.seo_title, seoDescription: data.seo_description, categoryId: data.category_id,
    collections: data.shelves.map((link) => link.collection).filter((c) => c !== null).map(({ slug, name }) => ({ slug, name })),
  };
});

export async function getRelatedArtworks(artwork: ArtworkDetail, limit = 4) {
  const { data } = await publicClient().from("artworks").select(CARD).eq("is_published", true)
    .eq("category_id", artwork.categoryId).neq("id", artwork.id).order("created_at", { ascending: false }).limit(limit).throwOnError();
  const related = await toCards(data);
  if (related.length >= limit) return related;
  const seen = new Set([artwork.id, ...related.map((item) => item.id)]);
  const more = await getFeaturedArtworks(limit + seen.size);
  return [...related, ...more.filter((item) => !seen.has(item.id))].slice(0, limit);
}

export async function getSitemapEntries() {
  const { data } = await publicClient().from("artworks").select("slug, updated_at").eq("is_published", true).throwOnError();
  return data;
}
