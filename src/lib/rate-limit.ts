import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createPrivilegedClient } from "./supabase/admin";

const memory = new Map<string, { hits: number; resetsAt: number }>();

function memoryLimit(key: string, limit: number, seconds: number) {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.resetsAt < now) memory.delete(k);
  const entry = memory.get(key);
  if (!entry || entry.resetsAt < now) {
    memory.set(key, { hits: 1, resetsAt: now + seconds * 1000 });
    return true;
  }
  return ++entry.hits <= limit;
}

/**
 * True while the visitor is within the limit. Counted in the database so it holds
 * across server instances, with an in-memory fallback if that is unreachable.
 * The address is hashed: raw IPs are never stored.
 */
export async function withinRateLimit(action: string, limit: number, seconds: number, identity?: string, perVisitor = false) {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const key = `${action}:${createHash("sha256").update(identity ? `${identity.toLowerCase()}${perVisitor ? ip : ""}` : ip).digest("hex").slice(0, 32)}`;
  try {
    const { data, error } = await createPrivilegedClient().rpc("check_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: seconds });
    if (!error && typeof data === "boolean") return data;
  } catch {
    // Fall through to the in-memory limiter.
  }
  return memoryLimit(key, limit, seconds);
}
