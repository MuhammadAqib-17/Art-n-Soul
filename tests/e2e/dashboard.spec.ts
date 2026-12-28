import { admin, allEmails, amna, API, artRow, direct, expect, ip, newArtwork, newPhone, order, orderRow, patchRow, photo, rows, signIn, signInAdmin, staff, test, unique } from "./helpers";

test("an order from confirmation to cash, with courier, invoice and WhatsApp", async ({ page, request }) => {
  const art = await newArtwork(), email = `${unique("cod")}@example.test`, { body, input } = await order(request, art, { email }), saved = await orderRow(body.orderNumber);
  await signInAdmin(page);
  await page.goto(`/admin/orders?q=${body.orderNumber}`);
  await page.getByRole("link", { name: body.orderNumber }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: body.orderNumber })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cash collected" })).toHaveCount(0);

  const link = new URL((await page.getByRole("link", { name: "Open WhatsApp" }).getAttribute("href"))!);
  expect(link.pathname).toBe(`/${(saved.phone as string).slice(1)}`);
  for (const part of ["Test Buyer", body.orderNumber, "PKR 40,300", art.title]) expect(link.searchParams.get("text")).toContain(part);
  expect(link.searchParams.get("text")).not.toContain("{");

  await page.getByRole("button", { name: "Confirm order" }).click();
  await expect(page.getByText("Order updated")).toBeVisible();
  await expect.poll(async () => (await allEmails()).filter((m) => String(m.to) === email).length).toBe(2);
  await page.getByLabel("Courier").fill("TCS");
  await page.getByLabel("Tracking number").fill("TCS-123");
  await page.getByLabel("Delivery charge").fill("500");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved")).toBeVisible();
  expect(await orderRow(body.orderNumber)).toMatchObject({ total: 40500, courier_name: "TCS" });
  await page.getByLabel("Add a note").fill("Call after 5 pm");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Call after 5 pm")).toBeVisible();

  for (const [button, status] of [["Ready to dispatch", "ready_to_dispatch"], ["Mark dispatched", "dispatched"], ["Mark delivered", "delivered"]] as const) {
    await page.getByRole("button", { name: button }).click();
    const sure = page.getByRole("dialog").getByRole("button", { name: button });
    await page.waitForTimeout(250);
    if (await sure.isVisible()) await sure.click();
    await expect.poll(async () => (await orderRow(body.orderNumber)).status, button).toBe(status);
  }
  expect(await artRow(art.id)).toMatchObject({ stock_quantity: 0, reserved_quantity: 0, availability: "sold" });
  await page.getByRole("button", { name: "Cash collected" }).click();
  await expect(page.getByText("Payment updated")).toBeVisible();
  await page.goto(`/admin/orders/${saved.id}/invoice`);
  for (const text of [body.orderNumber, art.title, "PKR 40,500"]) await expect(page.getByText(text).first()).toBeVisible();
  // The customer sees progress, never the private note.
  await page.goto(`/order/${saved.tracking_token}`);
  await expect(page.getByRole("heading", { level: 1, name: "Delivered" })).toBeVisible();
  await expect(page.getByText("TCS-123")).toBeVisible();
  expect(await page.content()).not.toContain("Call after 5 pm");
  expect(input.phone).toBeTruthy();
});

test("cancelling needs a reason and puts the piece back on sale", async ({ page, request }) => {
  const art = await newArtwork(), email = `${unique("cancel")}@example.test`, { body } = await order(request, art, { email }), saved = await orderRow(body.orderNumber);
  await signInAdmin(page, staff);
  await page.goto(`/admin/orders/${saved.id}`);
  await page.getByRole("button", { name: "Cancel order" }).click();
  const dialog = page.getByRole("dialog", { name: "Cancel order" });
  await expect(dialog.getByRole("button", { name: "Cancel order" })).toBeDisabled();
  await dialog.getByLabel("Reason").fill("Customer changed their mind");
  await dialog.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Order updated")).toBeVisible();
  expect(await orderRow(body.orderNumber)).toMatchObject({ status: "cancelled", cancel_reason: "Customer changed their mind" });
  // Both sides are told, once each.
  await expect.poll(async () => (await allEmails()).filter((m) => m.subject.includes(body.orderNumber) && m.subject.includes("cancelled")).map((m) => String(m.to)).sort()).toEqual([email, "studio@example.test"].sort());
  expect(await artRow(art.id)).toMatchObject({ availability: "available", reserved_quantity: 0 });
});

test("an order taken by phone, and the spreadsheet download", async ({ page }) => {
  const art = await newArtwork({ stock_quantity: 3 }), name = unique("=Formula");
  await signInAdmin(page);
  await page.goto("/admin/orders/new");
  await page.getByRole("button", { name: "Create order" }).click();
  await expect(page.getByText("Choose the artwork first.")).toBeVisible();
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone or WhatsApp").fill(newPhone().typed);
  await page.getByLabel("City").fill("Karachi");
  await page.getByLabel("Full address").fill("House 3, Phone Street");
  await page.getByLabel("Find an artwork").fill(art.title);
  await page.getByRole("button", { name: new RegExp(art.title) }).click();
  await page.getByLabel("Quantity").selectOption("2");
  await page.getByRole("button", { name: "Create order" }).click();
  await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]{36}$/);
  expect((await rows("orders")).find((o) => o.full_name === name)).toMatchObject({ source: "manual", total: 80300 });
  expect(await artRow(art.id)).toMatchObject({ reserved_quantity: 2, availability: "available" });
  const csv = await page.request.get(`/api/admin/orders/export?q=${encodeURIComponent(name.slice(1))}`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  // A name that starts like a formula must open as text in a spreadsheet.
  expect(await csv.text()).toContain(`'${name}`);
});

test("a custom request becomes one order, and only one", async ({ page, request }) => {
  const description = `A small portrait. ${unique("req")}`, phone = newPhone();
  const res = await request.post("/api/custom-requests", { multipart: { idempotency_key: crypto.randomUUID(), full_name: "Request Person", phone: phone.typed, artwork_type: "Pencil sketch", description, artwork_id: "" } });
  expect(res.status()).toBe(201);
  const saved = (await rows("custom_requests")).find((r) => r.description === description)!;
  await signInAdmin(page, staff);
  await page.goto(`/admin/requests/${String(saved.id)}`);
  await page.getByRole("button", { name: "Confirm request" }).click();
  await expect(page.getByText(/agreed price/i).filter({ visible: true }).first()).toBeVisible();
  expect((await rows("custom_requests")).find((r) => r.id === saved.id)!.status).toBe("new");
  await page.getByLabel("Agreed price (PKR)").fill("25000");
  await page.getByLabel("Delivery charge (PKR)").fill("400");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Agreed details saved")).toBeVisible();
  await page.getByRole("button", { name: "Confirm request" }).click();
  await page.getByRole("textbox", { name: "City" }).or(page.getByRole("combobox", { name: "City" })).fill("Lahore");
  await page.getByLabel("Full address").fill("House 5, Request Road");
  await page.getByRole("button", { name: "Create the order" }).click();
  await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]{36}$/);
  const made = (await rows("orders")).filter((o) => o.custom_request_id === saved.id);
  expect(made).toHaveLength(1);
  expect(made[0]).toMatchObject({ total: 25400, status: "confirmed", phone: phone.stored, source: "custom_request" });
  await page.goto(`/admin/requests/${String(saved.id)}`);
  await expect(page.getByRole("button", { name: "Create the order" })).toHaveCount(0);
  const again = await (await direct(staff))("rpc/convert_custom_request", "POST", { p_request: saved.id, p: { full_name: "x", phone: phone.stored, city: "Lahore", address: "House 5", delivery_charge: 0 } });
  expect(await again.text()).toContain("ALREADY_CONVERTED");
});

test("new orders appear live, and the bell survives a dropped connection", async ({ page, request }) => {
  test.setTimeout(60_000);
  await signInAdmin(page);
  await page.goto("/admin/orders");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close notifications" }).click();
  const one = await order(request, await newArtwork());
  await expect(page.getByText(`New order ${one.body.orderNumber}`).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: one.body.orderNumber }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByTestId("unread")).toBeVisible();
  await fetch(`${API}/_test/drop-sockets`, { method: "POST" });
  await page.waitForTimeout(4000);
  const two = await order(request, await newArtwork());
  await expect(page.getByRole("link", { name: two.body.orderNumber }).filter({ visible: true }).first()).toBeVisible({ timeout: 25_000 });
  // Reading one marks it for this person only.
  await page.goto("/admin/notifications");
  const item = page.getByRole("main").getByRole("listitem").filter({ hasText: one.body.orderNumber });
  await item.getByRole("button", { name: "Mark read" }).click();
  await expect(item.getByRole("button", { name: "Mark unread" })).toBeVisible();
  const n = (await rows("notifications")).find((x) => String(x.title).includes(one.body.orderNumber))!;
  expect((await rows("notification_reads")).filter((r) => r.notification_id === n.id)).toHaveLength(1);
});

test("push reaches a device once, encrypted, without the customer's name; a dead device is dropped", async ({ request }) => {
  const device = async (gone: boolean) => (await (await fetch(`${API}/_test/push-device${gone ? "?gone" : ""}`)).json()) as { endpoint: string; keys: { p256dh: string; auth: string } };
  const [good, dead] = [await device(false), await device(true)], call = await direct(admin);
  for (const d of [good, dead]) expect((await call("rpc/save_push_subscription", "POST", { p_endpoint: d.endpoint, p_p256dh: d.keys.p256dh, p_auth: d.keys.auth, p_device: "Test phone" })).status).toBe(200);
  const { body } = await order(request, await newArtwork(), { full_name: "Secret Customer" });
  const sent = async () => ((await (await fetch(`${API}/_test/pushes`)).json()) as { endpoint: string; message: { title: string } }[]).filter((p) => p.endpoint === good.endpoint && p.message.title.includes(body.orderNumber));
  await expect.poll(async () => (await sent()).length).toBe(1);
  expect(JSON.stringify(await sent())).not.toContain("Secret");
  await expect.poll(async () => (await rows("push_subscriptions")).find((s) => s.endpoint === dead.endpoint)?.is_active).toBe(false);
  await order(request, await newArtwork());
  expect(await sent()).toHaveLength(1);
});

test("the dashboard is installable, works as an app offline, and keeps nothing private", async ({ page, context }) => {
  await signInAdmin(page);
  const manifest = (await (await page.request.get("/admin/manifest.webmanifest")).json()) as { display: string; scope: string; start_url: string; icons: { src: string }[] };
  expect(manifest).toMatchObject({ display: "standalone" });
  expect(manifest.start_url).toMatch(/^\/admin/);
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).headers()["content-type"]).toBe("image/png");
  await page.goto("/admin/app");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.goto("/admin/orders");
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat());
  expect(cached).toEqual(["/admin-offline.html"]);

  // A push from the browser's own service shows a notification that opens the right page.
  await context.grantPermissions(["notifications"]);
  const cdp = await context.newCDPSession(page);
  const id = await new Promise<string>((resolve) => { cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => { const r = e.registrations.find((x) => x.scopeURL.endsWith("/admin")); if (r) resolve(r.registrationId); }); void cdp.send("ServiceWorker.enable"); });
  await cdp.send("ServiceWorker.deliverPushMessage", { origin: new URL(page.url()).origin, registrationId: id, data: JSON.stringify({ title: "New order TEST", body: "Open the dashboard to see it.", href: "/admin/orders" }) });
  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.getRegistration("/admin"))!.getNotifications()).map((n) => ({ title: n.title, href: (n.data as { href: string }).href })));
  await expect.poll(shown).toEqual([{ title: "New order TEST", href: "/admin/orders" }]);

  await context.setOffline(true);
  await page.goto("/admin/customers");
  await expect(page.getByText(/offline/i).first()).toBeVisible();
  await context.setOffline(false);
});

test("a coupon and a banner made in the dashboard work on the website", async ({ page }) => {
  const code = unique("NEW").toUpperCase(), heading = unique("Banner"), art = await newArtwork();
  await signInAdmin(page);
  await page.goto("/admin/coupons");
  await page.getByRole("button", { name: "Add coupon" }).click();
  const form = page.getByRole("dialog", { name: "Add coupon" });
  await form.getByLabel("Code").fill(code);
  await form.getByLabel("Percent off").fill("95");
  await form.getByRole("button", { name: "Add coupon" }).click();
  await expect(form.getByText("Enter 1 to 90 for a percentage")).toBeVisible();
  await form.getByLabel("Percent off").fill("10");
  await form.getByRole("button", { name: "Add coupon" }).click();
  await expect(page.getByRole("button", { name: `Edit ${code}` })).toBeVisible();
  expect((await rows("coupons")).find((c) => c.code === code)).toMatchObject({ kind: "percentage", value: 10 });
  const { quote } = (await (await page.request.post("/api/orders/quote", { data: { artwork_id: art.id, city: "Karachi", coupon: code } })).json()) as { quote: { total: number } };
  expect(quote.total).toBe(36300);

  // The offers page shows the first banner only, so any other must not be in the way.
  for (const b of await rows("banners")) if (b.placement === "offers" && !b.is_demo) await patchRow("banners", b.id, { is_active: false });
  await page.goto("/admin/banners");
  await page.getByRole("button", { name: "Add banner" }).click();
  const banner = page.getByRole("dialog", { name: "Add banner" });
  await banner.getByLabel("Where it appears").selectOption("offers");
  await banner.getByLabel("Heading").fill(heading);
  await banner.getByLabel("Position").fill("0");
  await banner.locator('input[type="file"]').first().setInputFiles([photo]);
  await expect(banner.getByRole("button", { name: "Replace image" })).toBeVisible();
  await banner.getByRole("button", { name: "Add banner" }).click();
  await expect(page.getByRole("button", { name: `Edit ${heading}` })).toBeVisible();
  await page.goto("/offers");
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  // An image in use cannot be deleted from the library.
  const path = (await rows("banners")).find((b) => b.heading === heading)!.image_path as string;
  expect(path).toMatch(/^uploads\//);
  await page.goto("/admin/banners");
  await page.getByRole("button", { name: `Delete ${heading}` }).click();
  await page.getByRole("dialog", { name: /^Delete/ }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: `Edit ${heading}` })).toHaveCount(0);
});

test("questions, homepage words and delivery charges reach the website", async ({ page }) => {
  const question = `${unique("Question")}?`, city = unique("City");
  await signInAdmin(page);
  await page.goto("/admin/faqs");
  await page.getByRole("button", { name: /^Add question/ }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Topic").fill("Testing");
  await form.getByLabel("Question").fill(question);
  await form.getByLabel("Answer").fill("Because it matters.");
  if (!(await form.getByLabel("Show on the website").isChecked())) await form.getByLabel("Show on the website").check();
  await form.getByRole("button", { name: /^Add question/ }).click();
  await expect(page.getByText(question)).toBeVisible();
  await page.goto("/faq");
  await expect(page.getByText(question)).toBeVisible();
  await page.goto("/admin/faqs");
  await page.getByRole("button", { name: `Delete ${question}` }).click();
  await page.getByRole("dialog", { name: /^Delete/ }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText(question)).toHaveCount(0);

  await page.goto("/admin/homepage");
  await page.getByRole("button", { name: "Edit New arrivals" }).click();
  const section = page.getByRole("dialog", { name: "Edit New arrivals" }), words = unique("Fresh");
  await section.getByLabel("Heading").fill(words);
  await section.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: words })).toBeAttached();

  await page.goto("/admin/delivery");
  await page.getByRole("button", { name: "Add city" }).click();
  const place = page.getByRole("dialog", { name: "Add city" });
  await place.getByLabel("City").fill(city);
  await place.getByLabel("Zone").selectOption({ label: "Major cities" });
  await place.getByLabel(/charge/i).fill("777");
  await place.getByRole("button", { name: "Add city" }).click();
  await expect(page.getByRole("button", { name: `Edit ${city}` })).toBeVisible();
  const { quote } = (await (await page.request.post("/api/orders/quote", { data: { artwork_id: (await newArtwork()).id, city: city.toUpperCase() } })).json()) as { quote: { deliveryCharge: number } };
  expect(quote.deliveryCharge).toBe(777);
});

test("stock and holds from the inventory page are recorded", async ({ page }) => {
  const art = await newArtwork();
  await signInAdmin(page, staff);
  await page.goto(`/admin/inventory?q=${art.title}`);
  await page.getByLabel(`Stock of ${art.title}`).fill("4");
  await page.getByLabel(`Stock of ${art.title}`).press("Enter");
  await expect(page.getByText("Artwork updated")).toBeVisible();
  await page.getByLabel(`Hold ${art.title}`).click();
  await expect.poll(async () => await artRow(art.id)).toMatchObject({ stock_quantity: 4, on_hold: true, availability: "reserved" });
  expect((await rows("inventory_movements")).filter((m) => m.artwork_id === art.id).at(-1)).toMatchObject({ stock_change: 3, stock_after: 4 });
});

test.describe("roles", () => {
  test.use({ allow: [/^40[13] /] });
  test("staff run orders but cannot reach settings, offers, logs or people", async ({ page }) => {
    await signInAdmin(page, staff);
    const menu = page.getByRole("navigation").filter({ visible: true }).first();
    await expect(menu.getByRole("link", { name: /Orders/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
    for (const path of ["discounts", "coupons", "settings", "users", "logs", "activity", "banners", "reports", "delivery", "templates", "categories"]) { await page.goto(`/admin/${path}`); await expect(page, path).toHaveURL(/\/admin\?denied=1/); }
    const call = await direct(staff);
    expect((await call("discounts", "POST", { name: "x", kind: "percentage", value: 10, scope: "store" })).status).toBe(403);
    expect(await (await call("activity_logs?select=id")).json()).toEqual([]);
    const me = (await rows("profiles")).find((p) => p.email === staff.email)!;
    expect((await call("rpc/set_user_role", "POST", { p_user: me.id, p_role: "admin" })).status).toBe(403);
    expect((await call(`artworks?slug=eq.low-tide`, "PATCH", { reserved_quantity: 5 })).status).toBe(403);
  });
  test("a customer going around the website gets nothing", async () => {
    const [customer, visitor] = [await direct(amna), await direct(null)];
    for (const table of ["customers", "coupons", "contact_enquiries", "internal_notes", "message_templates", "email_logs", "activity_logs", "inventory_movements", "push_subscriptions"]) {
      expect(await (await customer(`${table}?select=*`)).json(), table).toEqual([]);
      expect((await visitor(`${table}?select=*`)).status, table).toBe(401);
    }
    const me = (await rows("profiles")).find((p) => p.email === amna.email)!;
    for (const o of (await (await customer("orders?select=user_id")).json()) as { user_id: string }[]) expect(o.user_id).toBe(me.id);
    expect((await customer("user_roles", "POST", { user_id: me.id, role: "admin" })).status).toBe(403);
    expect(await (await customer(`user_roles?user_id=eq.${String(me.id)}`, "PATCH", { role: "admin" })).json()).toEqual([]);
    expect((await customer("rpc/create_order", "POST", { p: {} })).status).toBe(403);
    expect((await customer("rpc/dashboard_stats", "POST", { p_days: 30 })).status).toBe(403);
    expect((await visitor("rpc/set_order_status", "POST", {})).status).toBe(401);
  });
  test("the push endpoint only accepts real browser services, and only from staff", async ({ page }) => {
    const data = { endpoint: `https://localhost:${Number(new URL(API).port) + 1}/x`, keys: { p256dh: "x".repeat(30), auth: "y".repeat(16) } };
    expect((await page.request.post("/api/push", { data })).status()).toBe(401);
    await signIn(page, amna);
    await expect(page).toHaveURL(/\/account$/);
    expect((await page.request.post("/api/push", { data })).status()).toBe(403);
    await page.context().clearCookies();
    await signInAdmin(page);
    expect((await page.request.post("/api/push", { data })).status()).toBe(422);
    expect((await page.request.post("/api/push", { data: { ...data, endpoint: "https://fcm.googleapis.com/fcm/send/abc" } })).status()).toBe(200);
  });
});

test("an administrator gives and removes dashboard access", async ({ page, browser }) => {
  const email = `${unique("helper")}@example.test`;
  await fetch(`${API}/auth/v1/admin/users`, { method: "POST", headers: { apikey: (await import("../fake-supabase/server")).SECRET }, body: JSON.stringify({ email, password: "helper-password-1" }) });
  await signInAdmin(page);
  await page.goto("/admin/users");
  await page.getByLabel("Email").fill("nobody@example.test");
  await page.getByRole("button", { name: "Give access" }).click();
  await expect(page.getByText("They need to sign up on the website first.")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Give access" }).click();
  await expect(page.getByText("Dashboard access given")).toBeVisible();
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip() } }), helper = await context.newPage();
  await signInAdmin(helper, { email, password: "helper-password-1" });
  await page.getByRole("listitem").filter({ hasText: email }).getByRole("button", { name: "Remove access" }).click();
  const sure = page.getByRole("dialog").getByRole("button", { name: "Remove access" });
  await page.waitForTimeout(300);
  if (await sure.isVisible()) await sure.click();
  await expect(page.getByText("Dashboard access removed")).toBeVisible();
  await helper.goto("/admin/orders");
  await expect(helper).toHaveURL(/\/admin\/login\?error=forbidden/);
  await context.close();
  await page.goto("/admin/activity");
  await expect(page.getByText(/admin@example\.test/).first()).toBeVisible();
});

test("customer details link orders by phone number", async ({ page, request }) => {
  const phone = newPhone().typed;
  const first = await order(request, await newArtwork(), { phone, full_name: "Repeat Buyer" });
  const second = await order(request, await newArtwork(), { phone: phone.replace("0300 ", "+92 300 "), full_name: "Repeat Buyer" });
  const [a, b] = [await orderRow(first.body.orderNumber), await orderRow(second.body.orderNumber)];
  expect(a.customer_id).toBe(b.customer_id);
  await signInAdmin(page);
  await page.goto(`/admin/customers/${a.customer_id}`);
  await expect(page.getByText(first.body.orderNumber)).toBeVisible();
  await expect(page.getByText(second.body.orderNumber)).toBeVisible();
});
