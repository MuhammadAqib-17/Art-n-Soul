import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { envContact } from "@/config/brand";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { settingsSchema } from "@/validations";
import type { z } from "zod";
import { publicClient } from "./public-client";

export const SETTINGS_TAG = "settings";
export type SiteSettings = z.infer<typeof settingsSchema>;

export const defaultSettings: SiteSettings = {
  announcement: { enabled: false, text: "", href: "" },
  contact: { whatsapp: "", email: "", instagram: "", tiktok: "", facebook: "", location: "" },
  content: { hero_heading: "", hero_text: "", about_text: "", commissions_open: true },
  custom_cta: { heading: "", text: "", button: "" },
  delivery: { default_charge: 350, free_from: null, estimate: "", pickup_enabled: false, pickup_address: "", reservation_hours: 48, low_stock: 1, couriers: [] },
  policies: { shipping: "", returns: "" },
  seo: { title: "", description: "" },
  email: { admin: true, customer: true },
};

export function mergeSettings(rows: { key: string; value: unknown }[]): SiteSettings {
  const merged = structuredClone(defaultSettings);
  for (const key of Object.keys(merged) as (keyof SiteSettings)[]) {
    const value = rows.find((row) => row.key === key)?.value;
    const parsed = settingsSchema.shape[key].safeParse({ ...merged[key], ...(value && typeof value === "object" ? value : {}) });
    if (parsed.success) Object.assign(merged[key], parsed.data);
  }
  return merged;
}

const readSettings = unstable_cache(async () => {
  const { data } = await publicClient().from("website_settings").select("key, value").throwOnError();
  return data;
}, ["settings"], { tags: [SETTINGS_TAG], revalidate: 60 });

/** Dashboard settings on top of environment defaults: a blank dashboard field means "use the environment". */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const rows = isSupabaseConfigured ? await readSettings().catch(() => []) : [];
  const settings = mergeSettings(rows);
  for (const key of Object.keys(envContact) as (keyof typeof envContact)[]) settings.contact[key] ||= envContact[key];
  return settings;
});
