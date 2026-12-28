import { admin, allEmails, API, direct, expect, newArtwork, newPhone, order, orderRow, rows, signInAdmin, test, unique } from "./helpers";

// How the server was started (tests/fake-supabase/start.ts): "on", "off" or "no-keys".
const email = process.env.E2E_EMAIL ?? "on", push = process.env.E2E_PUSH ?? "on";

test("an order is saved and shown live, and each channel does only what its switch says", async ({ page, request }) => {
  const device = (await (await fetch(`${API}/_test/push-device`)).json()) as { endpoint: string; keys: { p256dh: string; auth: string } };
  await (await direct(admin))("rpc/save_push_subscription", "POST", { p_endpoint: device.endpoint, p_p256dh: device.keys.p256dh, p_auth: device.keys.auth, p_device: "Test phone" });
  await signInAdmin(page);
  await page.goto("/admin/orders");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close notifications" }).click();

  const { res, body } = await order(request, await newArtwork(), { email: `${unique("channel")}@example.test` });
  expect(res.ok()).toBe(true);
  await expect(page.getByText(`New order ${body.orderNumber}`).filter({ visible: true }).first()).toBeVisible();
  const saved = await orderRow(body.orderNumber), name = unique("Sender");
  expect((await request.post("/api/contact", { data: { full_name: name, phone: newPhone().typed, email: "", subject: "Framing", message: "Do you frame the pieces you sell?", company: "" } })).ok()).toBe(true);
  expect((await rows("contact_enquiries")).some((e) => e.full_name === name)).toBe(true);

  const logs = async () => (await rows("email_logs")).filter((l) => l.entity_id === saved.id).map((l) => l.status);
  const mails = async () => (await allEmails()).filter((m) => m.subject.includes(body.orderNumber)).length;
  const pushes = async () => ((await (await fetch(`${API}/_test/pushes`)).json()) as { endpoint: string; message: { title: string } }[]).filter((p) => p.endpoint === device.endpoint && p.message.title.includes(body.orderNumber)).length;
  await expect.poll(pushes).toBe(push === "on" ? 1 : 0);
  // Without ADMIN_NOTIFICATION_EMAIL there is nobody to write to at the studio, so only the customer's is listed.
  await expect.poll(logs).toEqual({ on: ["sent", "sent"], "no-keys": ["skipped"], off: [] }[email]);
  await page.waitForTimeout(1500); // Time for anything that should not have happened.
  expect(await mails()).toBe(email === "on" ? 2 : 0);
  if (email === "off") expect(await rows("email_logs")).toEqual([]);
  expect(await pushes()).toBe(push === "on" ? 1 : 0);
});

test("the pages say which channels are off, and the app can always be installed", async ({ page, request }) => {
  await page.goto(`/checkout?artwork=${(await newArtwork()).slug}`);
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByText("updates by email")).toHaveCount(email === "off" ? 0 : 1);

  await signInAdmin(page);
  await page.goto("/admin/logs");
  const button = page.getByRole("button", { name: /^Send a test to/ });
  await (email === "on" ? expect(button).toBeEnabled() : expect(button).toBeDisabled());
  await expect(page.getByText("Email notifications are disabled.")).toHaveCount(email === "off" ? 1 : 0);
  await expect(page.getByText("cannot send: RESEND_API_KEY is empty, RESEND_FROM_EMAIL is empty")).toHaveCount(email === "no-keys" ? 1 : 0);

  await page.goto("/admin/app");
  await expect(page.getByText("opens from its own icon")).toBeVisible();
  await expect(page.getByText("Push notifications are disabled.")).toHaveCount(push === "off" ? 1 : 0);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  expect((await request.get("/admin/manifest.webmanifest")).ok()).toBe(true);
  if (push === "off") {
    const answer = await page.request.post("/api/push", { data: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "x".repeat(30), auth: "y".repeat(16) } } });
    expect([answer.status(), ((await answer.json()) as { registered: boolean }).registered]).toEqual([200, false]);
    expect((await rows("push_subscriptions")).some((s) => s.endpoint === "https://fcm.googleapis.com/fcm/send/abc")).toBe(false);
  }
});
