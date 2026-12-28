import { amna, expect, photo, rows, signIn, signInAdmin, storedFiles, test, unique } from "./helpers";

test("artwork: create with an image, edit, publish rules, delete", async ({ page, browser }) => {
  const title = unique("Test Painting");
  await signInAdmin(page);
  await page.goto("/admin/artworks/new");
  await page.getByRole("button", { name: "Add artwork" }).click();
  await expect(page.getByText("Enter a title")).toBeVisible();
  await expect(page.getByText("Add at least one image before publishing")).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByLabel("Description", { exact: true }).first().fill("First paragraph.\n\nSecond paragraph.");
  await page.getByLabel("Medium").fill("Oil");
  await page.getByLabel("Width (cm)").fill("60.5");
  await page.getByLabel("Height (cm)").fill("40");
  await page.getByLabel("Price (PKR)", { exact: true }).fill("55,000");
  await page.getByLabel("Category").selectOption({ label: "Landscapes" });
  await page.getByRole("checkbox", { name: "After Dark" }).check();
  await page.locator('input[type="file"]').setInputFiles([photo]);
  await page.getByLabel("Main image description").fill("A test picture");
  await page.getByRole("button", { name: "Add artwork" }).click();
  await expect(page).toHaveURL(/\/admin\/artworks\/[0-9a-f-]{36}$/);

  const slug = (await rows("artworks")).find((a) => a.title === title)!.slug as string;
  const visitor = await browser.newPage();
  await visitor.goto(`/artwork/${slug}`);
  await expect(visitor.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(visitor.getByText("PKR 55,000").first()).toBeVisible();
  await expect(visitor.getByText("60.5 × 40 cm").first()).toBeVisible();
  await expect(visitor.getByText("Demonstration listing")).toHaveCount(0);
  await visitor.goto("/collections/after-dark");
  await expect(visitor.getByRole("heading", { name: title })).toBeVisible();

  await page.getByLabel("Price (PKR)", { exact: true }).fill("60000");
  await page.getByLabel("Discounted price (PKR)").fill("60000");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("must be lower than the original price")).toBeVisible();
  await page.getByLabel("Discounted price (PKR)").fill("");
  await page.getByLabel("In stock").fill("0");
  await page.getByRole("checkbox", { name: "After Dark" }).uncheck();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Artwork saved")).toBeVisible();
  await visitor.goto(`/artwork/${slug}`);
  await expect(visitor.getByText("PKR 60,000").first()).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Request something similar" })).toBeVisible();

  // Straight from the list: hide it, and it disappears for visitors.
  await page.goto(`/admin/artworks?q=${encodeURIComponent(title)}`);
  await page.getByRole("checkbox", { name: `Show ${title} in the shop` }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  expect((await visitor.goto(`/artwork/${slug}`))!.status()).toBe(404);
  await visitor.close();

  const id = (await rows("artworks")).find((a) => a.title === title)!.id;
  const file = (await rows("artwork_images")).find((i) => i.artwork_id === id)!.storage_path as string;
  expect(await storedFiles()).toContain(`artwork-images/${file}`);
  await page.getByRole("button", { name: `Delete ${title}` }).click();
  await page.getByRole("dialog", { name: `Delete ${title}?` }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Artwork deleted")).toBeVisible();
  expect((await rows("artworks")).some((a) => a.id === id)).toBe(false);
  expect(await storedFiles()).not.toContain(`artwork-images/${file}`);
});

test("artwork list: price edit, duplicate address refused", async ({ page }) => {
  await signInAdmin(page);
  await page.goto("/admin/artworks?q=boats at rest");
  const price = page.getByLabel("Price of Boats at Rest");
  await price.fill("33000");
  await price.press("Enter");
  await expect(page.getByText("Artwork updated")).toBeVisible();
  expect((await rows("artworks")).find((a) => a.slug === "boats-at-rest")!.price).toBe(33000);
  await page.getByRole("link", { name: /Boats at Rest/ }).click();
  await page.getByLabel("Web address").fill("low-tide");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Already in use")).toBeVisible();
});

for (const kind of ["category", "collection"] as const) {
  test(`${kind}: add, edit, delete`, async ({ page }) => {
    const name = unique(`Test ${kind}`);
    await signInAdmin(page);
    await page.goto(kind === "category" ? "/admin/categories" : "/admin/collections");
    await page.getByRole("button", { name: `Add ${kind}` }).click();
    const add = page.getByRole("dialog", { name: `Add ${kind}` });
    await add.getByLabel("Name").fill(name);
    await add.getByRole("button", { name: `Add ${kind}` }).click();
    await expect(page.getByRole("button", { name: `Edit ${name}` })).toBeVisible();
    await page.getByRole("button", { name: `Edit ${name}` }).click();
    const edit = page.getByRole("dialog", { name: `Edit ${name}` });
    await edit.getByLabel("Name").fill(`${name} two`);
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("button", { name: `Edit ${name} two` })).toBeVisible();
    await page.getByRole("button", { name: `Delete ${name} two` }).click();
    await page.getByRole("dialog", { name: /^Delete/ }).getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("button", { name: `Edit ${name} two` })).toHaveCount(0);
  });
}

test("a category in use cannot be deleted", async ({ page }) => {
  await signInAdmin(page);
  await page.goto("/admin/categories");
  await page.getByRole("button", { name: "Delete Portraits" }).click();
  await page.getByRole("dialog", { name: /^Delete/ }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText(/artworks use this category/)).toBeVisible();
});

test("enquiries: status and private note", async ({ page, request }) => {
  const name = unique("Asker");
  expect((await request.post("/api/contact", { data: { full_name: name, phone: "0300 5550001", message: "Is framing included?" } })).status()).toBe(201);
  await signInAdmin(page);
  await page.goto(`/admin/enquiries?q=${name}`);
  await page.getByText(name).click();
  await page.getByLabel("Status", { exact: true }).last().selectOption("in_progress");
  await page.getByLabel("Private note").fill("Replied by email");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Enquiry updated")).toBeVisible();
  expect((await rows("contact_enquiries")).find((e) => e.full_name === name)).toMatchObject({ status: "in_progress", admin_note: "Replied by email" });
});

test("studio photographs: add and delete", async ({ page }) => {
  const caption = unique("Photo");
  await signInAdmin(page);
  await page.goto("/admin/gallery");
  await page.locator('input[type="file"]').first().setInputFiles([photo]);
  const form = page.getByRole("dialog", { name: "Photograph details" });
  await form.getByLabel("Caption").fill(caption);
  await form.getByLabel("Description for screen readers").fill("Brushes on a table");
  await form.getByRole("button", { name: "Add photograph" }).click();
  await expect(page.getByText(caption)).toBeVisible();
  await page.getByRole("button", { name: `Delete ${caption}` }).click();
  await page.getByRole("dialog", { name: /^Delete/ }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: `Delete ${caption}` })).toHaveCount(0);
});

test("settings reach the website and reject bad links", async ({ page }) => {
  await signInAdmin(page);
  await page.goto("/admin/settings");
  await page.getByLabel("Instagram").fill("https://evil.example/x");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Enter a full link, like https://instagram.com/yourname")).toBeVisible();
  await page.getByLabel("Instagram").fill("https://instagram.com/example");
  await page.getByLabel("Show the bar at the top").check();
  await page.getByLabel("Text", { exact: true }).fill("Test announcement");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await page.goto("/contact");
  await expect(page.getByText("Test announcement")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: /Instagram/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "TikTok" })).toHaveCount(0);
});

test.describe("without permission", () => {
  test.setTimeout(90_000);
  test.use({ allow: [/^40[13] /] });
  const pages = ["", "/artworks", "/artworks/new", "/categories", "/collections", "/gallery", "/enquiries", "/orders", "/orders/new", "/requests", "/inventory", "/customers", "/discounts", "/coupons", "/banners", "/homepage", "/faqs", "/delivery", "/templates", "/media", "/logs", "/activity", "/users", "/reports", "/notifications", "/app", "/profile", "/settings"];
  test("visitors are sent to sign in", async ({ page }) => {
    for (const path of pages) { await page.goto(`/admin${path}`); await expect(page, path).toHaveURL(/\/admin\/login/); }
    expect((await page.request.post("/api/admin/uploads", { multipart: { file: { name: "a.webp", mimeType: "image/webp", buffer: Buffer.from("x") } } })).status()).toBe(401);
  });
  test("customers are refused everywhere", async ({ page }) => {
    await signIn(page, amna);
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("link", { name: "Open dashboard" })).toHaveCount(0);
    for (const path of pages) { await page.goto(`/admin${path}`); await expect(page, path).toHaveURL(/\/admin\/login\?error=forbidden/); }
    expect((await page.request.post("/api/admin/uploads", { multipart: { file: { name: "a.webp", mimeType: "image/webp", buffer: Buffer.from("x") } } })).status()).toBe(403);
  });
  test("a customer cannot use the dashboard sign-in", async ({ page }) => {
    await signIn(page, amna, "/admin/login");
    await expect(page.getByText("does not have access to the dashboard")).toBeVisible();
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login/);
  });
});
