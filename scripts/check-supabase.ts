/** Read-only check of the live project: keys, tables, buckets, functions, content and an administrator. */
import { readEmailChannel, readPushChannel } from "../src/config/channels";
import type { Database } from "../src/types/database";
import { bucket, commissionBucket, mediaBucket, publicClient, secretClient } from "./lib";

let failures = 0;
const report = (ok: boolean, label: string, fix = "") => { if (!ok) failures++; console.log(`  ${ok ? "✓" : "✗"} ${label}${ok || !fix ? "" : `\n      ${fix}`}`); };
const note = (ok: boolean, label: string, missing: string) => console.log(ok ? `  ✓ ${label}` : `  - ${missing}`);
const [pub, secret] = [publicClient(), secretClient()];
const count = { count: "exact", head: true } as const;

type Table = keyof Database["public"]["Tables"];
const publicTables: Table[] = ["categories", "collections", "artworks", "artwork_images", "artwork_collections", "gallery_images", "website_settings", "discounts", "banners", "homepage_sections", "faqs", "delivery_zones", "delivery_rates"];
const privateTables: Table[] = [
  "profiles", "user_roles", "wishlists", "contact_enquiries", "customers", "customer_addresses", "custom_requests", "custom_request_images", "custom_request_status_history", "coupons", "coupon_usage", "orders", "order_items",
  "order_status_history", "inventory_movements", "internal_notes", "message_templates", "notifications", "notification_reads", "notification_preferences", "push_subscriptions", "notification_delivery_logs", "email_logs", "activity_logs", "rate_limits",
];

console.log("\nChecking Supabase");
const [reads, secrets, leaks] = await Promise.all([
  Promise.all(publicTables.map(async (t) => ({ t, error: (await pub.from(t).select("*").limit(1)).error }))),
  Promise.all([...publicTables, ...privateTables].map(async (t) => ({ t, error: (await secret.from(t).select("*").limit(1)).error }))),
  Promise.all(privateTables.map(async (t) => ({ t, error: (await pub.from(t).select("*").limit(1)).error }))),
]);
const bad = (list: { t: string; error: unknown }[]) => list.filter((r) => r.error);
const why = (list: { t: string; error: { message: string } | null }[]) => list.filter((r) => r.error).slice(0, 3).map((r) => `${r.t}: ${r.error!.message || "no answer"}`).join("\n      ");
report(!bad(secrets).length, `All ${secrets.length} tables exist and the secret key works`, `${why(secrets)}\n      Check SUPABASE_SECRET_KEY, then run the SQL (SUPABASE_SETUP.md, step 4).`);
report(!bad(reads).length, "Publishable key can read the catalogue", `${why(reads)}\n      Check the URL and publishable key, then run the SQL (step 4).`);
const open = leaks.filter((r) => !r.error).map((r) => r.t);
report(!open.length, "Visitors cannot read private tables", `Readable without signing in: ${open.join(", ")}. Run migration 4 (security) again.`);

const [limiter, blocked, buckets, art, images, admins, settings, templates] = await Promise.all([
  secret.rpc("check_rate_limit", { p_key: "setup-check", p_limit: 1000, p_window_seconds: 60 }), pub.rpc("create_order", { p: {} }), secret.storage.listBuckets(),
  secret.from("artworks").select("id", count), secret.from("artwork_images").select("storage_path").limit(1).maybeSingle(),
  secret.from("user_roles").select("user_id", count).eq("role", "admin"), secret.from("website_settings").select("key", count), secret.from("message_templates").select("key", count),
]);
report(!limiter.error, "Database functions work", `${limiter.error?.message ?? ""} Run migrations 2 and 3.`);
report(Boolean(blocked.error) && /permission|denied/i.test(blocked.error!.message), "Visitors cannot call the order function directly", `${blocked.error?.message ?? "It answered."} Run migration 3 again.`);
report((settings.count ?? 0) > 0 && (templates.count ?? 0) > 0, "Starting settings and message templates are in place", "Run supabase/seed.sql (step 4).");
const find = (id: string) => buckets.data?.find((b) => b.id === id);
for (const [id, isPublic] of [[bucket(), true], [mediaBucket(), true], [commissionBucket(), false]] as const)
  report(find(id)?.public === isPublic, `Bucket "${id}" exists and is ${isPublic ? "public" : "private"}`, "Run migration 5 (storage) again (step 6).");
report((admins.count ?? 0) > 0, "There is an administrator", "Run npm run admin:create (step 7).");
report((art.count ?? 0) > 0, `Artworks in the database: ${art.count ?? 0}`, "Run npm run supabase:seed (step 8), or add artwork in the dashboard.");
if (images.data) {
  const { publicUrl } = pub.storage.from(bucket()).getPublicUrl(images.data.storage_path).data;
  const ok = await fetch(publicUrl, { method: "HEAD" }).then((r) => r.ok, () => false);
  report(ok, "Artwork images load", "Run npm run supabase:seed -- --refresh.");
}
console.log("\nOptional services (only whether the values are filled in)");
const email = readEmailChannel(process.env), push = readPushChannel(process.env);
note(email.ready, "Resend is set up. Send a test from Admin > Email and push logs.", email.enabled ? `Email is switched on, but cannot send: ${email.problems.join(", ")} (RESEND_SETUP.md).` : "Email is switched off (RESEND_EMAIL_ENABLED). Nothing is needed.");
if (email.ready) note(Boolean(email.admin), "New orders are emailed to the owner.", "ADMIN_NOTIFICATION_EMAIL is empty, so the owner gets no emails.");
note(push.ready, "Push keys are set. Turn alerts on in Admin > Install and alerts.", push.enabled ? `Push cannot send yet: ${push.problems.join(", ")} (PWA_SETUP.md).` : "Push is switched off (PUSH_NOTIFICATIONS_ENABLED). Nothing is needed.");
console.log(failures ? `\n  ${failures} ${failures === 1 ? "item needs" : "items need"} attention.\n` : "\n  Supabase is ready.\n");
process.exitCode = failures ? 1 : 0;
