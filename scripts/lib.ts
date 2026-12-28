import path from "node:path";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

export const root = path.resolve(import.meta.dirname, "..");
config({ path: [path.join(root, ".env.local"), path.join(root, ".env")], quiet: true });

export function env(name: string) {
  const value = process.env[name]?.trim();
  if (!value) stop(`${name} is empty. Add it to .env (SUPABASE_SETUP.md, steps 2 and 3).`);
  return value;
}
export function stop(message: string): never {
  console.error(`\n  ✗ ${message}\n`);
  process.exit(1);
}
export const bucket = () => process.env.NEXT_PUBLIC_SUPABASE_ARTWORK_BUCKET?.trim() || "artwork-images";
export const mediaBucket = () => process.env.NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET?.trim() || "website-media";
export const commissionBucket = () => process.env.SUPABASE_COMMISSION_BUCKET?.trim() || "commission-references";

const auth = { persistSession: false, autoRefreshToken: false };
/** Full access. For setup scripts run by the owner on their own computer only. */
export const secretClient = () => createClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth });
export const publicClient = () => createClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), { auth });

/** Unwraps a Supabase result or stops with an explanation. */
export function must<T>(what: string, result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) {
    const missing = result.error.code === "PGRST205" || result.error.code === "42P01";
    stop(`${what}: ${result.error.message}${missing ? "\n    The tables do not exist yet. Run the SQL first (SUPABASE_SETUP.md, step 4)." : ""}`);
  }
  return result.data as NonNullable<T>;
}

export async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item); }));
}
