import { NextResponse } from "next/server";
import { fail, mutation } from "@/lib/api";
import { withinRateLimit } from "@/lib/rate-limit";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import { announce } from "@/services/events";
import { findMockArtwork } from "@/services/mock-catalogue";
import { contactSchema, invalid } from "@/validations";

export const POST = mutation(async (request) => {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return fail(400, "The form could not be read.");
  // Hidden field that people never see. Answer normally so bots learn nothing.
  if (body.website) return NextResponse.json({ ok: true });
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) { const { message, errors } = invalid(parsed.error); return fail(422, message, errors); }
  if (!(await withinRateLimit("contact", 5, 3600))) return fail(429, "You have sent several messages recently. Please try again in an hour.");

  const { data } = await createPrivilegedClient().from("contact_enquiries").insert({ ...parsed.data, artwork_id: findMockArtwork(parsed.data.artwork_id) ? null : parsed.data.artwork_id }).select("id").single().throwOnError();
  announce(data.id, "admin_enquiry");
  return NextResponse.json({ ok: true }, { status: 201 });
});
