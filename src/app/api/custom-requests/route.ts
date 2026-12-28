import { NextResponse } from "next/server";
import { fail, mutation } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, processUpload } from "@/lib/images";
import { withinRateLimit } from "@/lib/rate-limit";
import { announce } from "@/services/events";
import { findMockArtwork } from "@/services/mock-catalogue";
import { createRequest } from "@/services/requests";
import { getSiteSettings } from "@/services/settings";
import { commissionSchema, invalid } from "@/validations";

const MAX_FILES = 5;

export const POST = mutation(async (request) => {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILES * MAX_UPLOAD_BYTES + 100_000) return fail(413, "Those images are too large.");
  const form = await request.formData().catch(() => null);
  if (!form || form.get("website")) return fail(400, "The form could not be read.");
  const parsed = commissionSchema.safeParse(Object.fromEntries([...form].filter(([key, value]) => typeof value === "string" && (key !== "artwork_id" || value))));
  if (!parsed.success) { const { message, errors } = invalid(parsed.error); return fail(422, message, errors); }
  const files = form.getAll("references").filter((value): value is File => value instanceof File && value.size > 0);
  if (files.length > MAX_FILES) return fail(422, "Attach up to five images.", { references: "Attach up to five images." });
  if (!(await getSiteSettings()).content.commissions_open) return fail(409, "Custom requests are closed at the moment. Please send a message instead.");
  if (!(await withinRateLimit("commission", 5, 3600))) return fail(429, "You have sent several requests recently. Please try again in an hour.");

  const images = [];
  for (const file of files) images.push(await processUpload(file, 1800));
  // A sample piece is not in the database, so the request is saved without a link to it.
  const sample = findMockArtwork(parsed.data.artwork_id);
  const input = sample ? { ...parsed.data, artwork_id: null, description: `${parsed.data.description}\n\n(Inspired by the sample artwork “${sample.title}”)` } : parsed.data;
  const saved = await createRequest(input, images, (await getUser())?.id ?? null);
  if (!saved.existing) announce(saved.id, "admin_request", "request_received");
  return NextResponse.json({ ok: true, reference: saved.reference }, { status: saved.existing ? 200 : 201 });
});
