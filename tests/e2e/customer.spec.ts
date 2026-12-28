import { amna, API, bilal, expect, mailFor, photo, rows, signIn, storedFiles, test, unique } from "./helpers";

test("sign up, confirm by email, sign out and sign in again", async ({ page }) => {
  const email = `${unique("new")}@example.test`, password = "new-customer-1";
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("New Customer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 10 characters")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await signIn(page, { email, password });
  await expect(page.getByText("Confirm your email address first")).toBeVisible();
  const [message] = await mailFor(email);
  await page.goto(`/auth/confirm?token_hash=${message!.token_hash}&type=signup&next=/account`);
  await expect(page.getByText("Hello, New")).toBeVisible();
  const profile = (await rows("profiles")).find((p) => p.email === email)!;
  expect((await rows("user_roles")).find((r) => r.user_id === profile.id)!.role).toBe("customer");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=/);
  await signIn(page, { email, password }, "/login?next=/wishlist");
  await expect(page).toHaveURL(/\/wishlist$/);
});

test("wrong password gets a clear, neutral message", async ({ page }) => {
  await signIn(page, { email: amna.email, password: "wrong-password" });
  await expect(page.getByRole("alert").filter({ hasText: "do not match" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(amna.email);
});

test("password reset link works once", async ({ page, browser }) => {
  const email = `${unique("reset")}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Reset Person");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("first-password-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const reset = (await mailFor(email)).find((m) => m.type === "recovery")!;
  expect(reset.redirect_to).toContain("/auth/confirm?next=%2Freset-password");
  const link = `/auth/confirm?token_hash=${reset.token_hash}&type=recovery`;
  await page.goto(link);
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("New password", { exact: true }).fill("second-password-2");
  await page.getByLabel("Repeat new password").fill("second-password-3");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("The two passwords do not match")).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("second-password-2");
  await page.getByLabel("Repeat new password").fill("second-password-2");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password has been changed")).toBeVisible();

  const fresh = await browser.newPage();
  await fresh.goto(link);
  await expect(fresh.getByText("reset link has expired or was already used")).toBeVisible();
  await signIn(fresh, { email, password: "second-password-2" });
  await expect(fresh).toHaveURL(/\/account$/);
  await fresh.close();
});

test("unknown address gets the same reset answer", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("nobody@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
});

test("guest wishlist survives reload and moves into the account", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: "Save Apple Blossom to wishlist" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Save Apple Blossom to wishlist" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/wishlist");
  await expect(page.getByText("This list is saved on this device")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Apple Blossom" })).toBeVisible();

  await signIn(page, bilal, "/login?next=/wishlist");
  await expect(page).toHaveURL(/\/wishlist$/);
  await expect(page.getByRole("heading", { name: "Apple Blossom" })).toBeVisible();
  const bilalId = (await rows("profiles")).find((p) => p.email === bilal.email)!.id;
  await expect.poll(async () => (await rows("wishlists")).filter((w) => w.user_id === bilalId).length).toBe(1);
  await page.reload();
  await page.getByRole("button", { name: "Save Apple Blossom to wishlist" }).click();
  await expect(page.getByRole("heading", { name: "Nothing saved yet" })).toBeVisible();
  await expect.poll(async () => (await rows("wishlists")).filter((w) => w.user_id === bilalId).length).toBe(0);
});

test("contact form validates, then stores the enquiry with its artwork", async ({ page }) => {
  const name = unique("Visitor");
  await page.goto("/contact?artwork=low-tide");
  await expect(page.getByText("You are asking about")).toBeVisible();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone or WhatsApp").fill("12345");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter a valid number")).toBeVisible();
  await page.getByLabel("Phone or WhatsApp").fill("0300-555 0002");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Your message is with the artist" })).toBeVisible();
  const saved = (await rows("contact_enquiries")).find((e) => e.full_name === name)!;
  expect(saved).toMatchObject({ phone: "+923005550002", email: null, status: "new", subject: "Enquiry about Low Tide" });
  expect(saved.artwork_id).toBe((await rows("artworks")).find((a) => a.slug === "low-tide")!.id);
});

test("commission request with a photograph stays private to its owner", async ({ page, browser }) => {
  const description = `A portrait of my grandmother. ${unique("ref")}`;
  await signIn(page, amna);
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/custom-art#request");
  await expect(page.getByLabel("Email")).toHaveValue(amna.email);
  await page.getByLabel("Phone or WhatsApp").fill("0300 1234567");
  await page.getByLabel("Type of artwork").selectOption("Portrait from a photograph");
  await page.getByLabel("Budget").selectOption("Not sure yet");
  await page.getByLabel("What would you like painted?").fill(description);
  await page.locator('input[type="file"]').setInputFiles([photo]);
  await expect(page.getByRole("button", { name: "Remove worn-brushes.webp" })).toBeVisible();
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("heading", { name: "Your request has arrived" })).toBeVisible();

  const saved = (await rows("custom_requests")).find((r) => r.description === description)!;
  expect(saved.user_id).toBeTruthy();
  const path = (await rows("custom_request_images")).find((i) => i.request_id === saved.id)!.storage_path as string;
  expect(await storedFiles()).toContain(`commission-references/${path}`);
  expect((await page.request.get(`${API}/storage/v1/object/public/commission-references/${path}`)).status()).toBe(400);
  await page.goto("/account/requests");
  await expect(page.getByText(description)).toBeVisible();
  await expect(page.getByAltText("Your reference 1").first()).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signIn(other, bilal);
  await expect(other).toHaveURL(/\/account$/);
  await other.goto("/account/requests");
  await expect(other.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(other.getByText(description)).toHaveCount(0);
  await other.context().close();
});

test("profile edits are saved", async ({ page }) => {
  await signIn(page, amna);
  await page.getByLabel("City").fill("Lahore");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Your details are saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("City")).toHaveValue("Lahore");
});
