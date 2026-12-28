import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artworks, categories, collections, galleryImages, hangingOrder } from "../../seed/catalogue";
import { banners, coupons, discounts, editions, newArrivals, salePrices } from "../../seed/commerce";
import type { Manifest } from "../../seed/manifest";
import { fillTemplate, formatSize, scheduleStatus, slugify, whatsappLink } from "@/lib/format";
import { filtersToQuery, parseFilters } from "@/lib/shop-filters";
import { artworkSchema, checkoutSchema, commissionSchema, contactSchema, normalizePhone, resetSchema, resourceSchemas, settingsSchema, trackSchema } from "@/validations";

describe("shop filters", () => {
  it("round-trips through the URL", () => {
    const filters = parseFilters({ q: " lake ", category: "abstract,landscapes", availability: "sold,nonsense", min: "50000", sort: "price-asc", page: "2" });
    expect(filters).toMatchObject({ q: "lake", category: ["abstract", "landscapes"], availability: ["sold"], min: 50000, max: undefined, sort: "price-asc", page: 2 });
    expect(filtersToQuery(filters)).toBe("?q=lake&category=abstract,landscapes&availability=sold&min=50000&sort=price-asc&page=2");
  });
  it("ignores malformed values", () => expect(parseFilters({ page: "-4", min: "abc", sort: "drop table", q: ["a", "b"] })).toMatchObject({ page: 1, min: undefined, sort: "newest", q: "a" }));
  it("treats an empty price as no limit", () => expect(parseFilters({ min: "", max: "" })).toMatchObject({ min: undefined, max: undefined }));
});

describe("formatting", () => {
  it("makes safe slugs", () => { expect(slugify("  Café & Roses, No. 2! ")).toBe("cafe-roses-no-2"); expect(slugify("---")).toBe(""); });
  it("formats sizes", () => expect(formatSize(60.5, 80)).toBe("60.5 × 80 cm"));
  it("builds WhatsApp links", () => expect(whatsappLink("+92 300-1234567", "a & b\nc")).toBe("https://wa.me/923001234567?text=a%20%26%20b%0Ac"));
});

describe("phone numbers", () => {
  it.each(["0300 1234567", "0300-1234567", "3001234567", "923001234567", "+92 300 1234567", "0092 300 1234567", "+92 (0)300 1234567", " 03001234567 "])("%s becomes +923001234567", (typed) => expect(normalizePhone(typed)).toBe("+923001234567"));
  it("keeps foreign numbers", () => { expect(normalizePhone("+44 7700 900123")).toBe("+447700900123"); expect(normalizePhone("+92 42 35761234")).toBe("+924235761234"); });
  it.each(["", "12345", "0300 12345", "0300123456789", "7700900123", "+0300 1234567", "call me", "0300 1234567 x2", "+92 100 1234567"])("refuses %j", (typed) => expect(normalizePhone(typed)).toBeNull());
});

describe("message templates", () => {
  it("fills what it knows and drops lines left empty", () => expect(fillTemplate("Hello {name},\n{courier}\n\nTotal {total} {unknown}.", { name: "Amna", courier: null, total: 0 })).toBe("Hello Amna,\n\nTotal 0 ."));
  it("does not fill placeholders that arrive inside a value", () => expect(fillTemplate("{name}", { name: "{total}", total: 5 })).toBe("{total}"));
});

describe("schedules", () => {
  const now = new Date("2026-06-15T12:00:00Z"), tone = (v: object) => scheduleStatus({ is_active: true, starts_at: null, ends_at: null, ...v }, now).tone;
  it("says where an offer stands", () => { expect(tone({})).toBe("on"); expect(tone({ is_active: false })).toBe("off"); expect(tone({ ends_at: "2026-06-01T00:00:00Z" })).toBe("off"); expect(tone({ starts_at: "2026-07-01T00:00:00Z" })).toBe("wait"); });
});

describe("validation", () => {
  const id = crypto.randomUUID();
  const contact = { full_name: "Amna", phone: "0300 1234567", message: "Is this available?" };
  it("needs a phone number but not an email", () => {
    expect(contactSchema.parse(contact)).toMatchObject({ email: null, phone: "+923001234567", artwork_id: null });
    expect(contactSchema.parse({ ...contact, email: " Amna@Example.com " }).email).toBe("amna@example.com");
    for (const bad of [{ phone: "" }, { phone: undefined }, { email: "nope" }, { message: "hi" }]) expect(contactSchema.safeParse({ ...contact, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
  it("drops unknown fields", () => expect(contactSchema.parse({ ...contact, status: "closed", admin_note: "x" })).not.toHaveProperty("status"));
  it("checks a custom request", () => {
    const request = { idempotency_key: id, full_name: "Amna", phone: "03001234567", artwork_type: "Oil painting", description: "Our old house in Murree" };
    expect(commissionSchema.parse(request)).toMatchObject({ budget: "", needed_by: "", email: null, artwork_id: null });
    for (const bad of [{ budget: "free" }, { needed_by: "2020-01-01" }, { artwork_type: "Sculpture" }, { idempotency_key: "1" }]) expect(commissionSchema.safeParse({ ...request, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
  it("checks an order and ignores a price sent by the browser", () => {
    const order = { idempotency_key: id, artwork_id: id, full_name: "Amna", phone: "03001234567", city: "Lahore", address: "House 1, Street 2, Gulberg", expected_total: "50300", coupon: "welcome10" };
    expect(checkoutSchema.parse(order)).toMatchObject({ quantity: 1, coupon: "WELCOME10", self_pickup: false, expected_total: 50300 });
    expect(checkoutSchema.parse({ ...order, unit_price: 1, total: 1 })).not.toHaveProperty("unit_price");
    expect(checkoutSchema.safeParse({ ...order, address: "" }).success).toBe(false);
    expect(checkoutSchema.parse({ ...order, address: "", city: "", self_pickup: "true" })).toMatchObject({ self_pickup: true, city: "Studio" });
    for (const quantity of [0, -1, 1.5, 21]) expect(checkoutSchema.safeParse({ ...order, quantity }).success, String(quantity)).toBe(false);
  });
  it("needs both the number and the phone to track an order", () => {
    expect(trackSchema.parse({ order_number: " ord-260214-7kq2mx ", phone: "03001234567" })).toEqual({ order_number: "ORD-260214-7KQ2MX", phone: "+923001234567" });
    expect(trackSchema.safeParse({ order_number: "ORD-260214-7KQ2MX", phone: "" }).success).toBe(false);
  });
  it("needs matching passwords", () => expect(resetSchema.safeParse({ password: "abcdefgh12", confirm: "abcdefgh13" }).success).toBe(false));
  it("refuses unsafe settings", () => {
    const announcement = settingsSchema.shape.announcement, instagram = settingsSchema.shape.contact.shape.instagram;
    expect(announcement.safeParse({ enabled: true, text: "Hi", href: "/shop" }).success).toBe(true);
    for (const href of ["//evil.example", "/\\evil.example", "javascript:alert(1)"]) expect(announcement.safeParse({ enabled: true, text: "Hi", href }).success, href).toBe(false);
    expect(instagram.safeParse("https://www.instagram.com/x").success).toBe(true);
    for (const url of ["https://evil.example/instagram.com", "http://instagram.com/x", "https://notinstagram.com/x"]) expect(instagram.safeParse(url).success, url).toBe(false);
  });
  it("will not publish an artwork without an image, or with a sale price above the price", () => {
    const art = { title: "T", slug: "t", description: "", price: "100", sale_price: "", stock_quantity: "1", on_hold: false, kind: "original", is_new_arrival: false, category_id: id, collection_ids: [], medium: "Oil", surface: "", width_cm: "10", height_cm: "10", is_framed: false, is_featured: false, is_published: false, is_demo: false, images: [] };
    expect(artworkSchema.parse(art)).toMatchObject({ price: 100, sale_price: null, sku: null });
    expect(artworkSchema.safeParse({ ...art, is_published: true }).success).toBe(false);
    expect(artworkSchema.safeParse({ ...art, sale_price: "100" }).success).toBe(false);
    expect(artworkSchema.safeParse({ ...art, images: [{ storage_path: "../secret", alt: "", width: 1, height: 1 }] }).success).toBe(false);
  });
});

describe("demonstration catalogue", () => {
  const manifest = JSON.parse(readFileSync("seed/manifest.json", "utf8")) as Manifest;
  const known = (list: { slug: string }[], slug: string) => list.some((i) => i.slug === slug);
  it("has at least 30 unique artworks", () => { expect(artworks.length).toBeGreaterThanOrEqual(30); expect(new Set(artworks.map((a) => a.slug)).size).toBe(artworks.length); expect(new Set(artworks.map((a) => a.title)).size).toBe(artworks.length); });
  it("orders every artwork exactly once", () => expect([...hangingOrder].sort()).toEqual(artworks.map((a) => a.slug).sort()));
  it("only refers to things that exist", () => {
    for (const a of artworks) { expect(known(categories, a.category), a.slug).toBe(true); for (const c of a.collections) expect(known(collections, c), a.slug).toBe(true); }
    for (const c of [...categories, ...collections]) expect(known(artworks, c.cover), c.slug).toBe(true);
  });
  it("has a licensed local file for every image", () => {
    for (const key of [...artworks.map((a) => `artworks/${a.slug}`), ...galleryImages.map((g) => `gallery/${g.key}`)]) { expect(manifest[key]?.license, key).toBe("CC0 1.0"); for (const f of manifest[key]!.files) expect(existsSync(`seed/images/${f.file}`), f.file).toBe(true); }
  });
  it("has offers that make sense", () => {
    for (const slug of [...newArrivals, ...Object.keys(salePrices), ...Object.keys(editions)]) expect(known(artworks, slug), slug).toBe(true);
    for (const [slug, price] of Object.entries(salePrices)) expect(price).toBeLessThan(artworks.find((a) => a.slug === slug)!.price);
    for (const d of discounts) if (d.target) expect(known(d.scope === "category" ? categories : collections, d.target), d.name).toBe(true);
    for (const b of banners) expect(manifest[`gallery/${b.image}`], b.heading).toBeTruthy();
    for (const c of coupons) expect(resourceSchemas.coupons.safeParse({ ...c, is_active: true }).error?.issues ?? []).toEqual([]);
  });
});
