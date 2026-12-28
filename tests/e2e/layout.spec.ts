import AxeBuilder from "@axe-core/playwright";
import { expect, signInAdmin, test } from "./helpers";

const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560];
const pages = ["/", "/shop", "/artwork/yellow-room", "/collections", "/collections/the-flower-room", "/about", "/custom-art", "/gallery", "/services", "/contact", "/faq", "/login", "/signup", "/forgot-password", "/reset-password", "/wishlist", "/privacy", "/terms", "/categories", "/categories/portraits", "/offers", "/checkout?artwork=terraced-fields", "/track", "/shipping", "/returns"];
const adminPages = ["/admin", "/admin/artworks", "/admin/artworks/new", "/admin/categories", "/admin/collections", "/admin/gallery", "/admin/enquiries", "/admin/customers", "/admin/settings", "/admin/orders", "/admin/orders/new", "/admin/requests", "/admin/inventory", "/admin/discounts", "/admin/coupons", "/admin/banners", "/admin/homepage", "/admin/faqs", "/admin/delivery", "/admin/templates", "/admin/media", "/admin/logs", "/admin/activity", "/admin/users", "/admin/notifications", "/admin/app", "/admin/profile", "/admin/reports"];

async function check(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  // A page that streams shows its skeleton first.
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  const result = await page.evaluate(async () => {
    // Bring every lazy image into play, then see whether any failed.
    document.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((done) => { img.onload = img.onerror = done; setTimeout(done, 15000); }))));
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, broken: [...document.images].filter((img) => img.src && !img.naturalWidth && img.getClientRects().length).map((img) => img.src), h1: [...document.querySelectorAll("h1")].filter((h) => h.getClientRects().length).length };
  });
  expect.soft(result, path).toEqual({ overflow: 0, broken: [], h1: 1 });
}

for (const width of widths) for (const [name, list] of [["customer pages", pages], ["dashboard", adminPages]] as const) {
  test(`${width}px ${name}: no overflow, no broken images`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: width < 700 ? 800 : 950 });
    if (name === "dashboard") await signInAdmin(page);
    for (const path of list) await check(page, path);
  });
}

test.describe("accessibility (WCAG A and AA rules)", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const [name, list, signedIn] of [["customer pages", pages, false], ["dashboard", adminPages, true]] as const) {
    test(name, async ({ page }) => {
      test.setTimeout(240_000);
      if (signedIn) await signInAdmin(page);
      for (const path of list) {
        await page.goto(path);
        await page.waitForTimeout(700);
        await page.addStyleTag({ content: "[data-reveal]{opacity:1!important;transform:none!important}" });
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`), path).toEqual([]);
      }
    });
  }
});
