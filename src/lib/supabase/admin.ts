import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { supabaseEnv, SupabaseNotConfiguredError } from "./env";

/**
 * Bypasses Row Level Security. Allowed uses, and nothing else:
 *  - storing a validated, rate-limited public order, custom request or enquiry
 *  - showing a guest the one order whose secret tracking link they hold
 *  - checking a coupon code somebody typed
 *  - sending emails and push notifications, and logging them
 *  - the shared rate limiter and housekeeping
 * Everything else a signed-in person does goes through ./server instead.
 */
export function createPrivilegedClient() {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secret) throw new SupabaseNotConfiguredError(["SUPABASE_SECRET_KEY is missing"]);
  return createClient<Database>(supabaseEnv().url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export const COMMISSION_BUCKET = process.env.SUPABASE_COMMISSION_BUCKET?.trim() || "commission-references";
