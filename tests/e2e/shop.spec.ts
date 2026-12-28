import { expect, test } from "./helpers";

const cards = "main article";
const count = (text: string | null) => Number(/\d+/.exec(text ?? "")?.[0]);
const prices = async (page: import("@playwright/test").Page) => (await page.locator(`${cards} p.tabular-nums`).allTextContents()).map((t) => Number(/\d[\d,]*/.exec(t)![0].replaceAll(",", "")));

test("every wall text names the piece it leads to, and offers show both prices", async ({ page }) => {
  await page.goto("/offers");
  const card = page.locator(cards).filter({ hasText: "Paper Boats" });
  await expect(card).toContainText("PKR 44,000");
  await expect(card.locator("s, del")).toContainText("52,000");
  await page.goto("/categories");
  await page.getByRole("main").getByRole("link", { name: /Portraits/ }).first().click();
  await expect(page).toHaveURL(/\/categories\/portraits$/);
  await expect(page.locator(cards)).toHaveCount(5);
});

test("homepage shows artwork from the backend and leads to a piece", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("list", { name: "Paintings on the easel" }).getByRole("link", { name: /Vale of Kashmir/ }).click();
  await expect(page).toHaveURL(/\/artwork\/vale-of-kashmir$/);
  await expect(page.getByRole("heading", { level: 1, name: "Vale of Kashmir" })).toBeVisible();
});

test("search from the header", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).filter({ visible: true }).click();
  await page.getByRole("dialog", { name: "Search artwork" }).getByRole("searchbox").fill("roses");
  await expect(page.getByRole("dialog").getByRole("link", { name: /Roses in a Green Vase/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/shop\?q=roses/);
  await expect(page.locator(cards).filter({ hasText: "Roses in a Green Vase" })).toBeVisible();
});

test("wildcards in a search are treated as text", async ({ request }) => {
  for (const q of ["%", "_", "100%"]) expect(((await (await request.get(`/api/artworks?q=${encodeURIComponent(q)}`)).json()) as { total: number }).total, q).toBe(0);
});

test("category, price and availability filters combine and clear", async ({ page }) => {
  await page.goto("/shop");
  const total = count(await page.getByText(/^\d+ works$/).first().textContent());
  expect(total).toBeGreaterThanOrEqual(30);
  const side = page.getByRole("complementary", { name: "Filters" });
  await side.getByRole("checkbox", { name: /Landscapes/ }).click();
  await expect(page).toHaveURL(/category=landscapes/);
  await expect(page.getByRole("heading", { level: 1, name: "Landscapes" })).toBeVisible();
  await side.getByLabel(/Lowest price/).fill("100000");
  await side.getByLabel(/Highest price/).fill("140000");
  await side.getByRole("button", { name: "Go" }).click();
  await expect(page).toHaveURL(/min=100000&max=140000/);
  await expect(page.locator(cards).first()).toBeVisible();
  for (const price of await prices(page)) { expect(price).toBeGreaterThanOrEqual(100000); expect(price).toBeLessThanOrEqual(140000); }
  await side.getByRole("checkbox", { name: "Sold out" }).click();
  await expect(page.locator(cards)).toHaveCount(1);
  await expect(page.locator(cards)).toContainText("October Hills");
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect.poll(async () => count(await page.getByText(/^\d+ works$/).first().textContent())).toBeGreaterThanOrEqual(total);
});

test("sorting by price works in both directions", async ({ page }) => {
  await page.goto("/shop");
  await page.getByLabel("Sort by").selectOption("price-asc");
  await expect(page).toHaveURL(/sort=price-asc/);
  await expect.poll(() => prices(page).then((p) => p[0])).toBe(15300);
  const up = await prices(page);
  expect(up).toEqual([...up].sort((a, b) => a - b));
  await page.getByLabel("Sort by").selectOption("price-desc");
  await expect.poll(() => prices(page).then((p) => p[0])).toBe(240000);
});

test("pages do not repeat artwork, and a page past the end recovers", async ({ page }) => {
  await page.goto("/shop");
  const first = await page.locator(`${cards} h3`).allTextContents();
  await page.getByRole("link", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator(`${cards} h3`).first()).not.toHaveText(first[0]!);
  for (const title of await page.locator(`${cards} h3`).allTextContents()) expect(first).not.toContain(title);
  await page.goto("/shop?page=99");
  await expect(page.locator(cards)).toHaveCount(12);
});

test("no results offers a way back", async ({ page }) => {
  await page.goto("/shop?q=zzzz");
  await expect(page.getByRole("heading", { name: "Nothing matches all of that" })).toBeVisible();
  await page.getByRole("button", { name: "Clear all filters" }).click();
  await expect(page.locator(cards)).toHaveCount(12);
});

test("mobile: filter drawer and menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shop");
  await page.getByRole("button", { name: /^Filters/ }).click();
  const drawer = page.getByRole("dialog", { name: "Filters" });
  await drawer.getByRole("checkbox", { name: /Portraits/ }).click();
  await drawer.getByRole("button", { name: /^Show 5 works/ }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("button", { name: "Remove filter Portraits" })).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
});

test("artwork page: thumbnails, full screen, keyboard, WhatsApp and recently viewed", async ({ page }) => {
  await page.goto("/artwork/apple-blossom");
  await page.goto("/artwork/vale-of-kashmir");
  await page.getByRole("button", { name: "Show photograph 2 of 3" }).click();
  await expect(page.getByText("Photograph 2 of 3")).toBeAttached();
  await page.getByRole("button", { name: /full screen/ }).click();
  const viewer = page.getByRole("dialog", { name: /full screen/ });
  await expect(viewer.getByText("2 / 3")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByText("3 / 3")).toBeVisible();
  await viewer.getByRole("button", { name: "Zoom in" }).click();
  await expect(viewer.getByRole("button", { name: "Zoom out" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  const link = new URL((await page.getByRole("link", { name: "Ask on WhatsApp" }).getAttribute("href"))!);
  expect(link.host).toBe("wa.me");
  for (const part of ["Vale of Kashmir", "PKR 185,000", "/artwork/vale-of-kashmir"]) expect(link.searchParams.get("text")).toContain(part);
  await expect(page.getByRole("heading", { name: "Recently viewed" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You may also like" })).toBeVisible();
});

test.describe("missing pages", () => {
  test.use({ allow: [/^404 /] });
  test("show the styled 404", async ({ page }) => {
    for (const path of ["/nope", "/artwork/not-real", "/collections/not-real"]) {
      const res = await page.goto(path);
      expect(res!.status(), path).toBe(404);
      await expect(page.getByRole("heading", { name: "This space on the wall is empty" })).toBeVisible();
    }
  });
});

test("SEO: metadata, structured data, sitemap and robots", async ({ page, request }) => {
  await page.goto("/artwork/low-tide");
  await expect(page).toHaveTitle("Low Tide | Noor Atelier");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toMatch(/\/artwork\/low-tide$/);
  expect(await page.locator('meta[property="og:image"]').first().getAttribute("content")).toContain("/low-tide/");
  const data = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t) as { "@type": unknown });
  expect(JSON.stringify(data)).toContain('"priceCurrency":"PKR"');
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/artwork/low-tide");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
});
