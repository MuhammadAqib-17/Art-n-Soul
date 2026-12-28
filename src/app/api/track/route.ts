import { NextResponse } from "next/server";
import { fail, mutation } from "@/lib/api";
import { withinRateLimit } from "@/lib/rate-limit";
import { track } from "@/services/orders";
import { invalid, trackSchema } from "@/validations";

export const POST = mutation(async (request) => {
  const parsed = trackSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) { const { message, errors } = invalid(parsed.error); return fail(422, message, errors); }
  const allowed = await Promise.all([withinRateLimit("track", 15, 900), withinRateLimit("track-number", 10, 900, parsed.data.order_number)]);
  if (allowed.includes(false)) return fail(429, "Too many tries. Please wait a few minutes.");
  const found = await track(parsed.data);
  // One answer for a wrong number and a wrong phone, so neither can be guessed.
  return found ? NextResponse.json({ ok: true, ...found }) : fail(404, "Nothing matches that number and phone together. Please check both.");
});
