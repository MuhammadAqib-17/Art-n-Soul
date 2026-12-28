/** Starts the fake, fills it by running the real seed script, then starts the website against it. */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { startingRows } from "./schema";
import { PUBLISHABLE, SECRET, startFakeSupabase } from "./server";

const API = Number(process.env.E2E_API_PORT ?? 54390), SITE = Number(process.env.E2E_PORT ?? 3190);
const node = process.execPath, email = process.env.E2E_EMAIL ?? "on", push = process.env.E2E_PUSH ?? "on";
const env = {
  ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${API}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, SUPABASE_SECRET_KEY: SECRET,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${SITE}`, NEXT_PUBLIC_BRAND_NAME: "Noor Atelier", NEXT_PUBLIC_BRAND_TAGLINE: "Art Made With Soul", NEXT_PUBLIC_CURRENCY: "PKR", NEXT_PUBLIC_WHATSAPP_NUMBER: "920000000000",
  NEXT_PUBLIC_CONTACT_EMAIL: "", NEXT_PUBLIC_INSTAGRAM_URL: "", NEXT_PUBLIC_TIKTOK_URL: "", NEXT_PUBLIC_FACEBOOK_URL: "", NEXT_PUBLIC_BUSINESS_LOCATION: "", NEXT_PUBLIC_LOGO_URL: "",
  NEXT_PUBLIC_SUPABASE_ARTWORK_BUCKET: "artwork-images", NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET: "website-media", SUPABASE_COMMISSION_BUCKET: "commission-references", NEXT_DIST_DIR: process.env.E2E_DEV ? ".next-e2e-dev" : ".next-e2e",
  // The fake also answers for Resend and for a browser's push service. These keys belong to nothing.
  RESEND_BASE_URL: `http://127.0.0.1:${API}/resend`, // E2E_EMAIL and E2E_PUSH: "on" (usual), "off" (switched off, no keys) or "no-keys" (switched on, no keys).
  RESEND_EMAIL_ENABLED: String(email !== "off"), SHOW_MOCK_PRODUCTS: process.env.E2E_MOCK === "on" ? "true" : "false", PUSH_NOTIFICATIONS_ENABLED: String(push !== "off"),
  ...(email === "on" ? { RESEND_API_KEY: "re_test_not_a_real_key", RESEND_FROM_EMAIL: "Noor Atelier <orders@example.test>", ADMIN_NOTIFICATION_EMAIL: "studio@example.test" } : { RESEND_API_KEY: "", RESEND_FROM_EMAIL: "", ADMIN_NOTIFICATION_EMAIL: "" }),
  ...(push === "on" ? { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "BDfBdfxwHkcJyUNyMwp7fC3JQp2viz9zHYQD3_XMsJYJi1T2WsomKwe0TzQetr1JUopyWeftyshyMHEJz2wB4us", VAPID_PRIVATE_KEY: "xDCk_cPiQ6d92d5coPRAT4PhL05NJnvuXy9hD94Doxg", VAPID_SUBJECT: "mailto:test@example.test" } : { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", VAPID_SUBJECT: "" }),
  NODE_EXTRA_CA_CERTS: path.resolve("tests/fake-supabase/localhost.crt"),
};
const next = "node_modules/next/dist/bin/next";

const fake = await startFakeSupabase(API);
for (const [table, row] of startingRows()) fake.insert(table, row);
fake.addUser("admin@example.test", "admin-password-1", "Test Admin", true, "admin");
fake.addUser("staff@example.test", "staff-password-1", "Test Staff", true, "staff");
fake.addUser("amna@example.test", "customer-pass-1", "Amna Test", true);
fake.addUser("bilal@example.test", "customer-pass-2", "Bilal Test", true);

function run(args: string[]) {
  return new Promise<void>((resolve, reject) => spawn(node, args, { env, stdio: "inherit" }).on("exit", (code) => (code ? reject(new Error(`${args.join(" ")} exited with ${code}`)) : resolve())));
}
// E2E_DEV=1 uses the dev server, which is handy while changing the design.
const dev = process.env.E2E_DEV === "1";
await run(["--import", "tsx", "scripts/seed.ts"]);
if (!dev && (process.env.E2E_SKIP_BUILD !== "1" || !existsSync(".next-e2e/BUILD_ID"))) await run([next, "build"]);
// Ids are new on every start, so answers cached by an earlier run would point at nothing.
if (!dev) rmSync(".next-e2e/cache/fetch-cache", { recursive: true, force: true });
const site = spawn(node, [next, dev ? "dev" : "start", "-p", String(SITE)], { env, stdio: "inherit" });
const stop = () => { if (process.platform === "win32" && site.pid) spawnSync("taskkill", ["/pid", String(site.pid), "/t", "/f"]); else site.kill(); fake.close(); process.exit(0); };
process.on("SIGINT", stop).on("SIGTERM", stop);
site.on("exit", () => process.exit(1));
