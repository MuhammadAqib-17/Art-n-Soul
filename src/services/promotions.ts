import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { showMockProducts } from "@/config/data-source";
import { mediaUrl } from "@/lib/supabase/env";
import type { Coupon, DeliveryRules, Discount } from "./pricing";
import { mockCatalogue } from "./mock-catalogue";
import { publicClient } from "./public-client";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import { getSiteSettings } from "./settings";

export const PROMOTIONS_TAG = "promotions";
const cached = { tags: [PROMOTIONS_TAG], revalidate: 60 };

export async function getDiscountsLive(): Promise<Discount[]> {
  const { data } = await publicClient().from("discounts")
    .select("id, name, badge, kind, value, scope, category_id, collection_id, artwork_id, min_order, starts_at, ends_at, is_active").eq("is_active", true).throwOnError();
  return data;
}
const readDiscounts = cache(unstable_cache(getDiscountsLive, ["discounts"], cached));
/** For showing prices. Checkout always reads the live list. */
export const getDiscounts = async () => (showMockProducts ? mockCatalogue().discounts : readDiscounts());

/** Codes are not readable by the public, so a typed code is checked with the server key. */
export async function findCoupon(code: string): Promise<Coupon | null> {
  if (!/^[A-Z0-9-]{3,24}$/.test(code)) return null;
  const { data } = await createPrivilegedClient().from("coupons").select("id, code, kind, value, min_order, max_discount, combines, starts_at, ends_at, is_active").eq("code", code).maybeSingle().throwOnError();
  return data;
}

export type Banner = { id: string; placement: "hero" | "promo" | "offers"; heading: string; body: string; ctaLabel: string; ctaHref: string; image: string | null; mobileImage: string | null; alt: string };
const readBanners = cache(unstable_cache(async (): Promise<Banner[]> => {
  const { data } = await publicClient().from("banners").select("id, placement, heading, body, cta_label, cta_href, image_path, mobile_image_path, alt, starts_at, ends_at").eq("is_active", true).order("position").throwOnError();
  const now = new Date();
  return data.filter((b) => (!b.starts_at || new Date(b.starts_at) <= now) && (!b.ends_at || new Date(b.ends_at) > now)).map((b) => ({
    id: b.id, placement: b.placement, heading: b.heading, body: b.body, ctaLabel: b.cta_label, ctaHref: b.cta_href, alt: b.alt,
    image: b.image_path && mediaUrl(b.image_path), mobileImage: b.mobile_image_path && mediaUrl(b.mobile_image_path),
  }));
}, ["banners"], cached));
export const getBanners = async () => (showMockProducts ? mockCatalogue().banners : readBanners());

export async function getDeliveryRules(): Promise<DeliveryRules> {
  const db = publicClient();
  const [zones, cities, { delivery }] = await Promise.all([
    db.from("delivery_zones").select("id, charge, estimate").eq("is_active", true).throwOnError(),
    db.from("delivery_rates").select("city, zone_id, charge").order("city").throwOnError(), getSiteSettings(),
  ]);
  return { default_charge: delivery.default_charge, free_from: delivery.free_from, estimate: delivery.estimate, zones: zones.data, cities: cities.data };
}
