import "server-only";
import { unstable_rethrow } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { showMockProducts } from "@/config/data-source";
import type { Database } from "@/types/database";
import { isSupabaseConfigured, supabaseEnv, SupabaseNotConfiguredError } from "@/lib/supabase/env";

/**
 * Cookie-less client for public catalogue pages. It always acts as an anonymous
 * visitor, so an administrator browsing the shop sees exactly what customers see.
 */
export function publicClient() {
  const { url, publishableKey } = supabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    // Catalogue lists are always live; the small shared lookups are cached by tag below.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export type LoadFailure = { ok: false; reason: "unconfigured" | "unavailable"; detail: string };
export type Loaded<T> = { ok: true; data: T } | LoadFailure;

/** Turns a failed query into something a page can render instead of crashing. */
export async function load<T>(query: () => Promise<T>): Promise<Loaded<T>> {
  if (!isSupabaseConfigured && !showMockProducts) return { ok: false, reason: "unconfigured", detail: new SupabaseNotConfiguredError().message };
  try {
    return { ok: true, data: await query() };
  } catch (error) {
    unstable_rethrow(error); // Next.js uses thrown signals to mark a page as dynamic.
    const detail = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error);
    console.error("[catalogue]", detail);
    return { ok: false, reason: "unavailable", detail };
  }
}
