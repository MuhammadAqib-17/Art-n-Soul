/**
 * Downloads the CC0 demonstration images, optimises them into seed/images and
 * records where each came from. Only needed to rebuild the bundled assets.
 *   npm run assets:fetch            (skips files that already exist)
 *   npm run assets:fetch -- --force
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { artworks, galleryImages } from "../seed/catalogue";
import type { Manifest, ManifestEntry } from "../seed/manifest";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "seed", "images");
const manifestPath = path.join(root, "seed", "manifest.json");
const force = process.argv.includes("--force");
const headers = { "User-Agent": "Mozilla/5.0 (compatible; asset-fetch/1.0)" };

async function get(url: string) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(40_000) }).catch((e: Error) => e);
    if (!(res instanceof Error) && res.ok) return res;
    if (attempt === 3) throw new Error(`${url}: ${res instanceof Error ? res.message : res.status}`);
  }
}

type Museum = { data: { title: string; url: string; share_license_status: string; creators: { description: string }[]; images: { print: { url: string } } } };

const previous: Manifest = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, "utf8")) : {};
const manifest: Manifest = {};

async function save(image: Sharp, file: string, maxSide: number) {
  const target = path.join(outDir, file);
  await mkdir(path.dirname(target), { recursive: true });
  const info = await image.resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(target);
  return { file, width: info.width, height: info.height };
}

const cached = (entry?: ManifestEntry) => !force && entry && entry.files.every((f) => existsSync(path.join(outDir, f.file)));

const jobs = [
  ...artworks.map((art) => async () => {
    const key = `artworks/${art.slug}`;
    const old = previous[key];
    if (old && cached(old)) return void (manifest[key] = old);
    let url: string, credit: Omit<ManifestEntry, "files">;
    if ("museum" in art.source) {
      const res = await get(`https://openaccess-api.clevelandart.org/api/artworks/${art.source.museum}?fields=title,url,share_license_status,creators,images`);
      const { data } = (await res.json()) as Museum;
      if (data.share_license_status !== "CC0") throw new Error(`${art.slug}: not CC0`);
      url = data.images.print.url;
      const by = data.creators[0]?.description ?? "Unknown artist";
      credit = { credit: `${by}, ${data.title}. The Cleveland Museum of Art`, sourceUrl: data.url, license: "CC0 1.0" };
    } else {
      url = art.source.photo;
      credit = { credit: `Photograph by ${art.source.by}, StockSnap`, sourceUrl: art.source.page, license: "CC0 1.0" };
    }
    const buffer = Buffer.from(await (await get(url)).arrayBuffer());
    const meta = await sharp(buffer).metadata();
    const trim = art.trim ?? 0;
    const inset = Math.round(Math.max(meta.width, meta.height) * trim);
    const area = { left: inset, top: inset, width: meta.width - 2 * inset, height: meta.height - 2 * inset };
    const files = [await save(sharp(buffer).extract(area), `${key}/1.webp`, 1800)];
    for (const [i, [cx, cy]] of (art.details ?? []).entries()) {
      // A 4:5 close-up, so it can fill a product tile.
      const h = Math.round(Math.min(area.height * 0.5, area.width * 0.6));
      const w = Math.round(h * 0.8);
      const left = area.left + Math.round(Math.min(Math.max(cx * area.width - w / 2, 0), area.width - w));
      const top = area.top + Math.round(Math.min(Math.max(cy * area.height - h / 2, 0), area.height - h));
      files.push(await save(sharp(buffer).extract({ left, top, width: w, height: h }), `${key}/${i + 2}.webp`, 1400));
    }
    manifest[key] = { ...credit, files };
  }),
  ...galleryImages.map((img) => async () => {
    const key = `gallery/${img.key}`;
    const old = previous[key];
    if (old && cached(old)) return void (manifest[key] = old);
    const buffer = Buffer.from(await (await get(img.photo)).arrayBuffer());
    manifest[key] = {
      credit: `Photograph by ${img.by}, StockSnap`, sourceUrl: img.page, license: "CC0 1.0",
      files: [await save(sharp(buffer), `${key}.webp`, 1800)],
    };
  }),
];

const failures: string[] = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((e: Error) => failures.push(e.message));
}));

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(manifestPath, JSON.stringify(sorted, null, 1) + "\n");

const titles = new Map<string, string>([
  ...artworks.map((a) => [`artworks/${a.slug}`, a.title] as const),
  ...galleryImages.map((g) => [`gallery/${g.key}`, g.caption] as const),
]);
await writeFile(path.join(root, "docs", "ASSET_SOURCES.md"), `# Asset sources and licences

Generated by \`npm run assets:fetch\`. Every image is **demonstration content** released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): free to use, copy and modify, including commercially.

- Museum images come from the Cleveland Museum of Art Open Access programme. The script checks the licence of each work.
- Photographs come from StockSnap.
- Changes made: paper or frame edges trimmed, resized, converted to WebP; close-ups are crops of the same file.
- The paintings are historic works by the artists credited below. They stand in for the store's own artwork and
  **must be replaced before real sales begin**; the titles, prices and descriptions shown in the store are invented.

| Used in the store as | Original | Licence |
| --- | --- | --- |
${Object.entries(sorted).map(([k, e]) => `| ${titles.get(k) ?? k} (\`${k}\`) | [${e.credit}](${e.sourceUrl}) | ${e.license} |`).join("\n")}

## Fonts

Bundled in \`src/fonts\`, both under the SIL Open Font License 1.1: Ibarra Real Nova and Hanken Grotesk
(via Fontsource).
`);
console.log(`${Object.keys(sorted).length} assets ready, ${failures.length} failed`);
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
