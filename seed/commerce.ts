/**
 * DEMONSTRATION offers, stock and banners, added by `npm run supabase:seed` and
 * flagged is_demo. Prices and codes here are examples, not real promotions.
 */
import type { TablesInsert } from "../src/types/database";

export const newArrivals = ["vale-of-kashmir", "apple-blossom", "night-tide", "three-quarter-light", "river-bend-at-noon", "wind-in-the-poplars"];

/** Pieces with their own lowered price. */
export const salePrices: Record<string, number> = { "winter-sky": 79000, "paper-boats": 44000, "end-of-the-harvest": 32000 };

/** Listed as reproductions, so there is more than one to sell. */
export const editions: Record<string, number> = { "morning-market": 8, "monsoon-window": 5 };

type Offer = Omit<TablesInsert<"discounts">, "category_id" | "collection_id" | "artwork_id"> & { target?: string };
export const discounts: Offer[] = [
  { name: "Sketchbook offer", badge: "15% off sketches", kind: "percentage", value: 15, scope: "category", target: "pencil-sketches" },
  { name: "The Flower Room offer", badge: "PKR 5,000 off", kind: "amount", value: 5000, scope: "collection", target: "the-flower-room" },
  { name: "Free delivery on larger orders", badge: "", kind: "free_delivery", value: 0, scope: "store", min_order: 150000 },
];
export const coupons: TablesInsert<"coupons">[] = [
  { code: "WELCOME10", description: "Demonstration: 10% off, up to PKR 10,000, once per customer", kind: "percentage", value: 10, max_discount: 10000, min_order: 20000, per_customer_limit: 1, combines: true },
  { code: "FULLPRICE", description: "Demonstration: PKR 2,000 off pieces that are not already on offer", kind: "amount", value: 2000, combines: false },
];

/** `image` is a key in seed/images/gallery. */
export const banners: (TablesInsert<"banners"> & { image: string })[] = [
  { placement: "promo", heading: "A picture that only your home will have", body: "Send a photograph, a colour or just a feeling. Tell the artist what you have in mind and pay in cash when it arrives.", cta_label: "Request a custom artwork", cta_href: "/custom-art", image: "framed-room", alt: "Living room with framed pictures and fresh flowers", position: 1 },
  { placement: "offers", heading: "Flowers and sketches, for a little less", body: "The lower price is already on the label. Nothing to type in.", cta_label: "See the flower paintings", cta_href: "/collections/the-flower-room", image: "mixing-colour", alt: "Open paint pots and brushes on a white table", position: 1 },
];
