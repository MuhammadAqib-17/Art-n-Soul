import { describe, expect, it } from "vitest";
import { bestOffer, deliveryFor, quote, type Coupon, type DeliveryRules, type Discount, type Priced } from "@/services/pricing";

const now = new Date("2026-06-15T12:00:00Z");
const art: Priced = { id: "art", price: 50000, salePrice: null, categoryId: "cat", collectionIds: ["col"] };
const discount = (v: Partial<Discount>): Discount => ({ id: "d", name: "Offer", badge: "", kind: "percentage", value: 10, scope: "store", category_id: null, collection_id: null, artwork_id: null, min_order: 0, starts_at: null, ends_at: null, is_active: true, ...v });
const coupon = (v: Partial<Coupon> = {}): Coupon => ({ id: "c", code: "TEN", kind: "percentage", value: 10, min_order: 0, max_discount: null, combines: true, starts_at: null, ends_at: null, is_active: true, ...v });
const rules: DeliveryRules = { default_charge: 900, free_from: 200000, estimate: "a week", zones: [{ id: "z", charge: 300, estimate: "2 days" }, { id: "y", charge: 500, estimate: "" }], cities: [{ city: "Lahore", zone_id: "z", charge: null }, { city: "Karachi", zone_id: "z", charge: 250 }, { city: "Multan", zone_id: "y", charge: null }, { city: "Lost", zone_id: "gone", charge: 1 }] };
const ask = (v: Partial<Parameters<typeof quote>[0]> = {}) => quote({ art, quantity: 1, discounts: [], coupon: null, couponAsked: false, rules, city: "Lahore", pickup: false, now, ...v });

describe("automatic offers", () => {
  it("takes the single best one and never adds them up", () => {
    const list = [discount({ value: 10 }), discount({ kind: "amount", value: 8000, badge: "8,000 off" }), discount({ value: 12 })];
    expect(bestOffer(art, list, now)).toEqual({ price: 42000, label: "8,000 off" });
    expect(bestOffer({ ...art, salePrice: 40000 }, list, now)).toEqual({ price: 40000, label: "20% off" });
  });
  it("applies only to what it covers", () => {
    const only = (d: Partial<Discount>) => bestOffer(art, [discount(d)], now)?.price ?? null;
    expect(only({ scope: "category", category_id: "cat" })).toBe(45000);
    expect(only({ scope: "category", category_id: "other" })).toBeNull();
    expect(only({ scope: "collection", collection_id: "col" })).toBe(45000);
    expect(only({ scope: "collection", collection_id: null })).toBeNull();
    expect(only({ scope: "artwork", artwork_id: "art" })).toBe(45000);
    expect(only({ scope: "artwork", artwork_id: "other" })).toBeNull();
  });
  it("starts and stops on time", () => {
    const at = (d: Partial<Discount>) => bestOffer(art, [discount(d)], now) !== null;
    expect(at({ is_active: false })).toBe(false);
    expect(at({ starts_at: "2026-06-15T12:00:00Z" })).toBe(true);
    expect(at({ starts_at: "2026-06-15T12:00:01Z" })).toBe(false);
    expect(at({ ends_at: "2026-06-15T12:00:00Z" })).toBe(false);
    expect(at({ ends_at: "2026-06-15T12:00:01Z" })).toBe(true);
  });
  it("never goes below zero or raises a price", () => {
    expect(bestOffer(art, [discount({ kind: "amount", value: 90000 })], now)?.price).toBe(0);
    expect(bestOffer({ ...art, salePrice: 60000 }, [], now)).toBeNull();
  });
});

describe("delivery", () => {
  it("looks up the city, then its zone, then the default", () => {
    expect(deliveryFor(rules, " lahore ")).toEqual({ charge: 300, estimate: "2 days" });
    expect(deliveryFor(rules, "KARACHI").charge).toBe(250);
    expect(deliveryFor(rules, "Multan")).toEqual({ charge: 500, estimate: "a week" });
    expect(deliveryFor(rules, "Gwadar")).toEqual({ charge: 900, estimate: "a week" });
    expect(deliveryFor(rules, "Lost").charge).toBe(900);
  });
});

describe("quote", () => {
  it("adds up", () => {
    const q = ask({ quantity: 2, discounts: [discount({ value: 10 })], coupon: coupon(), couponAsked: true });
    expect(q).toMatchObject({ subtotal: 100000, discountTotal: 10000, couponDiscount: 9000, deliveryCharge: 300, total: 81300 });
    expect(q.subtotal - q.discountTotal - q.couponDiscount + q.deliveryCharge).toBe(q.total);
  });
  it("caps a percentage coupon and never takes more than the price", () => {
    expect(ask({ coupon: coupon({ value: 50, max_discount: 4000 }), couponAsked: true }).couponDiscount).toBe(4000);
    expect(ask({ coupon: coupon({ kind: "amount", value: 999999 }), couponAsked: true })).toMatchObject({ couponDiscount: 50000, total: 300 });
  });
  it("refuses coupons with a reason", () => {
    const refused = (c: Coupon | null, discounts: Discount[] = []) => { const q = ask({ coupon: c, couponAsked: true, discounts }); expect(q.couponDiscount).toBe(0); expect(q.couponCode).toBeNull(); return q.couponMessage; };
    expect(refused(null)).toMatch(/not valid/);
    expect(refused(coupon({ ends_at: "2026-01-01T00:00:00Z" }))).toMatch(/not valid/);
    expect(refused(coupon({ min_order: 60000 }))).toMatch(/at least 60,000/);
    expect(refused(coupon({ combines: false }), [discount({})])).toMatch(/already on offer/);
    expect(ask({ coupon: coupon({ combines: false }), couponAsked: true }).couponDiscount).toBe(5000);
  });
  it("makes delivery free for four reasons, judged after discounts", () => {
    expect(ask({ pickup: true })).toMatchObject({ deliveryCharge: 0, deliveryEstimate: "" });
    expect(ask({ quantity: 4 }).deliveryCharge).toBe(0);
    expect(ask({ quantity: 4, discounts: [discount({ value: 1 })] }).deliveryCharge).toBe(300);
    expect(ask({ discounts: [discount({ kind: "free_delivery", value: 0, min_order: 50000 })] }).deliveryCharge).toBe(0);
    expect(ask({ discounts: [discount({ kind: "free_delivery", value: 0, min_order: 50001 })] }).deliveryCharge).toBe(300);
    expect(ask({ coupon: coupon({ kind: "free_delivery", value: 0 }), couponAsked: true })).toMatchObject({ deliveryCharge: 0, couponDiscount: 0, total: 50000 });
  });
});
