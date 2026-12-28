import { addRow, allEmails, amna, artRow, bilal, expect, newArtwork, newPhone, order, orderRow, patchRow, rows, signIn, signInAdmin, test, unique } from "./helpers";

test("a guest buys a piece: checks, reservation, confirmation, email, tracking", async ({ page, browser }) => {
  const art = await newArtwork(), phone = newPhone(), email = `${unique("buyer")}@example.test`;
  await page.goto(`/artwork/${art.slug}`);
  await page.getByRole("link", { name: "Buy now", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/checkout\\?artwork=${art.slug}`));
  await page.getByRole("button", { name: /^Place order/ }).click();
  await expect(page.getByText("Enter your phone or WhatsApp number")).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.getByLabel("Full name").fill("Guest Buyer");
  await page.getByLabel("Phone or WhatsApp").fill("0300 12");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("City").fill("Quetta");
  await expect(page.getByTestId("total")).toHaveText("PKR 40,350");
  await page.getByLabel("City").fill("lahore");
  await expect(page.getByTestId("total")).toHaveText("PKR 40,300");
  await page.getByLabel("Full address").fill("House 7, Example Road, Gulberg");
  await page.getByRole("button", { name: /^Place order/ }).click();
  await expect(page.getByText("Enter a valid number")).toBeVisible();
  await page.getByLabel("Phone or WhatsApp").fill(phone.typed);
  await page.getByRole("button", { name: "Place order, PKR 40,300" }).click();
  await expect(page).toHaveURL(/\/order\/[0-9a-f-]{36}/);
  const number = (await page.getByTestId("order-number").textContent())!;

  const saved = await orderRow(number);
  expect(saved).toMatchObject({ phone: phone.stored, status: "pending_confirmation", payment_status: "unpaid", total: 40300, user_id: null, source: "website" });
  expect(await artRow(art.id)).toMatchObject({ reserved_quantity: 1, stock_quantity: 1, availability: "reserved" });
  const mails = async () => (await allEmails()).filter((m) => m.subject.includes(number));
  await expect.poll(async () => (await mails()).map((m) => String(m.to)).sort()).toEqual([email, "studio@example.test"].sort());
  for (const m of await mails()) expect(m.html).toContain(number);

  // The piece is held, so nobody else can buy it.
  const other = await browser.newPage();
  await other.goto(`/artwork/${art.slug}`);
  await expect(other.getByRole("link", { name: "Buy now", exact: true })).toHaveCount(0);
  await expect(other.getByRole("link", { name: "Request something similar" })).toBeVisible();
  await other.goto(`/checkout?artwork=${art.slug}`);
  await expect(other.getByRole("heading", { name: `${art.title} is not for sale right now` })).toBeVisible();
  await other.goto("/track");
  await other.getByLabel("Order or request number").fill(number.toLowerCase());
  await other.getByLabel("Phone or WhatsApp").fill(phone.typed);
  await other.getByRole("button", { name: "Find it" }).click();
  await expect(other).toHaveURL(new RegExp(`/order/${saved.tracking_token}`));
  await other.close();
});

test("offers, coupons and rules on stacking", async ({ page }) => {
  const plain = await newArtwork(), reduced = await newArtwork({ sale_price: 30000 }), code = unique("SAVE").toUpperCase().slice(0, 24), once = unique("ONCE").toUpperCase().slice(0, 24);
  await addRow("coupons", { code, kind: "percentage", value: 25, max_discount: 8000, min_order: 20000, combines: false });
  await addRow("coupons", { code: once, kind: "amount", value: 1000, usage_limit: 1 });
  await addRow("discounts", { name: unique("Artwork offer"), badge: "Test offer", kind: "percentage", value: 50, scope: "artwork", artwork_id: reduced.id });

  await page.goto(`/checkout?artwork=${plain.slug}`);
  await page.getByLabel("City").fill("Karachi");
  await expect(page.getByTestId("total")).toHaveText("PKR 40,300");
  await page.getByLabel("Coupon").fill("nonsense");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("That code is not valid.")).toBeVisible();
  await page.getByLabel("Coupon").fill(code);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("total")).toHaveText("PKR 32,300"); // 25% is 10,000, capped at 8,000

  const [a, b] = [await order(page.request, plain, { coupon: once }), await order(page.request, await newArtwork(), { coupon: once })];
  expect(a.res.status()).toBe(201);
  expect(await orderRow(a.body.orderNumber)).toMatchObject({ coupon_code: once, coupon_discount: 1000, total: 39300 });
  expect(b.res.status()).toBe(409);
  // The best automatic offer wins (50% beats the sale price), and a non-combining code is refused on top.
  const quote = async (coupon: string) => ((await (await page.request.post("/api/orders/quote", { data: { artwork_id: reduced.id, city: "Karachi", coupon } })).json()) as { quote: Record<string, unknown> }).quote;
  expect(await quote("")).toMatchObject({ unitPrice: 20000, offerLabel: "Test offer", total: 20300 });
  expect(await quote(code)).toMatchObject({ couponDiscount: 0, couponMessage: "That code cannot be used on a piece that is already on offer." });
});

test("the server decides the price and the stock, whatever the browser claims", async ({ request }) => {
  const art = await newArtwork();
  const cheat = await order(request, art, { expected_total: 100, price: 1, unit_price: 1, total: 1 });
  expect(cheat.res.status()).toBe(409);
  expect(cheat.body.message).toContain("price changed");
  expect((await order(request, art, { quantity: 2 })).res.status()).toBe(409);
  expect((await order(request, art, { quantity: -1, expected_total: 0 })).res.status()).toBe(422);
  expect((await order(request, await newArtwork({ is_published: false }), { expected_total: 40300 })).res.status()).toBe(409);
  expect(await artRow(art.id)).toMatchObject({ reserved_quantity: 0 });
});

test("sending twice makes one order; two buyers at once make one sale", async ({ request }) => {
  const art = await newArtwork(), key = crypto.randomUUID(), buyer = { phone: newPhone().typed, idempotency_key: key };
  const [first, again] = await Promise.all([order(request, art, buyer), order(request, art, buyer)]);
  expect([first.res.status(), again.res.status()].sort()).toEqual([200, 201]);
  expect(first.body.orderNumber).toBe(again.body.orderNumber);
  const wanted = await newArtwork();
  const results = await Promise.all(Array.from({ length: 4 }, () => order(request, wanted)));
  expect(results.map((r) => r.res.status()).sort()).toEqual([201, 409, 409, 409]);
  expect(await artRow(wanted.id)).toMatchObject({ reserved_quantity: 1 });
});

test("a failed email never costs an order, and it can be sent again", async ({ page }) => {
  const { body } = await order(page.request, await newArtwork(), { email: `${unique("undeliverable")}@example.test` });
  const saved = await orderRow(body.orderNumber);
  expect(saved.status).toBe("pending_confirmation");
  const log = async () => (await rows("email_logs")).find((l) => l.entity_id === saved.id && l.template === "order_received");
  await expect.poll(async () => (await log())?.status).toBe("failed");
  await signInAdmin(page);
  await page.goto("/admin/logs");
  const row = page.getByRole("row").filter({ hasText: body.orderNumber }).filter({ hasText: "undeliverable" });
  await expect(row).toContainText("The recipient was refused");
  const before = Number((await log())!.attempts);
  await row.getByRole("button", { name: "Send again" }).click();
  await expect.poll(async () => Number((await log())!.attempts)).toBeGreaterThan(before);
});

test.describe("wrong phone number", () => {
  test.use({ allow: [/^404 .*api\/track/] });
  test("tracking gives nothing away", async ({ page, request }) => {
  const { body } = await order(request, await newArtwork());
  await page.goto("/track");
  await page.getByLabel("Order or request number").fill(body.orderNumber);
  await page.getByLabel("Phone or WhatsApp").fill(newPhone().typed);
  const answer = page.waitForResponse("**/api/track");
  await page.getByRole("button", { name: "Find it" }).click();
  expect((await answer).status()).toBe(404);
  expect(await (await answer).text()).not.toContain("Test Buyer");
  expect((await request.get(`/order/${crypto.randomUUID()}`)).status()).toBe(404);
  expect((await request.get(`/order/${body.orderNumber}`)).status()).toBe(404);
});
});

test("an order without an answer is released after its time", async ({ page, request }) => {
  const art = await newArtwork(), { body } = await order(request, art), saved = await orderRow(body.orderNumber);
  await patchRow("orders", saved.id, { reserved_until: "2020-01-01T00:00:00+00:00" });
  await order(request, await newArtwork()); // any new order clears expired ones first
  expect((await orderRow(body.orderNumber)).status).toBe("cancelled");
  expect(await artRow(art.id)).toMatchObject({ availability: "available", reserved_quantity: 0 });
  await page.goto(`/order/${saved.tracking_token}`);
  await expect(page.getByRole("heading", { level: 1, name: "Cancelled" })).toBeVisible();
});

test("a signed-in customer: saved address, own history, own updates", async ({ page, browser }) => {
  const art = await newArtwork(), label = unique("Studio");
  await signIn(page, amna);
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/account/addresses");
  await page.getByLabel("Name for this address").fill(label);
  await page.getByLabel("Full name").fill("Amna Test");
  await page.getByLabel("Phone or WhatsApp").fill(newPhone().typed);
  await page.getByLabel("City").fill("Multan");
  await page.getByLabel("Full address").fill("House 9, Saved Street");
  await page.getByRole("button", { name: /address/ }).last().click();
  await expect(page.getByText(label)).toBeVisible();
  await page.goto(`/checkout?artwork=${art.slug}`);
  const saved = page.getByLabel("Saved address");
  await saved.selectOption((await saved.locator("option").filter({ hasText: label }).getAttribute("value"))!);
  await expect(page.getByLabel("City")).toHaveValue("Multan");
  await page.getByRole("button", { name: /^Place order/ }).click();
  await expect(page).toHaveURL(/\/order\//);
  const number = (await page.getByTestId("order-number").textContent())!;
  await page.goto("/account/orders");
  await expect(page.getByText(number)).toBeVisible();
  await page.goto("/account/notifications");
  await expect(page.getByText(`Order received: ${number}`)).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await signIn(other, bilal);
  await expect(other).toHaveURL(/\/account$/);
  await other.goto("/account/orders");
  await expect(other.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(other.getByText(number)).toHaveCount(0);
  await other.context().close();
});

test("custom request from an artwork page carries the artwork, for a guest", async ({ page }) => {
  const phone = newPhone();
  await page.goto("/artwork/copper-lake");
  await page.getByRole("link", { name: "Request custom artwork" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/custom-art\?artwork=copper-lake/);
  await expect(page.getByText("Inspired by Copper Lake")).toBeVisible();
  await page.getByLabel("Full name").fill("Guest Dreamer");
  await page.getByLabel("Phone or WhatsApp").fill(phone.typed);
  await page.getByLabel("Type of artwork").selectOption("Landscape painting");
  await page.getByLabel("What would you like painted?").fill("The same lake, but at night.");
  await page.getByRole("button", { name: "Send request" }).click();
  const reference = (await page.getByTestId("reference").textContent())!;
  expect(reference).toMatch(/^REQ-\d{6}-[0-9A-Z]{6}$/);
  const link = new URL((await page.getByRole("link", { name: "Continue on WhatsApp" }).getAttribute("href"))!);
  expect(link.searchParams.get("text")).toContain(reference);
  expect((await rows("custom_requests")).find((r) => r.reference === reference)).toMatchObject({ phone: phone.stored, artwork_title: "Copper Lake", user_id: null, status: "new" });
  if ((process.env.E2E_EMAIL ?? "on") === "on") await expect.poll(async () => (await allEmails()).some((m) => m.subject.includes(reference))).toBe(true);
  await page.goto("/track");
  await page.getByLabel("Order or request number").fill(reference);
  await page.getByLabel("Phone or WhatsApp").fill(phone.typed);
  await page.getByRole("button", { name: "Find it" }).click();
  await expect(page.getByRole("heading", { name: "New request" })).toBeVisible();
});
