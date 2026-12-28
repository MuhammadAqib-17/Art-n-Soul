import { NextResponse } from "next/server";
import { fail, mutation } from "@/lib/api";
import { withinRateLimit } from "@/lib/rate-limit";
import { getQuote } from "@/services/orders";
import { invalid, quoteSchema } from "@/validations";

export const POST = mutation(async (request) => {
  const parsed = quoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) { const { message, errors } = invalid(parsed.error); return fail(422, message, errors); }
  // Enough for any real checkout, too little for guessing coupon codes.
  if (parsed.data.coupon && !(await withinRateLimit("coupon", 40, 3600))) return fail(429, "Too many codes tried. Please wait an hour.");
  const quote = await getQuote(parsed.data);
  return quote ? NextResponse.json({ ok: true, quote }) : fail(404, "This piece is no longer for sale.");
});
