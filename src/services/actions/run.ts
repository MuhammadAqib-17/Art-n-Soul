import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/validations";

/*
 * Every dashboard action checks the role on the server, then works through the
 * signed-in person's own client, so Row Level Security checks it a second time.
 */
export type Db = Awaited<ReturnType<typeof createClient>>;

/** Errors raised by the database functions (migration 3). */
const raised: Record<string, string> = {
  BAD_TRANSITION: "That step is not possible from the current status. Refresh the page to see where it is now.",
  REASON_REQUIRED: "Give a reason for cancelling.",
  PRICE_REQUIRED: "Save the agreed price first.",
  HAS_ORDER: "This request already has an order. Cancel the order first.",
  ALREADY_CONVERTED: "This request already has an order.",
  OUT_OF_STOCK: "There are not enough pieces left.",
  OWN_ROLE: "You cannot change your own access. Ask another administrator.",
  NOT_FOUND: "That item no longer exists. Refresh the page.",
};

async function attempt<T>(work: (db: Db) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await work(await createClient());
  } catch (error) {
    const pg = error as Partial<PostgrestError>;
    const known = Object.keys(raised).find((code) => pg.message?.includes(code));
    if (known) return { ok: false, message: raised[known]! };
    if (pg.code === "23505") {
      const field = ["sku", "code", "city"].find((f) => pg.message?.includes(f)) ?? "slug";
      return { ok: false, message: "Another item already uses that.", errors: { [field]: "Already in use. Choose a different one." } };
    }
    if (pg.code === "23503") return { ok: false, message: "This is still in use by other items, so it cannot be changed or deleted." };
    if (pg.code === "23514") return { ok: false, message: pg.message?.includes("reserved_within_stock") ? "Some of these pieces are promised to open orders, so stock cannot go below that." : "The database refused those values. Please check them." };
    if (pg.code === "42501") return { ok: false, message: "The database refused this change. Your account may not have permission." };
    console.error("[admin]", pg.code ?? "", pg.message ?? error);
    return { ok: false, message: "The change could not be saved. Please try again." };
  }
}
/** Orders, requests, enquiries, customers, artworks and stock. */
export async function runStaff<T = undefined>(work: (db: Db) => Promise<ActionResult<T>>) { await requireStaff(); return attempt(work); }
/** Everything else in the dashboard. */
export async function run<T = undefined>(work: (db: Db) => Promise<ActionResult<T>>) { await requireAdmin(); return attempt(work); }

export const check = <T extends { error: unknown }>(result: T) => { if (result.error) throw result.error; return result; };
/** Row Level Security hides rows rather than erroring, so an empty result means nothing changed. */
export const gone = { ok: false, message: "That item no longer exists. Refresh the page." } as const;
