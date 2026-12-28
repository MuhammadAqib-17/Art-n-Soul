import { type APIRequestContext, expect, type Page, test as base } from "@playwright/test";
import { PUBLISHABLE, SECRET } from "../fake-supabase/server";

export const API = `http://127.0.0.1:${process.env.E2E_API_PORT ?? 54390}`;
export const admin = { email: "admin@example.test", password: "admin-password-1" };
export const staff = { email: "staff@example.test", password: "staff-password-1" };
export const amna = { email: "amna@example.test", password: "customer-pass-1" };
export const bilal = { email: "bilal@example.test", password: "customer-pass-2" };
export const unique = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const ip = () => Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join(".");

/** Every test is its own visitor, and fails on any console error or failed request it did not expect. */
export const test = base.extend<{ problems: string[]; allow: RegExp[] }>({
  extraHTTPHeaders: async ({}, provide) => provide({ "x-forwarded-for": ip(), "x-real-ip": ip() }),
  allow: async ({}, provide) => provide([]),
  problems: [async ({ page, allow }, use) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) problems.push(`console: ${m.text()}`); });
    page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    // On a busy computer a test can type before the page's code is ready, which nobody could do by hand.
    const goto = page.goto.bind(page);
    page.goto = async (...args) => {
      const response = await goto(...args);
      await page.waitForFunction(() => [...document.querySelectorAll("main button, main input:not([type=hidden]), main select, main textarea")].every((el) => Object.keys(el).some((key) => key.startsWith("__react"))), undefined, { timeout: 20_000 }).catch(() => {});
      return response;
    };
    await use(problems);
    expect(problems.filter((p) => !allow.some((rule) => rule.test(p)))).toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function signIn(page: Page, who: { email: string; password: string }, path = "/login") {
  await page.goto(path);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
export const signInAdmin = async (page: Page, who = admin) => { await signIn(page, who, "/admin/login"); await page.waitForURL(/\/admin$/); };
export const rows = async (table: string) => (await (await fetch(`${API}/_test/rows?table=${table}`)).json()) as Record<string, unknown>[];
export const mailFor = async (to: string) => (await (await fetch(`${API}/_test/mail?to=${encodeURIComponent(to)}`)).json()) as { type: string; token_hash: string; redirect_to: string }[];
export const storedFiles = async () => (await (await fetch(`${API}/_test/files`)).json()) as string[];
export const photo = "seed/images/gallery/worn-brushes.webp";

export const allEmails = async () => (await (await fetch(`${API}/_test/emails`)).json()) as { to: string | string[]; subject: string; html: string; text: string }[];
export const patchRow = (table: string, id: unknown, values: object) => fetch(`${API}/_test/patch`, { method: "POST", body: JSON.stringify({ table, id, values }) });
/** Pakistani mobile numbers are the identity of a guest, so every test uses its own. */
export const newPhone = () => { const digits = String(1_000_000 + Math.floor(Math.random() * 8_999_999)); return { typed: `0300 ${digits}`, stored: `+92300${digits}` }; };

const service = { apikey: SECRET, authorization: `Bearer ${SECRET}`, "content-type": "application/json", prefer: "return=representation" };
async function add<T = Record<string, unknown>>(table: string, row: object) {
  const res = await fetch(`${API}/rest/v1/${table}`, { method: "POST", headers: service, body: JSON.stringify(row) });
  if (!res.ok) throw new Error(await res.text());
  return ((await res.json()) as T[])[0]!;
}
export type Art = { id: string; slug: string; title: string; price: number };
/** A piece of its own for each test, so tests running side by side never compete for stock. */
export async function newArtwork(values: object = {}): Promise<Art> {
  const title = unique("Piece");
  const category = (await rows("categories")).find((c) => c.slug === "landscapes")!.id;
  const art = await add<Art>("artworks", { title, slug: title.toLowerCase(), price: 40000, category_id: category, medium: "Oil", surface: "Canvas", width_cm: 60, height_cm: 40, is_published: true, created_at: "2000-01-01T00:00:00+00:00", ...values });
  await add("artwork_images", { artwork_id: art.id, storage_path: "demo/artworks/low-tide/1.webp", width: 1800, height: 1200, alt: "Test picture", position: 0 });
  return art;
}
export const addRow = add;

/** Places an order the way the checkout page does. */
export async function order(request: APIRequestContext, art: Art, values: Record<string, unknown> = {}) {
  const input = { artwork_id: art.id, city: "Karachi", quantity: 1, coupon: "", full_name: "Test Buyer", phone: newPhone().typed, email: "", address: "House 1, Test Street, Test Area", idempotency_key: crypto.randomUUID(), ...values };
  const { quote } = (await (await request.post("/api/orders/quote", { data: input })).json()) as { quote?: { total: number } };
  const res = await request.post("/api/orders", { data: { expected_total: quote?.total ?? 0, ...input } });
  return { res, input, quote, body: (await res.json()) as { ok: boolean; token: string; orderNumber: string; message: string; errors?: Record<string, string> } };
}
export const orderRow = async (number: string) => (await rows("orders")).find((o) => o.order_number === number)! as Record<string, unknown> & { id: string; status: string; total: number; tracking_token: string; customer_id: string };
export const artRow = async (id: string) => (await rows("artworks")).find((a) => a.id === id)!;

/** Calls Supabase directly as a signed-in person, the way somebody bypassing the website would. */
export async function direct(who: { email: string; password: string } | null) {
  let token = PUBLISHABLE;
  if (who) token = ((await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: PUBLISHABLE }, body: JSON.stringify(who) })).json()) as { access_token: string }).access_token;
  return (path: string, method = "GET", body?: object) => fetch(`${API}/rest/v1/${path}`, { method, headers: { apikey: PUBLISHABLE, authorization: `Bearer ${token}`, "content-type": "application/json", prefer: "return=representation" }, body: body && JSON.stringify(body) });
}
