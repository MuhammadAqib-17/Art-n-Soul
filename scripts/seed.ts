/**
 * Adds the demonstration catalogue to Supabase: uploads images, then creates records.
 *   npm run supabase:seed                 add whatever is missing (safe to repeat)
 *   npm run supabase:seed -- --refresh    also reset existing demonstration items
 *   npm run supabase:seed -- --remove     delete all demonstration items, offers and images
 *
 * Items are matched by slug. Anything not flagged is_demo belongs to the artist and
 * is never changed. Demonstration items you have edited are left alone without --refresh.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { artworks, categories, collections, galleryImages, hangingOrder } from "../seed/catalogue";
import { banners, coupons, discounts, editions, newArrivals, salePrices } from "../seed/commerce";
import type { Manifest, ManifestEntry, ManifestFile } from "../seed/manifest";
import type { TablesInsert } from "../src/types/database";
import { bucket, mediaBucket, must, pool, root, secretClient, stop } from "./lib";

const refresh = process.argv.includes("--refresh");
const remove = process.argv.includes("--remove");
const db = secretClient();
const storage = db.storage.from(bucket()), media = db.storage.from(mediaBucket());
const manifest = JSON.parse(await readFile(path.join(root, "seed", "manifest.json"), "utf8")) as Manifest;
const entry = (key: string): ManifestEntry => manifest[key] ?? stop(`seed/manifest.json has no entry for ${key}. Run npm run assets:fetch.`);
const storagePath = (file: string) => `demo/${file}`;
const cover = (slug: string) => storagePath(entry(`artworks/${slug}`).files[0]!.file);

const uploaded = new Map<string, Promise<void>>();
function upload(file: string) {
  let task = uploaded.get(file);
  if (!task) {
    task = (async () => {
      const body = await readFile(path.join(root, "seed", "images", file));
      const { error } = await storage.upload(storagePath(file), body, { contentType: "image/webp", cacheControl: "31536000", upsert: true });
      if (error) stop(`Uploading ${file}: ${error.message}. Check that the "${bucket()}" bucket exists (SUPABASE_SETUP.md, step 6).`);
    })();
    uploaded.set(file, task);
  }
  return task;
}

/** The first sentence, for cards and search results. */
const opening = (text: string) => { const first = /^.*?[.!?](?=\s|$)/s.exec(text)?.[0] ?? text; return first.length > 200 ? `${first.slice(0, 197).trimEnd()}...` : first; };

async function removeDemo() {
  const shown = must("Reading banners", await db.from("banners").select("image_path").eq("is_demo", true));
  for (const table of ["banners", "discounts", "coupons"] as const) must(`Deleting ${table}`, await db.from(table).delete().eq("is_demo", true).select("id"));
  const still = new Set(must("Reading banners", await db.from("banners").select("image_path, mobile_image_path")).flatMap((b) => [b.image_path, b.mobile_image_path]));
  const bannerFiles = shown.map((b) => b.image_path).filter((p): p is string => p?.startsWith("demo/") === true && !still.has(p));
  if (bannerFiles.length) must("Deleting files", await media.remove(bannerFiles));
  const art = must("Reading artworks", await db.from("artworks").select("id, images:artwork_images(storage_path)").eq("is_demo", true));
  const photos = must("Reading photographs", await db.from("gallery_images").select("id, storage_path").eq("is_demo", true));
  must("Deleting artworks", await db.from("artworks").delete().eq("is_demo", true).select("id"));
  must("Deleting photographs", await db.from("gallery_images").delete().eq("is_demo", true).select("id"));
  must("Deleting collections", await db.from("collections").delete().eq("is_demo", true).select("id"));
  // Keep any category that real artwork already uses.
  const used = new Set(must("Reading artworks", await db.from("artworks").select("category_id")).map((a) => a.category_id));
  const demoCategories = must("Reading categories", await db.from("categories").select("id").eq("is_demo", true));
  const spare = demoCategories.filter((c) => !used.has(c.id)).map((c) => c.id);
  if (spare.length) must("Deleting categories", await db.from("categories").delete().in("id", spare).select("id"));
  // Only files this script uploaded (demo/), and only if nothing that remains still shows them.
  const [images, gallery, cats, cols] = await Promise.all([db.from("artwork_images").select("storage_path"), db.from("gallery_images").select("storage_path"), db.from("categories").select("image_path"), db.from("collections").select("image_path")]);
  const kept = new Set([...must("Reading images", images), ...must("Reading photographs", gallery)].map((r) => r.storage_path).concat([...must("Reading categories", cats), ...must("Reading collections", cols)].map((r) => r.image_path ?? "")));
  const files = [...art.flatMap((a) => a.images.map((i) => i.storage_path)), ...photos.map((p) => p.storage_path)].filter((p) => p.startsWith("demo/") && !kept.has(p));
  for (let i = 0; i < files.length; i += 100) must("Deleting files", await storage.remove(files.slice(i, i + 100)));
  console.log(`  Removed the demonstration offers, ${art.length} artworks, ${photos.length} photographs and ${files.length} files.`);
}

async function seedTaxonomy() {
  const [cats, cols] = [must("Reading categories", await db.from("categories").select("id, slug, is_demo")), must("Reading collections", await db.from("collections").select("id, slug, is_demo"))];
  await Promise.all([...categories, ...collections].map((item) => upload(entry(`artworks/${item.cover}`).files[0]!.file)));
  for (const [position, c] of categories.entries()) {
    const row = { slug: c.slug, name: c.name, description: c.description, image_path: cover(c.cover), position, is_demo: true };
    const existing = cats.find((x) => x.slug === c.slug);
    if (!existing) must(`Category ${c.name}`, await db.from("categories").insert(row).select("id"));
    else if (refresh && existing.is_demo) must(`Category ${c.name}`, await db.from("categories").update(row).eq("id", existing.id).select("id"));
  }
  for (const [position, c] of collections.entries()) {
    const row = { slug: c.slug, name: c.name, subtitle: c.subtitle, description: c.description, image_path: cover(c.cover), is_featured: c.featured, position, is_demo: true };
    const existing = cols.find((x) => x.slug === c.slug);
    if (!existing) must(`Collection ${c.name}`, await db.from("collections").insert(row).select("id"));
    else if (refresh && existing.is_demo) must(`Collection ${c.name}`, await db.from("collections").update(row).eq("id", existing.id).select("id"));
  }
  const ids = async (table: "categories" | "collections") => new Map(must(`Reading ${table}`, await db.from(table).select("id, slug")).map((r) => [r.slug, r.id]));
  return { categoryIds: await ids("categories"), collectionIds: await ids("collections") };
}

async function seedArtworks({ categoryIds, collectionIds }: Awaited<ReturnType<typeof seedTaxonomy>>) {
  const existing = new Map(must("Reading artworks", await db.from("artworks").select("id, slug, is_demo, is_published, images:artwork_images(id)")).map((a) => [a.slug, a]));
  const tally = { added: 0, refreshed: 0, kept: 0 };
  const now = Date.now();
  await pool(artworks, 5, async (art) => {
    const found = existing.get(art.slug);
    // A demo item with no images and not published is one an earlier run did not finish.
    const unfinished = found && found.is_demo && !found.is_published && found.images.length === 0;
    if (found && !unfinished && !(refresh && found.is_demo)) return void tally.kept++;

    const { files, credit, sourceUrl } = entry(`artworks/${art.slug}`);
    await Promise.all(files.map((f) => upload(f.file)));
    const main = files[0]!;
    const side = (px: number) => Math.round((art.longSide * px * 2) / Math.max(main.width, main.height)) / 2;
    const row = {
      slug: art.slug, title: art.title, description: art.description, short_description: opening(art.description), price: art.price,
      sale_price: salePrices[art.slug] ?? null, kind: editions[art.slug] ? ("reproduction" as const) : ("original" as const), is_new_arrival: newArrivals.includes(art.slug),
      sku: `DEMO-${String(artworks.indexOf(art) + 1).padStart(3, "0")}`,
      category_id: categoryIds.get(art.category) ?? stop(`Category ${art.category} is missing.`), medium: art.medium, surface: art.surface,
      width_cm: side(main.width), height_cm: side(main.height), is_framed: art.framed ?? false, is_featured: art.featured ?? false, is_demo: true,
      frame_details: art.framed ? "Wooden frame, ready to hang" : "",
    };
    // Stock is set once. After that it belongs to the orders.
    const stock = { stock_quantity: art.availability === "sold" ? 0 : (editions[art.slug] ?? 1), on_hold: art.availability === "reserved" };
    const { id } = found
      ? must(art.title, await db.from("artworks").update(row).eq("id", found.id).select("id").single())
      : must(art.title, await db.from("artworks").insert({ ...row, ...stock, is_published: false, created_at: new Date(now - (hangingOrder.indexOf(art.slug) + 1) * 86_400_000).toISOString() }).select("id").single());
    if (found) must(art.title, await db.from("artwork_images").delete().eq("artwork_id", id).select("id"));
    must(art.title, await db.from("artwork_images").insert(files.map((f: ManifestFile, position) => ({
      artwork_id: id, storage_path: storagePath(f.file), width: f.width, height: f.height, position, credit, source_url: sourceUrl,
      alt: position === 0 ? art.alt : `Close-up of the surface of ${art.title}`,
    }))).select("id"));
    must(art.title, await db.from("artwork_collections").upsert(art.collections.map((slug) => ({ artwork_id: id, collection_id: collectionIds.get(slug) ?? stop(`Collection ${slug} is missing.`) })), { ignoreDuplicates: true }).select("artwork_id"));
    must(art.title, await db.from("artworks").update({ is_published: true }).eq("id", id).select("id"));
    tally[found && !unfinished ? "refreshed" : "added"]++;
  });
  console.log(`  Artworks: ${tally.added} added, ${tally.refreshed} refreshed, ${tally.kept} already there.`);
}

async function seedGallery() {
  const existing = new Map(must("Reading photographs", await db.from("gallery_images").select("id, storage_path, is_demo")).map((g) => [g.storage_path, g]));
  let added = 0;
  await pool([...galleryImages.entries()], 5, async ([position, img]) => {
    const { files: [file], credit, sourceUrl } = entry(`gallery/${img.key}`);
    const storage_path = storagePath(file!.file);
    const found = existing.get(storage_path);
    if (found && !(refresh && found.is_demo)) return;
    await upload(file!.file);
    const row = { storage_path, section: img.section, alt: img.alt, caption: img.caption, width: file!.width, height: file!.height, position, credit, source_url: sourceUrl, is_demo: true };
    must(img.caption, await (found ? db.from("gallery_images").update(row).eq("id", found.id) : db.from("gallery_images").insert(row)).select("id"));
    if (!found) added++;
  });
  console.log(`  Studio photographs: ${added} added.`);
}

async function seedOffers({ categoryIds, collectionIds }: Awaited<ReturnType<typeof seedTaxonomy>>) {
  const [oldDiscounts, oldCoupons, oldBanners] = [
    must("Reading discounts", await db.from("discounts").select("id, name, is_demo")), must("Reading coupons", await db.from("coupons").select("id, code, is_demo")),
    must("Reading banners", await db.from("banners").select("id, heading, is_demo")),
  ];
  let added = 0;
  for (const { target, ...d } of discounts) {
    const row: TablesInsert<"discounts"> = { ...d, category_id: d.scope === "category" ? categoryIds.get(target!)! : null, collection_id: d.scope === "collection" ? collectionIds.get(target!)! : null, is_demo: true };
    const found = oldDiscounts.find((x) => x.name === d.name);
    if (!found) { must(d.name, await db.from("discounts").insert(row).select("id")); added++; }
    else if (refresh && found.is_demo) must(d.name, await db.from("discounts").update(row).eq("id", found.id).select("id"));
  }
  for (const c of coupons) {
    const found = oldCoupons.find((x) => x.code === c.code);
    if (!found) { must(c.code, await db.from("coupons").insert({ ...c, is_demo: true }).select("id")); added++; }
    else if (refresh && found.is_demo) must(c.code, await db.from("coupons").update(c).eq("id", found.id).select("id"));
  }
  for (const { image, ...b } of banners) {
    const found = oldBanners.find((x) => x.heading === b.heading);
    if (found && !(refresh && found.is_demo)) continue;
    const file = entry(`gallery/${image}`).files[0]!.file;
    const { error } = await media.upload(storagePath(file), await readFile(path.join(root, "seed", "images", file)), { contentType: "image/webp", cacheControl: "31536000", upsert: true });
    if (error) stop(`Uploading ${file}: ${error.message}. Check that the "${mediaBucket()}" bucket exists (SUPABASE_SETUP.md, step 6).`);
    const row = { ...b, image_path: storagePath(file), is_demo: true };
    if (found) must(b.heading, await db.from("banners").update(row).eq("id", found.id).select("id"));
    else { must(b.heading, await db.from("banners").insert(row).select("id")); added++; }
  }
  console.log(`  Offers, coupons and banners: ${added} added.`);
}

console.log(remove ? "\nRemoving demonstration content" : "\nSeeding demonstration content");
if (remove) await removeDemo();
else {
  const ids = await seedTaxonomy();
  await Promise.all([seedArtworks(ids), seedGallery(), seedOffers(ids)]);
}
console.log("  ✓ Done. The website shows changes within a minute.\n");
