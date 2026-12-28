import { brand } from "@/config/brand";

const money = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });
export const formatPrice = (value: number) => `${brand.currency} ${money.format(value)}`;

const cm = (value: number) => Number(value).toLocaleString("en", { maximumFractionDigits: 1 });
export const formatSize = (width: number, height: number) => `${cm(width)} × ${cm(height)} cm`;

export const formatMedium = (medium: string, surface: string) =>
  [medium, surface && surface.toLowerCase()].filter(Boolean).join(" on ");

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
export const formatDate = (value: string) => date.format(new Date(value));

const dateTime = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Karachi" });
export const formatDateTime = (value: string) => dateTime.format(new Date(value));

export const slugify = (value: string) =>
  value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

export function whatsappLink(number: string, message: string) {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export const artworkUrl = (slug: string) => `${brand.siteUrl}/artwork/${slug}`;

type Asked = { title: string; finalPrice: number; slug: string; widthCm: number; heightCm: number };
export function artworkEnquiryMessage(a: Asked) {
  return `Hello ${brand.name}, I would like to ask about "${a.title}" (${formatSize(a.widthCm, a.heightCm)}, ${formatPrice(a.finalPrice)}).\n${artworkUrl(a.slug)}`;
}
export const generalEnquiryMessage = `Hello ${brand.name}, I have a question about your artwork.`;
export const customArtMessage = (inspiredBy?: string) => `Hello ${brand.name}, I would like to ask about a custom artwork${inspiredBy ? ` inspired by "${inspiredBy}"` : ""}.`;

export const orderMessage = (number: string, title: string, total: number) => `Hello ${brand.name}, I am writing about my order ${number} ("${title}", ${formatPrice(total)}).`;
export const requestMessage = (reference: string) => `Hello ${brand.name}, I have sent a custom artwork request. The number is ${reference}.`;

/** Fills {placeholders} in a message template. Unknown or empty ones disappear along with their line if nothing is left. */
export function fillTemplate(body: string, values: Record<string, string | number | null | undefined>) {
  return body.split("\n").map((line) => {
    const filled = line.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
    return line.trim() && !filled.trim() ? null : filled;
  }).filter((line) => line !== null).join("\n").replace(/ {2,}/g, " ").trim();
}

/** Where a scheduled item stands today, for the dashboard lists. */
export function scheduleStatus({ is_active, starts_at, ends_at }: { is_active: boolean; starts_at: string | null; ends_at: string | null }, now = new Date()): { text: string; tone: "on" | "off" | "wait" } {
  if (!is_active) return { text: "Off", tone: "off" };
  if (ends_at && new Date(ends_at) <= now) return { text: "Ended", tone: "off" };
  if (starts_at && new Date(starts_at) > now) return { text: `From ${formatDate(starts_at)}`, tone: "wait" };
  return { text: ends_at ? `Running until ${formatDate(ends_at)}` : "Running", tone: "on" };
}
