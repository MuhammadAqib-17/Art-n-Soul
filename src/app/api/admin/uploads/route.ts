import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { fail, mutation } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, processUpload } from "@/lib/images";
import { ARTWORK_BUCKET, artworkImageUrl, MEDIA_BUCKET, mediaUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Uploads as the signed-in person, so the storage policies apply too. */
export const POST = mutation(async (request) => {
  const user = await getUser();
  if (!user) return fail(401, "Sign in again to upload images.");
  const media = new URL(request.url).searchParams.get("to") === "media";
  if (!(media ? user.isAdmin : user.isStaff)) return fail(403, "You do not have permission to upload images here.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 100_000) return fail(413, "Images must be 8 MB or smaller.");
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return fail(400, "Choose an image to upload.");

  const image = await processUpload(file, 2200);
  const path = `uploads/${new Date().getUTCFullYear()}/${randomUUID()}.webp`;
  const { error } = await (await createClient()).storage.from(media ? MEDIA_BUCKET : ARTWORK_BUCKET).upload(path, image.data, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw error;
  return NextResponse.json({ ok: true, image: { storage_path: path, url: media ? mediaUrl(path) : artworkImageUrl(path), width: image.width, height: image.height } }, { status: 201 });
});
