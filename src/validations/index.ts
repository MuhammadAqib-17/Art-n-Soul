import { z } from "zod";
import { brand } from "@/config/brand";

/** Shared by the browser forms and the server. The server always validates again. */
export const availabilityValues = ["available", "reserved", "sold"] as const;
export const enquiryStatuses = ["new", "in_progress", "closed"] as const;
export const gallerySections = ["artist", "studio", "process", "commission"] as const;

const optionalText = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`).nullish().transform((v) => v ?? "");
const name = z.string().trim().min(2, "Enter your name").max(120, "Use 120 characters or fewer");
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter an email address like name@example.com"));
const optionalEmail = z.union([z.literal("").transform(() => null), email]).nullish().transform((v) => v ?? null);

/**
 * Turns the ways people write a phone number into one international form:
 * 0300 1234567, 3001234567, 0092300..., 92300... and +92 300... all become +923001234567.
 * Returns null when it cannot be a real number.
 */
export function normalizePhone(value: string): string | null {
  const raw = value.trim();
  if (!/^\+?[\d\s().-]{7,24}$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, "");
  const international = raw.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!international) {
    if (/^03\d{9}$/.test(digits)) digits = `92${digits.slice(1)}`;
    else if (/^3\d{9}$/.test(digits)) digits = `92${digits}`;
    else if (!/^923\d{9}$/.test(digits)) return null;
  }
  // "+92 0300..." is a common slip.
  digits = digits.replace(/^920(?=3\d{9}$)/, "92");
  if (digits.startsWith("92") && !/^92(3\d{9}|[2-9]\d{8,9})$/.test(digits)) return null;
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}
const phone = z.string("Enter your phone or WhatsApp number").trim().min(1, "Enter your phone or WhatsApp number").transform((value, ctx) => {
  const normal = normalizePhone(value);
  if (normal) return normal;
  ctx.addIssue({ code: "custom", message: "Enter a valid number, like 0300 1234567. Outside Pakistan, start with + and the country code." });
  return z.NEVER;
});
const optionalPhone = z.union([z.literal("").transform(() => null), phone]).nullish().transform((v) => v ?? null);
const newPassword = z.string().min(10, "Use at least 10 characters").max(72, "Use 72 characters or fewer")
  .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), "Include at least one letter and one number");

export const contactSchema = z.object({
  full_name: name,
  phone,
  email: optionalEmail,
  subject: z.string().trim().max(160).optional().default(""),
  message: z.string().trim().min(10, "Write at least 10 characters").max(4000, "Use 4,000 characters or fewer"),
  artwork_id: z.uuid().optional().nullable().default(null),
});

export const artworkTypes = [
  "Portrait from a photograph", "Oil painting", "Acrylic painting", "Abstract painting", "Landscape painting",
  "Pencil sketch", "Charcoal or pastel drawing", "Personalised gift", "Something else",
] as const;
const c = brand.currency;
export const budgetRanges = [`Under ${c} 25,000`, `${c} 25,000 to 50,000`, `${c} 50,000 to 100,000`, `${c} 100,000 to 200,000`, `Over ${c} 200,000`, "Not sure yet"];

export const commissionSchema = z.object({
  idempotency_key: z.uuid(),
  full_name: name,
  phone,
  email: optionalEmail,
  artwork_type: z.enum(artworkTypes, "Choose the type of artwork"),
  description: z.string().trim().min(10, "Write at least 10 characters so the artist has something to work from").max(4000, "Use 4,000 characters or fewer"),
  dimensions: optionalText(120),
  medium: optionalText(80),
  budget: z.union([z.literal(""), z.enum(budgetRanges, "Choose a budget range")]).optional().default(""),
  needed_by: z.union([z.literal(""), z.iso.date("Choose a date")]).optional().default("").refine((v) => !v || v >= new Date().toISOString().slice(0, 10), "Choose a date in the future"),
  artwork_id: z.uuid().nullish().transform((v) => v ?? null),
});

const delivery = {
  full_name: name,
  phone,
  email: optionalEmail,
  city: z.string().trim().min(2, "Enter your city").max(80),
  address: z.string().trim().min(8, "Enter the full address: house, street and area").max(400),
  postal_code: optionalText(12),
  delivery_instructions: optionalText(500),
};
const flag = z.union([z.boolean(), z.literal("true").transform(() => true), z.literal(["false", ""]).transform(() => false)]).optional().default(false);
export const quoteSchema = z.object({
  artwork_id: z.uuid(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  city: optionalText(80),
  self_pickup: flag,
  coupon: optionalText(24).transform((v) => v.toUpperCase()),
  phone: z.string().optional().default("").transform(normalizePhone),
});
const checkoutBase = z.object({
  ...delivery,
  customer_note: optionalText(1000),
  idempotency_key: z.uuid(),
  artwork_id: z.uuid(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  self_pickup: flag,
  coupon: optionalText(24).transform((v) => v.toUpperCase()),
  /** What the customer saw. The server refuses the order if the real total differs. */
  expected_total: z.coerce.number().int().min(0),
});
/** Somebody collecting the piece does not need to give a street address. */
export const checkoutSchema = z.preprocess(
  (value) => (value && typeof value === "object" && ["true", true].includes((value as { self_pickup?: string | boolean }).self_pickup ?? "") ? { ...value, address: "Collecting from the studio", city: (value as { city?: string }).city || "Studio" } : value),
  checkoutBase,
);
export const convertSchema = z.object({ ...delivery, delivery_charge: z.coerce.number("Enter the delivery charge").int().min(0).max(1_000_000) });
export const orderDetailsSchema = z.object({
  ...delivery,
  address: z.string().trim().min(2).max(400),
  delivery_charge: z.coerce.number("Enter the delivery charge").int().min(0).max(1_000_000),
  courier_name: optionalText(80), tracking_number: optionalText(80), delivery_estimate: optionalText(120),
  tracking_url: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Enter a full link starting with https://" })]).optional().default(""),
});
export const requestDetailsSchema = z.object({
  agreed_price: z.union([z.literal("").transform(() => null), z.coerce.number("Enter a price").int().positive("Enter a price").max(100_000_000)]),
  delivery_charge: z.union([z.literal("").transform(() => null), z.coerce.number("Enter a number").int().min(0).max(1_000_000)]),
  estimated_completion: z.union([z.literal("").transform(() => null), z.iso.date()]),
});
export const trackSchema = z.object({ order_number: z.string().trim().toUpperCase().regex(/^(ORD|REQ)-\d{6}-[0-9A-Z]{6}$/, "Enter the number exactly as you received it, like ORD-260214-7KQ2MX"), phone });
export const addressSchema = z.object({ label: z.string().trim().min(1, "Give it a name, like Home").max(40), full_name: name, phone, city: delivery.city, address: delivery.address, postal_code: optionalText(12) });
export const noteSchema = z.object({ entity: z.enum(["order", "request", "customer"]), entity_id: z.uuid(), body: z.string().trim().min(1, "Write a note").max(4000) });

export const orderStatuses = ["pending_confirmation", "confirmed", "processing", "ready_to_dispatch", "dispatched", "delivered", "cancelled", "returned", "failed_delivery"] as const;
export const paymentStatuses = ["unpaid", "collected", "refunded"] as const;
export const requestStatuses = ["new", "contacted", "confirmed", "in_progress", "artwork_ready", "completed", "cancelled"] as const;

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(200) });
export const signupSchema = z.object({ full_name: name, email, password: newPassword });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "The two passwords do not match" });
export const profileSchema = z.object({ full_name: name, phone: optionalPhone, city: z.string().trim().max(80).transform((v) => v || null) });

const slug = z.string().trim().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");
const slugKey = z.string().trim().regex(/^[a-z_]{2,40}$/, "Use lowercase letters and underscores");
const storagePath = z.string().max(300).regex(/^[\w][\w./-]*$/).refine((v) => !v.includes(".."));
const dimension = z.coerce.number("Enter a number").positive("Must be more than 0").max(2000, "Must be 2000 cm or less");

export const artworkSchema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(140),
  slug,
  sku: optionalText(40).transform((v) => v || null),
  short_description: optionalText(200),
  description: z.string().trim().max(6000),
  price: z.coerce.number("Enter a price").int("Use a whole number").min(0).max(100_000_000),
  sale_price: z.union([z.literal("").transform(() => null), z.coerce.number("Enter a price").int("Use a whole number").min(0)]).nullish().transform((v) => v ?? null),
  stock_quantity: z.coerce.number("Enter a number").int("Use a whole number").min(0).max(10_000),
  on_hold: z.boolean(),
  kind: z.enum(["original", "reproduction"]),
  frame_details: optionalText(160),
  is_new_arrival: z.boolean(),
  seo_title: optionalText(70),
  seo_description: optionalText(200),
  category_id: z.uuid("Choose a category"),
  collection_ids: z.array(z.uuid()).max(50),
  medium: z.string().trim().min(1, "Enter the medium, for example Oil").max(80),
  surface: z.string().trim().max(80),
  width_cm: dimension,
  height_cm: dimension,
  is_framed: z.boolean(),
  is_featured: z.boolean(),
  is_published: z.boolean(),
  is_demo: z.boolean(),
  images: z.array(z.object({
    id: z.uuid().optional(),
    storage_path: storagePath,
    alt: z.string().trim().max(300),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  })).max(12, "Use 12 images or fewer"),
}).refine((v) => !v.is_published || v.images.length > 0, { path: ["images"], error: "Add at least one image before publishing", when: ({ value }) => Array.isArray((value as { images?: unknown } | undefined)?.images) })
  .refine((v) => v.sale_price === null || v.sale_price < v.price, { path: ["sale_price"], error: "The discounted price must be lower than the original price" });

const taxonomy = {
  name: z.string().trim().min(1, "Enter a name").max(80),
  slug,
  description: z.string().trim().max(2000),
  image_path: storagePath.nullable(),
  position: z.coerce.number("Enter a number").int().min(0).max(9999),
  is_published: z.boolean(),
};
export const categorySchema = z.object(taxonomy);
export const collectionSchema = z.object({ ...taxonomy, subtitle: z.string().trim().max(160), is_featured: z.boolean() });

export const galleryImageSchema = z.object({
  section: z.enum(gallerySections),
  storage_path: storagePath,
  alt: z.string().trim().min(3, "Describe the photograph").max(300),
  caption: z.string().trim().max(160),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  position: z.coerce.number("Enter a number").int().min(0).max(9999),
  is_published: z.boolean(),
});

const link = (host: RegExp, example: string) =>
  z.union([z.literal(""), z.url({ protocol: /^https$/, hostname: host, error: `Enter a full link, like ${example}` })]);
export const settingsSchema = z.object({
  announcement: z.object({
    enabled: z.boolean(),
    text: z.string().trim().max(140, "Use 140 characters or fewer"),
    href: z.union([z.literal(""), z.string().trim().regex(/^\/(?![/\\])[^\s]*$/, "Use a page on this site, like /shop")]),
  }),
  contact: z.object({
    whatsapp: z.string().trim().transform((v) => v.replace(/[\s()+-]/g, "")).pipe(z.union([z.literal(""), z.string().regex(/^[1-9]\d{8,14}$/, "Use the international format, like 923001234567")])),
    email: z.union([z.literal(""), email]),
    instagram: link(/(^|\.)instagram\.com$/, "https://instagram.com/yourname"),
    tiktok: link(/(^|\.)tiktok\.com$/, "https://tiktok.com/@yourname"),
    facebook: link(/(^|\.)facebook\.com$/, "https://facebook.com/yourpage"),
    location: z.string().trim().max(160),
  }),
  content: z.object({
    hero_heading: z.string().trim().max(80, "Use 80 characters or fewer"),
    hero_text: z.string().trim().max(240, "Use 240 characters or fewer"),
    about_text: z.string().trim().max(4000),
    commissions_open: z.boolean(),
  }),
  custom_cta: z.object({ heading: optionalText(80), text: optionalText(240), button: optionalText(40) }),
  delivery: z.object({
    default_charge: z.coerce.number("Enter a number").int().min(0).max(1_000_000),
    free_from: z.union([z.literal("").transform(() => null), z.coerce.number("Enter a number").int().min(1)]).nullable(),
    estimate: optionalText(120),
    pickup_enabled: z.boolean(),
    pickup_address: optionalText(300),
    reservation_hours: z.coerce.number("Enter a number").int().min(1, "At least 1 hour").max(720),
    low_stock: z.coerce.number("Enter a number").int().min(0).max(1000),
    couriers: z.union([z.array(z.string().trim().max(80)), z.string().transform((v) => v.split(/[\n,]/).map((c) => c.trim()).filter(Boolean))]).transform((v) => v.slice(0, 20)),
  }),
  policies: z.object({ shipping: optionalText(12000), returns: optionalText(12000) }),
  seo: z.object({ title: optionalText(70), description: optionalText(200) }),
  email: z.object({ admin: z.boolean(), customer: z.boolean() }),
});

const day = z.union([z.literal("").transform(() => null), z.iso.datetime({ offset: true, local: true }).transform((v) => new Date(v).toISOString())]).nullish().transform((v) => v ?? null);
const wholeOrNull = (min: number) => z.union([z.literal("").transform(() => null), z.coerce.number("Enter a number").int("Use a whole number").min(min)]).nullish().transform((v) => v ?? null);
const position = z.coerce.number("Enter a number").int().min(0).max(9999);
const idOrNull = z.union([z.literal("").transform(() => null), z.uuid()]).nullish().transform((v) => v ?? null);
const dates = { check: (v: { starts_at: string | null; ends_at: string | null }) => !v.starts_at || !v.ends_at || v.starts_at < v.ends_at, params: { path: ["ends_at"], error: "The end must be after the start" } };
const offerValue = { check: (v: { kind: string; value: number }) => v.kind === "free_delivery" || (v.kind === "percentage" ? v.value >= 1 && v.value <= 90 : v.value >= 1), params: { path: ["value"], error: "Enter 1 to 90 for a percentage, or an amount above 0" } };
const offerKinds = ["percentage", "amount", "free_delivery"] as const;

/** Simple dashboard lists that share one editor and one save action. */
export const resourceSchemas = {
  discounts: z.object({
    name: z.string().trim().min(1, "Enter a name").max(80), badge: optionalText(24), kind: z.enum(offerKinds), value: z.coerce.number("Enter a number").int("Use a whole number").min(0).default(0),
    scope: z.enum(["store", "category", "collection", "artwork"]), category_id: idOrNull, collection_id: idOrNull, artwork_id: idOrNull,
    min_order: z.coerce.number("Enter a number").int().min(0).default(0), starts_at: day, ends_at: day, is_active: z.boolean(),
  }).refine(dates.check, dates.params).refine(offerValue.check, offerValue.params)
    .refine((v) => v.scope === "store" || v[`${v.scope}_id`], { path: ["scope"], error: "Choose which one it applies to below" })
    .refine((v) => v.kind !== "free_delivery" || v.scope === "store", { path: ["scope"], error: "Free delivery applies to the whole store" }),
  coupons: z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,24}$/, "Use 3 to 24 letters, numbers or hyphens"), description: optionalText(160), kind: z.enum(offerKinds),
    value: z.coerce.number("Enter a number").int("Use a whole number").min(0).default(0), min_order: z.coerce.number("Enter a number").int().min(0).default(0), max_discount: wholeOrNull(1),
    usage_limit: wholeOrNull(1), per_customer_limit: wholeOrNull(1), combines: z.boolean(), starts_at: day, ends_at: day, is_active: z.boolean(),
  }).refine(dates.check, dates.params).refine(offerValue.check, offerValue.params),
  banners: z.object({
    placement: z.enum(["hero", "promo", "offers"]), heading: z.string().trim().min(1, "Enter a heading").max(80), body: optionalText(240), cta_label: optionalText(40),
    cta_href: z.union([z.literal(""), z.string().trim().regex(/^(\/(?![/\\])\S*|https:\/\/\S+)$/, "Use a page on this site, like /offers, or a full https:// link")]).optional().default(""),
    image_path: storagePath.nullable(), mobile_image_path: storagePath.nullable(), alt: optionalText(300), position, starts_at: day, ends_at: day, is_active: z.boolean(),
  }).refine(dates.check, dates.params).refine((v) => !v.cta_label || v.cta_href, { path: ["cta_href"], error: "Say where the button leads" }),
  faqs: z.object({ topic: z.string().trim().min(1, "Enter a topic").max(60), question: z.string().trim().min(3, "Enter the question").max(200), answer: z.string().trim().min(3, "Enter the answer").max(2000), position, is_published: z.boolean() }),
  delivery_zones: z.object({ name: z.string().trim().min(1, "Enter a name").max(80), charge: z.coerce.number("Enter a number").int().min(0).max(1_000_000), estimate: optionalText(120), position, is_active: z.boolean() }),
  delivery_rates: z.object({ zone_id: z.uuid("Choose a zone"), city: z.string().trim().min(2, "Enter a city").max(80), charge: wholeOrNull(0) }),
  message_templates: z.object({ key: slugKey, label: z.string().trim().min(1, "Enter a name").max(60), used_for: z.enum(["order", "request", "customer"]), body: z.string().trim().min(1, "Write the message").max(1500), position }),
  homepage_sections: z.object({ heading: optionalText(100), body: optionalText(400), position, is_visible: z.boolean() }),
} as const;
export type ResourceKind = keyof typeof resourceSchemas;

export type FieldErrors = Record<string, string>;

/** First message per field, keyed by dotted path. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) out[issue.path.join(".") || "form"] ??= issue.message;
  return out;
}

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; message: string; errors?: FieldErrors };

export const invalid = (error: z.ZodError): { ok: false; message: string; errors: FieldErrors } =>
  ({ ok: false, message: "Please check the highlighted fields.", errors: fieldErrors(error) });
