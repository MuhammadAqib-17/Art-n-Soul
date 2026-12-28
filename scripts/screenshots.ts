/**
 * Captures pages of a running site for visual review.
 *   npx tsx scripts/screenshots.ts --base http://localhost:3190 --out docs/screenshots --widths 1440,390 --paths /,/shop [--full] [--admin email:password]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const arg = (name: string, fallback: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1]! : fallback; };
const base = arg("base", "http://localhost:3000"), out = arg("out", "docs/screenshots");
const widths = arg("widths", "1440,390").split(",").map(Number), paths = arg("paths", "/").split(",");
const full = process.argv.includes("--full"), login = arg("admin", "");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const problems: string[] = [];
const state = login ? await (async () => {
  const page = await browser.newPage();
  const [email, password] = login.split(":");
  await page.goto(`${base}/admin/login`);
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin$/);
  return page.context().storageState();
})() : undefined;

const queue = widths.flatMap((width) => paths.map((path) => ({ width, path })));
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { width, path } = job;
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, storageState: state, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const where = `${width} ${path}`;
    page.on("console", (m) => { if (m.type() === "error") problems.push(`${where} console: ${m.text().slice(0, 300)}`); });
    page.on("response", (r) => { if (r.status() >= 400) problems.push(`${where} ${r.status()} ${r.url()}`); });
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(2600);
    if (full) {
      const height = await page.evaluate(async () => {
        document.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
        await Promise.race([Promise.all([...document.images].map((img) => img.decode().catch(() => {}))), new Promise((done) => setTimeout(done, 12000))]);
        return document.documentElement.scrollHeight;
      });
      for (let y = 0; y < height; y += 700) { await page.evaluate((top) => scrollTo(0, top), y); await page.waitForTimeout(120); }
      // Keep every revealed section visible in the tall picture.
      await page.addStyleTag({ content: "[data-reveal]{opacity:1!important;transform:none!important}" });
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(500);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) problems.push(`${where} overflows by ${overflow}px`);
    const name = path === "/" ? "home" : path.replace(/^\//, "").replace(/[^\w-]+/g, "-");
    await page.screenshot({ path: `${out}/${name}-${width}.jpg`, type: "jpeg", quality: 72, fullPage: full });
    await context.close();
  }
}));
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "no problems");
