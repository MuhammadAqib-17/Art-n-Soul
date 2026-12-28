import { z } from "zod";

const schema = z.object({
  url: z.url({ protocol: /^https?$/, error: "NEXT_PUBLIC_SUPABASE_URL must look like https://your-project.supabase.co" }),
  publishableKey: z.string().min(20, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing"),
});

const parsed = schema.safeParse({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, ""),
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "",
});

export const isSupabaseConfigured = parsed.success;
/** Safe to show to a developer: names variables, never their values. */
export const supabaseConfigErrors = parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);

export class SupabaseNotConfiguredError extends Error {
  constructor(details = supabaseConfigErrors) {
    super(`Supabase is not configured. ${details.join(". ")}. See SUPABASE_SETUP.md.`);
    this.name = "SupabaseNotConfiguredError";
  }
}

export function supabaseEnv() {
  if (!parsed.success) throw new SupabaseNotConfiguredError();
  return parsed.data;
}

export const ARTWORK_BUCKET = process.env.NEXT_PUBLIC_SUPABASE_ARTWORK_BUCKET?.trim() || "artwork-images";

export const MEDIA_BUCKET = process.env.NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET?.trim() || "website-media";

/** Public URL of a file in the artwork bucket. */
export const artworkImageUrl = (path: string) => publicFileUrl(ARTWORK_BUCKET, path);
/** Public URL of a file in the website media bucket (banners and the media library). */
export const mediaUrl = (path: string) => publicFileUrl(MEDIA_BUCKET, path);

function publicFileUrl(bucket: string, path: string) {
  return `${supabaseEnv().url}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
