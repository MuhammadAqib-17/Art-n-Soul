/**
 * Fills the TEST DOUBLE (never a real project) with example orders and requests, so
 * dashboard screenshots are not empty. Start it first: node --import tsx tests/fake-supabase/start.ts
 */
import { readFile } from "node:fs/promises";
import { PUBLISHABLE } from "../tests/fake-supabase/server";

const API = "http://127.0.0.1:54390", SITE = process.argv[2] ?? "http://localhost:3190";
const rows = async (table: string) => (await (await fetch(`${API}/_test/rows?table=${table}`)).json()) as Record<string, unknown>[];
const ip = () => ({ "x-forwarded-for": Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join(".") });
const patch = (table: string, id: unknown, values: object) => fetch(`${API}/_test/patch`, { method: "POST", body: JSON.stringify({ table, id, values }) });
const { access_token } = (await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: PUBLISHABLE }, body: JSON.stringify({ email: "admin@example.test", password: "admin-password-1" }) })).json()) as { access_token: string };
const rpc = async (name: string, args: object) => { const r = await fetch(`${API}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: PUBLISHABLE, authorization: `Bearer ${access_token}` }, body: JSON.stringify(args) }); if (!r.ok) throw new Error(`${name}: ${await r.text()}`); };

const artworks = await rows("artworks");
const people = [["Example Customer One", "Karachi"], ["Example Customer Two", "Lahore"], ["Example Customer Three", "Quetta"], ["Example Customer Four", "Islamabad"]] as const;
const plan: [string, string[], number][] = [
  ["yellow-room", ["confirmed", "ready_to_dispatch", "dispatched", "delivered"], 24], ["low-tide", ["confirmed", "ready_to_dispatch", "dispatched", "delivered"], 17], ["morning-market", ["confirmed", "ready_to_dispatch", "dispatched", "delivered"], 11],
  ["night-tide", ["confirmed", "ready_to_dispatch", "dispatched"], 5], ["study-in-grey", ["confirmed", "processing"], 3], ["paper-boats", ["cancelled"], 6], ["apple-blossom", ["confirmed"], 2], ["monsoon-window", [], 0], ["vale-of-kashmir", [], 0],
];
for (const [i, [slug, steps, daysAgo]] of plan.entries()) {
  const art = artworks.find((a) => a.slug === slug)!, [full_name, city] = people[i % 4]!, headers = { ...ip(), "content-type": "application/json" };
  const quoted = (await (await fetch(`${SITE}/api/orders/quote`, { method: "POST", headers, body: JSON.stringify({ artwork_id: art.id, city, quantity: 1 }) })).json()) as { quote: { total: number } };
  const res = await fetch(`${SITE}/api/orders`, { method: "POST", headers, body: JSON.stringify({ artwork_id: art.id, city, full_name, phone: `030012345${10 + (i % 4)}`, email: "", address: "House 1, Example Street, Example Area", idempotency_key: crypto.randomUUID(), expected_total: quoted.quote.total }) });
  if (!res.ok) throw new Error(await res.text());
  const { orderNumber } = (await res.json()) as { orderNumber: string };
  const order = (await rows("orders")).find((o) => o.order_number === orderNumber)!;
  for (const step of steps) await rpc("set_order_status", { p_order: order.id, p_status: step, p_reason: step === "cancelled" ? "Customer changed their mind" : "" });
  if (steps.at(-1) === "delivered" && i < 2) await rpc("set_payment_status", { p_order: order.id, p_status: "collected" });
  const at = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  await patch("orders", order.id, { created_at: at, ...(steps.at(-1) === "delivered" && { delivered_at: new Date(Date.now() - (daysAgo - 4) * 86_400_000).toISOString() }) });
}
const photo = new Blob([await readFile("seed/images/gallery/worn-brushes.webp")], { type: "image/webp" });
for (const [i, type] of ["Portrait from a photograph", "Landscape painting", "Oil painting"].entries()) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ idempotency_key: crypto.randomUUID(), full_name: people[i]![0], phone: `030012345${10 + i}`, artwork_type: type, description: "Example request: a quiet picture for above the sofa, in warm colours.", dimensions: "90 × 60 cm", budget: "Not sure yet", artwork_id: i === 1 ? String(artworks.find((a) => a.slug === "copper-lake")!.id) : "" })) form.set(k, v);
  if (i === 0) form.set("references", photo, "photo.webp");
  const res = await fetch(`${SITE}/api/custom-requests`, { method: "POST", headers: ip(), body: form });
  if (!res.ok) throw new Error(await res.text());
}
await fetch(`${SITE}/api/contact`, { method: "POST", headers: { ...ip(), "content-type": "application/json" }, body: JSON.stringify({ full_name: "Example Visitor", phone: "03001234599", subject: "Framing", message: "Is framing included in the price?" }) });
const ids = { order: (await rows("orders"))[7]!, request: (await rows("custom_requests"))[1]!, customer: (await rows("customers"))[0]! };
console.log(JSON.stringify({ order: ids.order.id, token: ids.order.tracking_token, number: ids.order.order_number, request: ids.request.id, customer: ids.customer.id }));
