/**
 * The only place brand identity is read. Values come from the environment, so
 * renaming the store never means editing a component. NEXT_PUBLIC_ variables
 * must be referenced by their full name for Next.js to inline them.
 */
const text = (value: string | undefined, fallback = "") => value?.trim() || fallback;

/** On Vercel, a missing address or one copied from a computer gives way to the published one. */
const PUBLISHED_URL = "https://art-n-soul-ruby.vercel.app";
const askedUrl = text(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000");
const siteUrl = process.env.NEXT_PUBLIC_VERCEL_ENV && /^https?:\/\/(localhost|127\.0\.0\.1)\b/.test(askedUrl) ? PUBLISHED_URL : askedUrl;

export const brand = {
  name: text(process.env.NEXT_PUBLIC_BRAND_NAME, "Art n Soul"),
  tagline: text(process.env.NEXT_PUBLIC_BRAND_TAGLINE),
  logoUrl: text(process.env.NEXT_PUBLIC_LOGO_URL),
  currency: text(process.env.NEXT_PUBLIC_CURRENCY, "PKR"),
  siteUrl: siteUrl.replace(/\/+$/, ""),
} as const;

export type Picture = { src: string; width: number; height: number };
const file = (name: string, width: number, height: number): Picture => ({ src: `/brand/${name}.png`, width, height });
/** NEXT_PUBLIC_LOGO_URL, when it is filled in, takes the place of every logo on the website. */
const logo = (name: string, width: number, height: number): Picture => (brand.logoUrl ? { src: brand.logoUrl, width: 180, height: 48 } : file(name, width, height));

/**
 * The logo files in public/brand, with their real sizes so nothing is ever stretched.
 * `light` is for ivory, cream and white. `dark` is for forest green.
 */
export const logos = {
  light: { main: logo("logo-light", 900, 381), compact: logo("logo-compact-light", 800, 233), mark: logo("mark-light", 310, 310), full: logo("logo-full-light", 1396, 554) },
  dark: { main: logo("logo-dark", 900, 381), compact: logo("logo-compact-dark", 800, 233), mark: logo("mark-dark", 310, 310), full: logo("logo-full-dark", 1396, 554) },
  email: logo("logo-email", 400, 169),
  /** The picture shown when a page without its own picture is shared. */
  share: file("share", 1200, 630),
  app: { small: file("app-192", 192, 192), large: file("app-512", 512, 512), maskable: file("app-512-maskable", 512, 512) },
} as const;
/** A full address, for places outside the website such as emails and search engines. */
export const absolute = (path: string) => (path.startsWith("/") ? `${brand.siteUrl}${path}` : path);

/** Defaults for contact details. Admin > Settings may override them (see services/settings). */
export const envContact = {
  whatsapp: text(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER),
  email: text(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  instagram: text(process.env.NEXT_PUBLIC_INSTAGRAM_URL),
  tiktok: text(process.env.NEXT_PUBLIC_TIKTOK_URL),
  facebook: text(process.env.NEXT_PUBLIC_FACEBOOK_URL),
  location: text(process.env.NEXT_PUBLIC_BUSINESS_LOCATION),
};
