import "server-only";
import { createHash } from "node:crypto";
import { artworks, categories, collections, galleryImages, hangingOrder } from "../../seed/catalogue";
import { banners, discounts, editions, newArrivals, salePrices } from "../../seed/commerce";
import manifestFile from "../../seed/manifest.json";
import type { Manifest } from "../../seed/manifest";
import { showMockProducts } from "@/config/data-source";
import { PAGE_SIZE, type ShopFilters } from "@/lib/shop-filters";
import type { ArtworkCard, ArtworkDetail } from "./catalogue-live";
import { bestOffer, type Discount, type Priced } from "./pricing";
import type { Banner } from "./promotions";

/**
 * The sample catalogue, built in memory from the same /seed files that `npm run supabase:seed`
 * uses, in the shape Supabase returns. catalogue.ts and promotions.ts read it only while
 * SHOW_MOCK_PRODUCTS is on (see config/data-source.ts). It never touches the database.
 */
const manifest = manifestFile as Manifest;

/** The same id for the same piece every time, so saved links and wishlists keep working. */
function mockId(kind: string, key: string) {
  const h = createHash("sha1").update(`sample:${kind}:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
/** Served by app/sample-images, from seed/images. */
export const mockImageUrl = (file: string) => `/sample-images/${file}`;
const files = (key: string) => {
  const entry = manifest[key];
  if (!entry) throw new Error(`seed/manifest.json has no entry for ${key}.`);
  return entry;
};
const cover = (slug: string) => mockImageUrl(files(`artworks/${slug}`).files[0]!.file);
const opening = (text: string) => /^.*?[.!?](?=\s|$)/s.exec(text)?.[0] ?? text;

function build() {
  const shelves = new Map(collections.map((c) => [c.slug, { id: mockId("collection", c.slug), slug: c.slug, name: c.name }]));
  const kinds = new Map(categories.map((c) => [c.slug, { id: mockId("category", c.slug), slug: c.slug, name: c.name }]));
  const newest = Date.UTC(2026, 0, 1);

  const rows = artworks.map((art, index) => {
    const { files: pictures, credit, sourceUrl } = files(`artworks/${art.slug}`);
    const main = pictures[0]!;
    const side = (px: number) => Math.round((art.longSide * px * 2) / Math.max(main.width, main.height)) / 2;
    const category = kinds.get(art.category)!;
    const availability = art.availability ?? "available";
    return {
      id: mockId("artwork", art.slug), slug: art.slug, title: art.title, price: art.price, sale_price: salePrices[art.slug] ?? null, availability,
      stock_quantity: availability === "sold" ? 0 : (editions[art.slug] ?? 1), reserved_quantity: 0, on_hold: availability === "reserved",
      is_new_arrival: newArrivals.includes(art.slug), is_featured: art.featured ?? false, is_demo: true,
      kind: editions[art.slug] ? ("reproduction" as const) : ("original" as const), sku: `DEMO-${String(index + 1).padStart(3, "0")}`,
      medium: art.medium, surface: art.surface, width_cm: side(main.width), height_cm: side(main.height),
      short_description: opening(art.description), description: art.description, is_framed: art.framed ?? false, frame_details: art.framed ? "Wooden frame, ready to hang" : "", seo_title: "", seo_description: "",
      category_id: category.id, category: { slug: category.slug, name: category.name },
      links: art.collections.map((slug) => ({ collection_id: shelves.get(slug)!.id })),
      shelves: art.collections.map((slug) => { const { name } = shelves.get(slug)!; return { slug, name }; }),
      images: pictures.map((f, position) => ({ url: mockImageUrl(f.file), alt: position ? `Close-up of the surface of ${art.title}` : art.alt, width: f.width, height: f.height, position, credit, sourceUrl })),
      created_at: new Date(newest - hangingOrder.indexOf(art.slug) * 86_400_000).toISOString(),
      search_text: [art.title, art.medium, art.surface, art.description, category.name].join(" ").toLowerCase(),
    };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    artworks: rows,
    byId: new Map(rows.map((r) => [r.id, r])),
    categories: categories.map((c) => ({ id: kinds.get(c.slug)!.id, slug: c.slug, name: c.name, description: c.description, imageUrl: cover(c.cover) })),
    collections: collections.map((c) => ({ id: shelves.get(c.slug)!.id, slug: c.slug, name: c.name, subtitle: c.subtitle, description: c.description, is_featured: c.featured, imageUrl: cover(c.cover) })),
    gallery: galleryImages.map((g) => {
      const { files: [file], credit, sourceUrl } = files(`gallery/${g.key}`);
      return { id: mockId("photo", g.key), section: g.section, caption: g.caption, alt: g.alt, url: mockImageUrl(file!.file), width: file!.width, height: file!.height, credit, sourceUrl };
    }),
    discounts: discounts.map((d): Discount => ({
      id: mockId("discount", d.name), name: d.name, badge: d.badge ?? "", kind: d.kind, value: d.value ?? 0, scope: d.scope ?? "store", min_order: d.min_order ?? 0,
      category_id: d.scope === "category" ? kinds.get(d.target!)!.id : null, collection_id: d.scope === "collection" ? shelves.get(d.target!)!.id : null, artwork_id: null,
      starts_at: null, ends_at: null, is_active: true,
    })),
    banners: banners.map((b): Banner => ({
      id: mockId("banner", b.heading ?? ""), placement: b.placement as Banner["placement"], heading: b.heading ?? "", body: b.body ?? "", ctaLabel: b.cta_label ?? "", ctaHref: b.cta_href ?? "",
      image: mockImageUrl(files(`gallery/${b.image}`).files[0]!.file), mobileImage: null, alt: b.alt ?? "",
    })),
  };
}

type MockArtwork = ReturnType<typeof build>["artworks"][number];
let built: ReturnType<typeof build> | undefined;
/** Built once, and only when the switch is on. */
export const mockCatalogue = () => (built ??= build());

/** The sample piece behind an id, or null when the switch is off or the piece is real. */
export const findMockArtwork = (id: string | null | undefined): MockArtwork | null => (showMockProducts && id ? (mockCatalogue().byId.get(id) ?? null) : null);

export const mockPriced = (a: MockArtwork): Priced => ({ id: a.id, price: a.price, salePrice: a.sale_price, categoryId: a.category_id, collectionIds: a.links.map((l) => l.collection_id) });

function toCard(a: MockArtwork): ArtworkCard {
  const offer = bestOffer(mockPriced(a), mockCatalogue().discounts);
  return {
    id: a.id, slug: a.slug, title: a.title, price: a.price, finalPrice: offer?.price ?? a.price, offerLabel: offer?.label ?? null, availability: a.availability, canBuy: a.availability === "available",
    maxQuantity: a.on_hold ? 0 : a.stock_quantity, isNew: a.is_new_arrival, kind: a.kind, sku: a.sku, shortDescription: a.short_description, medium: a.medium, surface: a.surface,
    widthCm: a.width_cm, heightCm: a.height_cm, isDemo: true, category: a.category, images: a.images.map(({ url, alt, width, height, credit, sourceUrl }) => ({ url, alt, width, height, credit, sourceUrl })),
  };
}

/** The same questions the pages ask Supabase, answered from the sample catalogue with the same rules. */
export const mockSource = {
  getCategories: async () => mockCatalogue().categories,
  getCollections: async () => mockCatalogue().collections,
  getGalleryImages: async () => mockCatalogue().gallery,
  async getCounts() {
    const counts: Record<string, number> = {};
    for (const a of mockCatalogue().artworks) for (const id of [a.category_id, ...a.links.map((l) => l.collection_id)]) counts[id] = (counts[id] ?? 0) + 1;
    return counts;
  },
  async listArtworks(filters: ShopFilters) {
    const words = filters.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    const rows = mockCatalogue().artworks.filter((a) =>
      (!filters.category.length || filters.category.includes(a.category.slug)) && (!filters.collection.length || a.shelves.some((s) => filters.collection.includes(s.slug))) &&
      (!filters.availability.length || filters.availability.includes(a.availability)) && words.every((word) => a.search_text.includes(word)));
    if (filters.sort === "featured") rows.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    const cards = rows.map(toCard).filter((c) => (!filters.offer || c.offerLabel !== null) && c.finalPrice >= (filters.min ?? 0) && c.finalPrice <= (filters.max ?? Infinity));
    if (filters.sort === "price-asc") cards.sort((a, b) => a.finalPrice - b.finalPrice);
    if (filters.sort === "price-desc") cards.sort((a, b) => b.finalPrice - a.finalPrice);
    const pages = Math.max(1, Math.ceil(cards.length / PAGE_SIZE)), page = filters.page > pages ? 1 : filters.page;
    return { items: cards.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: cards.length, page, pages };
  },
  getFeaturedArtworks: async (limit: number) => mockCatalogue().artworks.filter((a) => a.is_featured).slice(0, limit).map(toCard),
  getNewArtworks: async (limit: number) => [...mockCatalogue().artworks].sort((a, b) => Number(b.is_new_arrival) - Number(a.is_new_arrival)).slice(0, limit).map(toCard),
  getArtworksBy: async (field: "id" | "slug", values: string[]) => values.flatMap((value) => mockCatalogue().artworks.find((a) => a[field] === value) ?? []).map(toCard),
  async getArtwork(slug: string): Promise<ArtworkDetail | null> {
    const a = mockCatalogue().artworks.find((row) => row.slug === slug);
    return a ? { ...toCard(a), description: a.description, isFramed: a.is_framed, frameDetails: a.frame_details, seoTitle: "", seoDescription: "", categoryId: a.category_id, collections: a.shelves } : null;
  },
  async getRelatedArtworks(artwork: ArtworkDetail, limit = 4) {
    const rest = mockCatalogue().artworks.filter((a) => a.id !== artwork.id);
    const same = rest.filter((a) => a.category_id === artwork.categoryId);
    return [...same, ...rest.filter((a) => a.is_featured && !same.includes(a))].slice(0, limit).map(toCard);
  },
  getSitemapEntries: async () => mockCatalogue().artworks.map((a) => ({ slug: a.slug, updated_at: a.created_at })),
};
