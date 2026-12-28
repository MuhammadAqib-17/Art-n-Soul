import type { Tables } from "@/types/database";

/**
 * Every price rule in the store. Pure functions, used by the server only for
 * decisions; the browser just shows the results.
 *
 * 1. Automatic offers never add up. The customer gets the single lowest price out
 *    of the original price, the artwork's own discounted price, and each running
 *    discount that covers it.
 * 2. A coupon comes off the total after rule 1. If it is marked "does not combine",
 *    it is refused when any piece is already on offer. One coupon per order.
 * 3. Delivery is free when the total after rules 1 and 2 reaches the free-delivery
 *    amount, or a running free-delivery offer or coupon applies. Collection is free.
 */
export type Discount = Pick<Tables<"discounts">, "id" | "name" | "badge" | "kind" | "value" | "scope" | "category_id" | "collection_id" | "artwork_id" | "min_order" | "starts_at" | "ends_at" | "is_active">;
export type Coupon = Pick<Tables<"coupons">, "id" | "code" | "kind" | "value" | "min_order" | "max_discount" | "combines" | "starts_at" | "ends_at" | "is_active">;
export type Priced = { id: string; price: number; salePrice: number | null; categoryId: string; collectionIds: string[] };
export type Offer = { price: number; label: string };
export type DeliveryRules = {
  default_charge: number; free_from: number | null; estimate: string;
  zones: { id: string; charge: number; estimate: string }[]; cities: { city: string; zone_id: string; charge: number | null }[];
};

const running = (rule: { is_active: boolean; starts_at: string | null; ends_at: string | null }, now: Date) =>
  rule.is_active && (!rule.starts_at || new Date(rule.starts_at) <= now) && (!rule.ends_at || new Date(rule.ends_at) > now);

function covers(d: Discount, art: Priced) {
  if (d.scope === "store") return true;
  if (d.scope === "category") return d.category_id === art.categoryId;
  if (d.scope === "collection") return d.collection_id !== null && art.collectionIds.includes(d.collection_id);
  return d.artwork_id === art.id;
}
const reduce = (kind: Discount["kind"], value: number, price: number) =>
  kind === "percentage" ? Math.round((price * (100 - value)) / 100) : kind === "amount" ? Math.max(0, price - value) : price;

/** The best automatic offer on a piece, or null when it is at its original price. */
export function bestOffer(art: Priced, discounts: Discount[], now = new Date()): Offer | null {
  let best: Offer | null = art.salePrice !== null && art.salePrice < art.price ? { price: art.salePrice, label: "" } : null;
  for (const d of discounts) {
    if (d.kind === "free_delivery" || !running(d, now) || !covers(d, art)) continue;
    const price = reduce(d.kind, d.value, art.price);
    if (price < (best?.price ?? art.price)) best = { price, label: d.badge };
  }
  return best && { price: best.price, label: best.label || `${Math.max(1, Math.round((1 - best.price / art.price) * 100))}% off` };
}

export function deliveryFor(rules: DeliveryRules, city: string) {
  const name = city.trim().toLowerCase();
  const rate = rules.cities.find((c) => c.city.toLowerCase() === name);
  const zone = rate && rules.zones.find((z) => z.id === rate.zone_id);
  return zone ? { charge: rate.charge ?? zone.charge, estimate: zone.estimate || rules.estimate } : { charge: rules.default_charge, estimate: rules.estimate };
}

export type Quote = {
  quantity: number; listPrice: number; unitPrice: number; offerLabel: string | null; subtotal: number; discountTotal: number;
  couponCode: string | null; couponDiscount: number; couponMessage: string | null; deliveryCharge: number; deliveryReason: string | null; deliveryEstimate: string; total: number;
};

export function quote({ art, quantity, discounts, coupon, couponAsked, rules, city, pickup, now = new Date() }: {
  art: Priced; quantity: number; discounts: Discount[]; coupon: Coupon | null; couponAsked: boolean; rules: DeliveryRules; city: string; pickup: boolean; now?: Date;
}): Quote {
  const offer = bestOffer(art, discounts, now);
  const unitPrice = offer?.price ?? art.price;
  const subtotal = art.price * quantity, net = unitPrice * quantity;

  let couponDiscount = 0, couponMessage: string | null = null, couponFree = false, couponCode: string | null = null;
  if (couponAsked) {
    if (!coupon || !running(coupon, now)) couponMessage = "That code is not valid.";
    else if (net < coupon.min_order) couponMessage = `That code needs an order of at least ${coupon.min_order.toLocaleString("en-PK")}.`;
    else if (!coupon.combines && offer) couponMessage = "That code cannot be used on a piece that is already on offer.";
    else {
      couponCode = coupon.code;
      couponFree = coupon.kind === "free_delivery";
      couponDiscount = Math.min(net - reduce(coupon.kind, coupon.value, net), coupon.max_discount ?? Infinity);
    }
  }
  const payable = net - couponDiscount;
  const { charge, estimate } = deliveryFor(rules, city);
  const freeOffer = discounts.find((d) => d.kind === "free_delivery" && running(d, now) && payable >= d.min_order);
  const deliveryReason = pickup ? "Collecting from the studio" : couponFree ? `Free with ${couponCode}` : freeOffer ? freeOffer.name
    : rules.free_from !== null && payable >= rules.free_from ? `Free from ${rules.free_from.toLocaleString("en-PK")}` : null;
  const deliveryCharge = deliveryReason ? 0 : charge;
  return {
    quantity, listPrice: art.price, unitPrice, offerLabel: offer?.label ?? null, subtotal, discountTotal: subtotal - net,
    couponCode, couponDiscount, couponMessage, deliveryCharge, deliveryReason, deliveryEstimate: pickup ? "" : estimate, total: payable + deliveryCharge,
  };
}
