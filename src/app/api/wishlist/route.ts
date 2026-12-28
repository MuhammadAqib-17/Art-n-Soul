import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, mutation } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const body = z.object({ ids: z.array(z.uuid()).min(1).max(100) });

/** Row Level Security limits every query here to the signed-in customer's own rows. */
export const POST = mutation(async (request) => {
  const user = await getUser();
  if (!user) return fail(401, "Sign in to save artwork to your account.");
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(422, "That artwork could not be saved.");
  const db = await createClient();
  // Works deleted since a guest saved them would break the insert, so keep only real ones.
  const { data: existing } = await db.from("artworks").select("id").in("id", parsed.data.ids).throwOnError();
  if (existing.length) {
    const { error } = await db.from("wishlists").upsert(existing.map(({ id }) => ({ user_id: user.id, artwork_id: id })), { ignoreDuplicates: true });
    if (error) throw error;
  }
  return NextResponse.json({ ok: true, ids: existing.map(({ id }) => id) });
});

export const DELETE = mutation(async (request) => {
  const user = await getUser();
  if (!user) return fail(401, "Sign in to change your saved artwork.");
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(422, "That artwork could not be removed.");
  const { error } = await (await createClient()).from("wishlists").delete().eq("user_id", user.id).in("artwork_id", parsed.data.ids);
  if (error) throw error;
  return NextResponse.json({ ok: true });
});
