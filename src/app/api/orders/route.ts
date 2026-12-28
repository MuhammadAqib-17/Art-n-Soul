import { NextResponse } from "next/server";
import { fail, mutation } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { withinRateLimit } from "@/lib/rate-limit";
import { MOCK_ORDER_MESSAGE } from "@/config/data-source";
import { announce } from "@/services/events";
import { findMockArtwork } from "@/services/mock-catalogue";
import { placeOrder } from "@/services/orders";
import { checkoutSchema, invalid } from "@/validations";

export const POST = mutation(async (request) => {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail(400, "The form could not be read.");
  if (body.website) return fail(400, "The form could not be read.");
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) { const { message, errors } = invalid(parsed.error); return fail(422, message, errors); }
  if (findMockArtwork(parsed.data.artwork_id)) return fail(409, MOCK_ORDER_MESSAGE);
  // Orders hold stock, so one visitor or one phone number cannot reserve the whole shop.
  const allowed = await Promise.all([withinRateLimit("order", 8, 3600), withinRateLimit("order-phone", 8, 3600, parsed.data.phone)]);
  if (allowed.includes(false)) return fail(429, "You have placed several orders recently. Please wait an hour, or contact the studio.");

  const result = await placeOrder(parsed.data, { userId: (await getUser())?.id ?? null });
  if (!result.ok) return NextResponse.json(result, { status: result.status });
  if (!result.existing) announce(result.id, "admin_order", "order_received");
  return NextResponse.json({ ok: true, token: result.token, orderNumber: result.orderNumber }, { status: result.existing ? 200 : 201 });
});
