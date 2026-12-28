/**
 * Proves the security rules and database functions on the real Supabase project.
 *   npm run test:live
 *
 * It makes three temporary accounts, two unpublished artworks, some orders and a
 * request, then deletes every one of them, also when a check fails. Nothing of
 * yours is changed and no email is sent. Dashboard users who are signed in while
 * it runs may briefly see its notifications. Run it before you open the store.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";
import { bucket, commissionBucket, env, mediaBucket, publicClient, secretClient, stop } from "./lib";

const db = secretClient(), visitor = publicClient();
type Client = SupabaseClient<Database>;
const tag = `live-test-${Date.now().toString(36)}`;
let passed = 0, failed = 0;
function check(label: string, ok: boolean, detail: unknown = "") { if (ok) passed++; else failed++; console.log(`  ${ok ? "✓" : "✗"} ${label}${ok ? "" : `  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`); }
type Result = { data: unknown; error: { message: string; code?: string } | null };
const refused = (label: string, r: Result) => check(label, Boolean(r.error) || (Array.isArray(r.data) && !r.data.length), `It was allowed: ${JSON.stringify(r.data)}`);
const says = (label: string, r: Result, code: string) => check(label, r.error?.message.includes(code) === true, r.error?.message ?? "It was allowed.");
function need<T>(what: string, r: { data: T; error: { message: string } | null }): NonNullable<T> { if (r.error || r.data === null) throw new Error(`${what}: ${r.error?.message ?? "nothing came back"}`); return r.data as NonNullable<T>; }

const users: string[] = [], artworks: string[] = [], orders: string[] = [], requests: string[] = [], files: [string, string][] = [];
const phone = `+92399${String(Date.now()).slice(-7)}`;
const pixel = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64");

async function person(name: string, role: "customer" | "staff" | "admin") {
  const email = `${tag}-${name}@example.com`, password = `${randomBytes(18).toString("base64url")}1a`;
  const made = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Live Test", role: "admin" } });
  const user = need("Creating a test account", { data: made.data.user, error: made.error });
  users.push(user.id);
  const first = need("Reading the new role", await db.from("user_roles").select("role").eq("user_id", user.id).single());
  if (role === "customer") check("A new account is always a customer, whatever it asks for", first.role === "customer", first);
  else need("Setting the role", await db.from("user_roles").update({ role }).eq("user_id", user.id).select("role"));
  const client = createClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const session = await client.auth.signInWithPassword({ email, password });
  need("Signing in", { data: session.data.user, error: session.error });
  return { id: user.id, client };
}

async function cleanUp() {
  const tidy = async (what: string, work: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await work; if (error) { failed++; console.log(`  ✗ Could not delete ${what}: ${error.message}`); } };
  for (const [b, path] of files) await tidy(path, db.storage.from(b).remove([path]));
  const hrefs = [...orders.map((id) => `/admin/orders/${id}`), ...requests.map((id) => `/admin/requests/${id}`), ...artworks.map((id) => `/admin/artworks/${id}`)];
  if (hrefs.length) await tidy("notifications", db.from("notifications").delete().in("href", hrefs));
  for (const id of artworks) for (const kind of ["soldout", "lowstock"]) await tidy("notifications", db.from("notifications").delete().like("dedupe_key", `${kind}:${id}:%`));
  if (users.length) {
    await tidy("notifications", db.from("notifications").delete().in("dedupe_key", users.map((id) => `account:${id}`)));
    for (const id of users) await tidy("notifications", db.from("notifications").delete().like("dedupe_key", `role:${id}:%`));
    await tidy("activity", db.from("activity_logs").delete().in("actor_id", users));
  }
  if (orders.length) await tidy("orders", db.from("orders").delete().in("id", orders));
  if (requests.length) await tidy("requests", db.from("custom_requests").delete().in("id", requests));
  if (artworks.length) await tidy("artworks", db.from("artworks").delete().in("id", artworks));
  await tidy("the test customer", db.from("customers").delete().eq("phone", phone));
  for (const id of users) await tidy("an account", db.auth.admin.deleteUser(id));
}

async function run() {
  const [amna, bilal, boss] = await Promise.all([person("one", "customer"), person("two", "customer"), person("admin", "admin")]);
  const category = need("Reading categories", await db.from("categories").select("id").limit(1)) as { id: string }[];
  if (!category[0]) throw new Error("Add a category first, or run npm run supabase:seed.");
  const piece = async (n: number, stock: number) => { const row = need("Adding an artwork", await boss.client.from("artworks").insert({ title: `Live test ${n}`, slug: `${tag}-${n}`, price: 1000, stock_quantity: stock, category_id: category[0]!.id, medium: "Oil", width_cm: 10, height_cm: 10, is_published: false }).select("id, availability").single()); artworks.push(row.id); return row; };
  const art = await piece(1, 1), many = await piece(2, 5);
  check("An administrator can add artwork", art.availability === "available", art);

  console.log("\n  Row Level Security");
  refused("Visitors cannot see unpublished artwork", await visitor.from("artworks").select("id").eq("id", art.id));
  refused("Customers cannot add artwork", await amna.client.from("artworks").insert({ title: "x", slug: `${tag}-x`, price: 1, category_id: category[0].id, medium: "x", width_cm: 1, height_cm: 1 }).select("id"));
  refused("Customers cannot change their own role", await amna.client.from("user_roles").update({ role: "admin" }).eq("user_id", amna.id).select("role"));
  says("Customers cannot call the role function", await amna.client.rpc("set_user_role", { p_user: amna.id, p_role: "admin" }), "NOT_ALLOWED");
  says("Administrators cannot remove their own access", await boss.client.rpc("set_user_role", { p_user: boss.id, p_role: "customer" }), "OWN_ROLE");
  refused("Customers cannot read each other's profile", await amna.client.from("profiles").select("id").eq("id", bilal.id));
  refused("Customers cannot list coupons", await amna.client.from("coupons").select("code"));
  refused("Customers cannot change settings", await amna.client.from("website_settings").update({ value: {} }).eq("key", "contact").select("key"));
  refused("Customers cannot call the order function directly", await amna.client.rpc("create_order", { p: {} }));

  console.log("\n  Orders and stock");
  const orderInput = (key: string, id: string, extra = {}) => ({ p: { source: "manual", idempotency_key: key, user_id: amna.id, full_name: "Live Test", phone, email: null, city: "Lahore", address: "Test address", subtotal: 1000, discount_total: 0, coupon_discount: 0, delivery_charge: 200, items: [{ artwork_id: id, quantity: 1, list_price: 1000, unit_price: 1000 }], ...extra } });
  const make = async (input: ReturnType<typeof orderInput>) => { const r = await db.rpc("create_order", input); const made = r.data as { id: string; existing: boolean } | null; if (made?.id && !orders.includes(made.id)) orders.push(made.id); return { ...r, made }; };
  const key = randomUUID();
  const pair = await Promise.all([make(orderInput(key, art.id)), make(orderInput(key, art.id))]);
  check("The same form sent twice at once makes one order", pair.every((p) => p.made) && pair[0].made!.id === pair[1].made!.id, pair.map((p) => p.error?.message ?? p.made));
  const orderId = pair[0].made?.id;
  if (!orderId) throw new Error("No order was made, so the remaining checks cannot run.");
  const stock = async (id: string) => need("Reading stock", await db.from("artworks").select("stock_quantity, reserved_quantity, availability").eq("id", id).single());
  check("The piece is reserved", (await stock(art.id)).availability === "reserved", await stock(art.id));
  says("A second customer cannot order the only piece", await make(orderInput(randomUUID(), art.id)), "OUT_OF_STOCK");
  says("A wrong price is refused", await make(orderInput(randomUUID(), many.id, { items: [{ artwork_id: many.id, quantity: 1, list_price: 1, unit_price: 1 }] })), "PRICE_CHANGED");
  says("A split order cannot oversell", await make(orderInput(randomUUID(), many.id, { subtotal: 6000, items: [3, 3].map((quantity) => ({ artwork_id: many.id, quantity, list_price: 1000, unit_price: 1000 })) })), "OUT_OF_STOCK");
  const race = await Promise.all(Array.from({ length: 7 }, () => make(orderInput(randomUUID(), many.id))));
  check("Seven people racing for five pieces get exactly five", race.filter((r) => r.made).length === 5 && (await stock(many.id)).reserved_quantity === 5, race.map((r) => r.error?.message ?? "ok"));

  check("A customer sees their own order", (await amna.client.from("orders").select("id").eq("id", orderId)).data?.length === 1);
  refused("Another customer does not", await bilal.client.from("orders").select("id").eq("id", orderId));
  refused("Nor its items", await bilal.client.from("order_items").select("id").eq("order_id", orderId));
  refused("Nor does a visitor", await visitor.from("orders").select("id").eq("id", orderId));
  refused("A customer cannot change the total", await amna.client.from("orders").update({ total: 1 } as never).eq("id", orderId).select("id"));
  says("A customer cannot change the status", await amna.client.rpc("set_order_status", { p_order: orderId, p_status: "delivered", p_reason: "" }), "NOT_ALLOWED");
  says("Steps cannot be skipped", await boss.client.rpc("set_order_status", { p_order: orderId, p_status: "delivered", p_reason: "" }), "BAD_TRANSITION");
  for (const status of ["confirmed", "ready_to_dispatch", "delivered"] as const) { const { error } = await boss.client.rpc("set_order_status", { p_order: orderId, p_status: status, p_reason: "" }); check(`Staff can move it to ${status.replaceAll("_", " ")}`, !error, error?.message); }
  check("Delivery takes the piece out of stock", (await stock(art.id)).availability === "sold", await stock(art.id));
  const other = race.find((r) => r.made)?.made?.id;
  if (other) {
    says("Cancelling needs a reason", await boss.client.rpc("set_order_status", { p_order: other, p_status: "cancelled", p_reason: "" }), "REASON_REQUIRED");
    const { error } = await boss.client.rpc("set_order_status", { p_order: other, p_status: "cancelled", p_reason: "Live test" });
    check("Cancelling releases the piece", !error && (await stock(many.id)).reserved_quantity === 4, error?.message ?? await stock(many.id));
  }
  check("Every step is in the history", (await db.from("order_status_history").select("id").eq("order_id", orderId)).data?.length === 4);
  check("Staff changes are in the activity log", ((await db.from("activity_logs").select("id").eq("actor_id", boss.id)).data?.length ?? 0) > 0);
  const stats = await boss.client.rpc("dashboard_stats", { p_days: 30 });
  check("The dashboard figures work", !stats.error, stats.error?.message);
  refused("Customers cannot read the figures", await amna.client.rpc("dashboard_stats", { p_days: 30 }));

  console.log("\n  Custom requests, live updates and private files");
  const heard = new Set<string>(), channels: ReturnType<Client["channel"]>[] = [];
  const listen = (name: string, who: { client: Client }) => new Promise<void>((ready) => { channels.push(who.client.channel(`${tag}-${name}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "custom_requests" }, () => heard.add(name)).subscribe((status) => { if (status === "SUBSCRIBED") ready(); })); setTimeout(ready, 15_000); });
  await Promise.all([listen("staff", boss), listen("stranger", bilal)]);
  await new Promise((done) => setTimeout(done, 2500)); // Supabase starts sending a moment after it says it is ready.
  const id = randomUUID(), path = `${id}/${randomUUID()}.webp`;
  need("Uploading a reference", await db.storage.from(commissionBucket()).upload(path, pixel, { contentType: "image/webp" }));
  files.push([commissionBucket(), path]);
  const made = await db.rpc("create_custom_request", { p: { id, idempotency_key: randomUUID(), user_id: amna.id, full_name: "Live Test", phone, artwork_type: "Oil painting", description: "Made by npm run test:live", images: [path] } });
  requests.push(id);
  check("A request is saved with its picture", !made.error && (await amna.client.from("custom_request_images").select("id").eq("request_id", id)).data?.length === 1, made.error?.message);
  for (let i = 0; i < 40 && !heard.has("staff"); i++) await new Promise((done) => setTimeout(done, 250));
  check("Staff hear about it live", heard.has("staff"), "No live event within 10 seconds. Check Database > Publications > supabase_realtime.");
  check("Other customers do not", !heard.has("stranger"));
  await Promise.all(channels.map((c) => c.unsubscribe()));
  // Asked for the way the website does it.
  const opens = async (who: { client: Client }) => { const url = (await who.client.storage.from(commissionBucket()).createSignedUrls([path], 60)).data?.[0]?.signedUrl; return Boolean(url) && (await fetch(url!)).ok; };
  check("Its owner can open the private picture", await opens(amna));
  check("Another customer cannot", !(await opens(bilal)));
  check("The private bucket has no public address", !(await fetch(db.storage.from(commissionBucket()).getPublicUrl(path).data.publicUrl)).ok);
  const steal = await amna.client.storage.from(bucket()).upload(`uploads/${tag}.webp`, pixel, { contentType: "image/webp" });
  if (!steal.error) files.push([bucket(), `uploads/${tag}.webp`]);
  check("Customers cannot upload to the website", Boolean(steal.error));
  const ok = await boss.client.storage.from(mediaBucket()).upload(`uploads/${tag}.webp`, pixel, { contentType: "image/webp" });
  if (!ok.error) files.push([mediaBucket(), `uploads/${tag}.webp`]);
  check("Administrators can", !ok.error, ok.error?.message);

  says("A request needs a price before it is confirmed", await boss.client.rpc("set_request_status", { p_request: id, p_status: "confirmed", p_reason: "" }), "PRICE_REQUIRED");
  need("Setting the price", await boss.client.from("custom_requests").update({ agreed_price: 5000 }).eq("id", id).select("id"));
  need("Confirming", { data: true, error: (await boss.client.rpc("set_request_status", { p_request: id, p_status: "confirmed", p_reason: "" })).error });
  const convert = () => boss.client.rpc("convert_custom_request", { p_request: id, p: { full_name: "Live Test", phone, city: "Lahore", address: "Test address", delivery_charge: 0 } });
  const twice = await Promise.all([convert(), convert()]);
  for (const r of twice) if (r.data) orders.push((r.data as { id: string }).id);
  check("A request becomes one order, even when pressed twice", twice.filter((r) => r.data).length === 1, twice.map((r) => r.error?.message ?? "ok"));
  const upkeep = await db.rpc("run_maintenance");
  check("Housekeeping runs", !upkeep.error, upkeep.error?.message);
}

const ready = await db.from("orders").select("id").limit(1);
if (ready.error) stop(`The database is not ready: ${ready.error.message || "no answer"}. Run npm run supabase:check first.`);
console.log("\nTesting the live project");
try { await run(); } catch (error) { failed++; console.log(`  ✗ Stopped early: ${error instanceof Error ? error.message : String(error)}`); }
finally { console.log("\n  Cleaning up"); await cleanUp(); }
console.log(`\n  ${passed} passed, ${failed} failed.\n`);
process.exit(failed ? 1 : 0);
