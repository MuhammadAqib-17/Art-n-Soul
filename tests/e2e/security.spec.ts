import { spawn } from "node:child_process";
import { PUBLISHABLE, SECRET } from "../fake-supabase/server";
import { amna, API, expect, rows, signIn, test, unique } from "./helpers";

const message = { full_name: "Security Test", phone: "0300 5550003", message: "A perfectly normal message." };

test("requests from other websites are refused", async ({ request }) => {
  for (const [method, path] of [["post", "/api/contact"], ["post", "/api/custom-requests"], ["post", "/api/orders"], ["post", "/api/push"], ["post", "/api/wishlist"], ["delete", "/api/wishlist"], ["post", "/api/admin/uploads"]] as const)
    expect((await request[method](path, { headers: { origin: "https://evil.example" }, data: message })).status(), path).toBe(403);
});

test("server validates even without the browser form", async ({ request }) => {
  const bad = await request.post("/api/contact", { data: { ...message, email: "nope" } });
  expect(bad.status()).toBe(422);
  expect(((await bad.json()) as { errors: object }).errors).toHaveProperty("email");
  expect((await request.post("/api/contact", { headers: { "content-type": "application/json" }, data: Buffer.from("{oops") })).status()).toBe(400);
  expect((await request.post("/api/wishlist", { data: { ids: [crypto.randomUUID()] } })).status()).toBe(401);
});

test("bots are ignored and repeat senders are slowed down", async ({ request }) => {
  const name = unique("Bot");
  expect((await request.post("/api/contact", { data: { ...message, full_name: name, website: "spam" } })).status()).toBe(200);
  expect((await rows("contact_enquiries")).some((e) => e.full_name === name)).toBe(false);
  const codes: number[] = [];
  for (let i = 0; i < 6; i++) codes.push((await request.post("/api/contact", { data: message })).status());
  expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
});

test("a file that only pretends to be an image is refused", async ({ request }) => {
  const form = { full_name: "Uploader", idempotency_key: crypto.randomUUID(), phone: "03001234567", artwork_type: "Oil painting", budget: "Not sure yet", description: `Not an image at all ${unique("x")}` };
  for (const body of ["<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "<?php echo 1;"]) {
    const res = await request.post("/api/custom-requests", { multipart: { ...form, references: { name: "photo.png", mimeType: "image/png", buffer: Buffer.from(body) } } });
    expect(res.status()).toBe(400);
  }
  expect((await rows("custom_requests")).some((r) => r.description === form.description)).toBe(false);
});

test("sign-in never redirects to another website", async ({ page }) => {
  await signIn(page, amna, `/login?next=${encodeURIComponent("//evil.example/x")}`);
  await expect(page).toHaveURL(/localhost:\d+\/account$/);
});

test("security headers are set and no secret reaches the browser", async ({ page }) => {
  const scripts: string[] = [];
  page.on("response", async (r) => { if (r.url().includes("/_next/static/") && r.url().endsWith(".js")) scripts.push(await r.text().catch(() => "")); });
  const res = await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(res!.headers()).toMatchObject({ "x-frame-options": "DENY", "x-content-type-options": "nosniff" });
  expect(res!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(scripts.length).toBeGreaterThan(3);
  for (const text of [...scripts, await page.content()]) { expect(text).not.toContain(SECRET); expect(text).not.toContain("SUPABASE_SECRET_KEY"); }
});

test("seeding again changes nothing", async () => {
  const before = (await rows("artworks")).filter((a) => a.is_demo).length;
  const output = await new Promise<string>((resolve, reject) => {
    let text = "";
    const child = spawn(process.execPath, ["--import", "tsx", "scripts/seed.ts"], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: API, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE, SUPABASE_SECRET_KEY: SECRET, NEXT_PUBLIC_SUPABASE_ARTWORK_BUCKET: "artwork-images", NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET: "website-media" } });
    child.stdout.on("data", (d: Buffer) => (text += d)); child.on("exit", (code) => (code ? reject(new Error(text)) : resolve(text)));
  });
  expect(output).toContain("0 added, 0 refreshed, 43 already there");
  expect((await rows("artworks")).filter((a) => a.is_demo).length).toBe(before);
});
