/**
 * The only place brand identity is read. Values come from the environment, so
 * renaming the store never means editing a component. NEXT_PUBLIC_ variables
 * must be referenced by their full name for Next.js to inline them.
 */
const text = (value: string | undefined, fallback = "") => value?.trim() || fallback;

export const brand = {
  name: text(process.env.NEXT_PUBLIC_BRAND_NAME, "Art Store"),
  tagline: text(process.env.NEXT_PUBLIC_BRAND_TAGLINE),
  logoUrl: text(process.env.NEXT_PUBLIC_LOGO_URL),
  currency: text(process.env.NEXT_PUBLIC_CURRENCY, "PKR"),
  siteUrl: text(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000").replace(/\/+$/, ""),
} as const;

/** Defaults for contact details. Admin > Settings may override them (see services/settings). */
export const envContact = {
  whatsapp: text(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER),
  email: text(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  instagram: text(process.env.NEXT_PUBLIC_INSTAGRAM_URL),
  tiktok: text(process.env.NEXT_PUBLIC_TIKTOK_URL),
  facebook: text(process.env.NEXT_PUBLIC_FACEBOOK_URL),
  location: text(process.env.NEXT_PUBLIC_BUSINESS_LOCATION),
};
