import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { showMockProducts } from "@/config/data-source";
import { faqGroups } from "@/content/faq";
import { publicClient } from "./public-client";

export const CONTENT_TAG = "content";
const cached = { tags: [CONTENT_TAG], revalidate: 60 };

export const sectionLabels = {
  new_arrivals: "New arrivals", categories: "Shop by category", collections: "Featured collections", promo: "Promotional banners", featured: "Featured artwork", offers: "Special offers",
  custom: "Custom artwork and how it works", artist: "About the artist", gallery: "Studio gallery", services: "Services", closeup: "Close-up banner", social: "Social media", contact: "Contact and WhatsApp",
} as const;
export type SectionKey = keyof typeof sectionLabels;
export type Section = { key: SectionKey; heading: string; body: string };

const usual = (): Section[] => (Object.keys(sectionLabels) as SectionKey[]).map((key) => ({ key, heading: "", body: "" }));
const readSections = cache(unstable_cache(async (): Promise<Section[]> => {
  const { data } = await publicClient().from("homepage_sections").select("key, heading, body, position, is_visible").order("position").throwOnError();
  const known = data.filter((s): s is typeof s & { key: SectionKey } => s.key in sectionLabels);
  if (!known.length) return usual();
  return known.filter((s) => s.is_visible).map(({ key, heading, body }) => ({ key, heading, body }));
}, ["sections"], cached));
/** Visible homepage sections in the order chosen in the dashboard. Sample pages can be shown before Supabase is ready. */
export const getSections = async () => (showMockProducts ? readSections().catch(usual) : readSections());

/** Answers written in the dashboard; until there are any, the built-in ones. */
export const getFaqs = cache(async (): Promise<{ title: string; items: { q: string; a: string }[] }[]> => {
  const rows = await readFaqs().catch(() => []);
  if (!rows.length) return faqGroups;
  const groups = new Map<string, { q: string; a: string }[]>();
  for (const f of rows) groups.set(f.topic, [...(groups.get(f.topic) ?? []), { q: f.question, a: f.answer }]);
  return [...groups].map(([title, items]) => ({ title, items }));
});
const readFaqs = unstable_cache(async () => (await publicClient().from("faqs").select("topic, question, answer").eq("is_published", true).order("position").throwOnError()).data, ["faqs"], cached);
