import "server-only";
import type { z } from "zod";
import { MOCK_ORDER_MESSAGE } from "@/config/data-source";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import { artworkImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { formatMedium, formatSize } from "@/lib/format";
import type { Json } from "@/types/database";
import type { checkoutSchema, quoteSchema, trackSchema } from "@/validations";
import { findMockArtwork, mockPriced } from "./mock-catalogue";
import { quote, type Quote } from "./pricing";
import { findCoupon, getDeliveryRules, getDiscounts, getDiscountsLive } from "./promotions";
import { getSiteSettings } from "./settings";

export type OrderProblem = { ok: false; status: number; message: string; errors?: Record<string, string>; quote?: Quote };

/** What the database functions raise, in words a person can act on. */
const problems: Record<string, OrderProblem> = {
  OUT_OF_STOCK: { ok: false, status: 409, message: "Someone else has just reserved this piece. It may become free again, so please check back or ask the artist." },
  UNAVAILABLE: { ok: false, status: 409, message: "This piece is no longer for sale." },
  PRICE_CHANGED: { ok: false, status: 409, message: "The price changed while you were ordering. Please check the new total and try again." },
  COUPON_INVALID: { ok: false, status: 409, message: "That coupon has just ended.", errors: { coupon: "That coupon has ended." } },
  COUPON_USED_UP: { ok: false, status: 409, message: "That coupon has already been used as often as it can be.", errors: { coupon: "This coupon has been used up." } },
};

type Lookup = { artworkId: string; quantity: number; city: string; pickup: boolean; coupon: string };
/** Prices an order from what is in the database now. Nothing the browser says about money is used. */
async function priceOrder({ artworkId, quantity, city, pickup, coupon }: Lookup, manual: boolean) {
  const db = manual ? await createClient() : createPrivilegedClient();
  let query = db.from("artworks").select("id, title, price, sale_price, category_id, medium, surface, width_cm, height_cm, availability, stock_quantity, reserved_quantity, links:artwork_collections(collection_id)").eq("id", artworkId);
  if (!manual) query = query.eq("is_published", true);
  const [{ data: art }, discounts, rules, found, settings] = await Promise.all([query.maybeSingle().throwOnError(), getDiscountsLive(), getDeliveryRules(), coupon ? findCoupon(coupon) : null, getSiteSettings()]);
  if (!art) return null;
  return {
    art,
    quote: quote({
      art: { id: art.id, price: art.price, salePrice: art.sale_price, categoryId: art.category_id, collectionIds: art.links.map((l) => l.collection_id) },
      quantity, discounts, coupon: found, couponAsked: coupon !== "", rules, city, pickup: pickup && settings.delivery.pickup_enabled,
    }),
    couponId: found?.id ?? null,
    pickup: pickup && settings.delivery.pickup_enabled,
  };
}

/** Totals for a sample piece, so the checkout page can be reviewed. It reads delivery charges and writes nothing. */
async function quoteMock(input: z.infer<typeof quoteSchema>, art: NonNullable<ReturnType<typeof findMockArtwork>>) {
  const [discounts, settings] = await Promise.all([getDiscounts(), getSiteSettings()]);
  const { default_charge, free_from, estimate, pickup_enabled } = settings.delivery;
  const rules = await getDeliveryRules().catch(() => ({ default_charge, free_from, estimate, zones: [], cities: [] }));
  return quote({ art: mockPriced(art), quantity: input.quantity, discounts, coupon: null, couponAsked: input.coupon !== "", rules, city: input.city, pickup: input.self_pickup && pickup_enabled });
}

export async function getQuote(input: z.infer<typeof quoteSchema>): Promise<Quote | null> {
  const mock = findMockArtwork(input.artwork_id);
  if (mock) return quoteMock(input, mock);
  const priced = await priceOrder({ artworkId: input.artwork_id, quantity: input.quantity, city: input.city, pickup: input.self_pickup, coupon: input.coupon }, false);
  return priced?.quote ?? null;
}

export type Placed = { ok: true; id: string; orderNumber: string; token: string; existing: boolean };
export async function placeOrder(input: z.infer<typeof checkoutSchema>, who: { userId: string | null; actorId?: string; manual?: boolean }): Promise<Placed | OrderProblem> {
  if (findMockArtwork(input.artwork_id)) return { ok: false, status: 409, message: MOCK_ORDER_MESSAGE };
  const priced = await priceOrder({ artworkId: input.artwork_id, quantity: input.quantity, city: input.city, pickup: input.self_pickup, coupon: input.coupon }, who.manual ?? false);
  if (!priced) return problems.UNAVAILABLE!;
  const { art, quote: q } = priced;
  if (input.self_pickup && !priced.pickup) return { ok: false, status: 422, message: "Collection is not offered at the moment. Please give a delivery address." };
  if (q.couponMessage) return { ok: false, status: 422, message: q.couponMessage, errors: { coupon: q.couponMessage }, quote: q };
  // The customer agreed to a number on screen; never charge a different one.
  if (!who.manual && input.expected_total !== q.total) return { ...problems.PRICE_CHANGED!, quote: q };
  const { data, error } = await createPrivilegedClient().rpc("create_order", {
    p: {
      idempotency_key: input.idempotency_key, source: who.manual ? "manual" : "website", user_id: who.userId, actor_id: who.actorId ?? null,
      full_name: input.full_name, phone: input.phone, email: input.email, city: input.city, address: input.address, postal_code: input.postal_code,
      delivery_instructions: input.delivery_instructions, customer_note: input.customer_note, self_pickup: priced.pickup,
      subtotal: q.subtotal, discount_total: q.discountTotal, coupon_id: q.couponCode ? priced.couponId : null, coupon_discount: q.couponDiscount,
      delivery_charge: q.deliveryCharge, delivery_estimate: q.deliveryEstimate,
      items: [{ artwork_id: art.id, quantity: q.quantity, list_price: q.listPrice, unit_price: q.unitPrice, details: `${formatMedium(art.medium, art.surface)}, ${formatSize(Number(art.width_cm), Number(art.height_cm))}` }],
    } satisfies Json,
  });
  if (error) {
    const known = Object.keys(problems).find((code) => error.message.includes(code));
    if (known) return { ...problems[known]!, quote: q };
    throw error;
  }
  const saved = data as { id: string; order_number: string; tracking_token: string; existing: boolean };
  return { ok: true, id: saved.id, orderNumber: saved.order_number, token: saved.tracking_token, existing: saved.existing };
}

/** An order exactly as a customer may see it. */
const PUBLIC_ORDER = `id, order_number, tracking_token, status, payment_status, full_name, phone, email, city, address, postal_code, delivery_instructions, self_pickup,
  subtotal, discount_total, coupon_code, coupon_discount, delivery_charge, total, courier_name, tracking_number, tracking_url, delivery_estimate, cancel_reason, created_at,
  items:order_items(id, title, details, quantity, list_price, unit_price, line_total, image_path, artwork:artworks(slug)), history:order_status_history(status, created_at)` as const;

export async function getOrderByToken(token: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(token)) return null;
  // The token is the permission: 122 random bits that only the customer was given.
  const { data } = await createPrivilegedClient().from("orders").select(PUBLIC_ORDER).eq("tracking_token", token).maybeSingle().throwOnError();
  return data && { ...data, items: data.items.map((i) => ({ ...i, imageUrl: i.image_path && artworkImageUrl(i.image_path) })), history: data.history.sort((a, b) => a.created_at.localeCompare(b.created_at)) };
}
export type CustomerOrder = NonNullable<Awaited<ReturnType<typeof getOrderByToken>>>;

/** A number alone reveals nothing: it has to come with the phone number on the order. */
export async function track({ order_number, phone }: z.infer<typeof trackSchema>) {
  const db = createPrivilegedClient();
  if (order_number.startsWith("ORD")) {
    const { data } = await db.from("orders").select("tracking_token").eq("order_number", order_number).eq("phone", phone).maybeSingle().throwOnError();
    return data ? { kind: "order" as const, token: data.tracking_token } : null;
  }
  const { data } = await db.from("custom_requests").select("reference, artwork_type, status, estimated_completion, created_at").eq("reference", order_number).eq("phone", phone).maybeSingle().throwOnError();
  return data ? { kind: "request" as const, request: data } : null;
}
