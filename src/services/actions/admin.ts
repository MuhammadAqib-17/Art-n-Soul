"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { ARTWORK_BUCKET } from "@/lib/supabase/env";
import { CATALOGUE_TAG } from "@/services/catalogue";
import { SETTINGS_TAG } from "@/services/settings";
import { artworkSchema, categorySchema, collectionSchema, enquiryStatuses, galleryImageSchema, invalid, settingsSchema, type ActionResult } from "@/validations";
import { check, gone, run, runStaff, type Db } from "./run";

const uuid = z.uuid();

/** Deletes stored files that nothing in the database points to any more. */
async function removeUnusedFiles(db: Db, paths: (string | null | undefined)[]) {
  const candidates = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!candidates.length) return;
  const [a, b, c, d] = await Promise.all([
    db.from("artwork_images").select("storage_path").in("storage_path", candidates),
    db.from("gallery_images").select("storage_path").in("storage_path", candidates),
    db.from("categories").select("image_path").in("image_path", candidates),
    db.from("collections").select("image_path").in("image_path", candidates),
  ]);
  if (a.error || b.error || c.error || d.error) return; // When unsure, keep the files.
  const used = new Set([...a.data, ...b.data].map((r) => r.storage_path).concat([...c.data, ...d.data].map((r) => r.image_path ?? "")));
  const unused = candidates.filter((path) => !used.has(path));
  if (unused.length) {
    const { error } = await db.storage.from(ARTWORK_BUCKET).remove(unused);
    if (error) console.error("[admin] unused files were not removed:", error.message);
  }
}

export async function saveArtwork(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runStaff(async (db) => {
    const parsed = artworkSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { images, collection_ids, ...artwork } = parsed.data;
    const previous = id ? check(await db.from("artwork_images").select("id, storage_path").eq("artwork_id", uuid.parse(id))).data! : [];

    const saved = id
      ? check(await db.from("artworks").update(artwork).eq("id", id).select("id").maybeSingle()).data
      // Published last, so a half-saved new artwork can never appear in the shop.
      : check(await db.from("artworks").insert({ ...artwork, is_published: false }).select("id").single()).data;
    if (!saved) return gone;

    const keep = new Set(images.map((image) => image.storage_path));
    const removed = previous.filter((image) => !keep.has(image.storage_path));
    if (images.length) {
      // Matching on (artwork, path) keeps the credit stored with existing images.
      check(await db.from("artwork_images").upsert(
        images.map((image, position) => ({ artwork_id: saved.id, storage_path: image.storage_path, alt: image.alt || artwork.title, width: image.width, height: image.height, position })),
        { onConflict: "artwork_id,storage_path" },
      ));
    }
    if (removed.length) check(await db.from("artwork_images").delete().in("id", removed.map((image) => image.id)));

    if (collection_ids.length) check(await db.from("artwork_collections").upsert(collection_ids.map((collection_id) => ({ artwork_id: saved.id, collection_id })), { ignoreDuplicates: true }));
    let unlink = db.from("artwork_collections").delete().eq("artwork_id", saved.id);
    if (collection_ids.length) unlink = unlink.not("collection_id", "in", `(${collection_ids.join(",")})`);
    check(await unlink);

    if (!id && artwork.is_published) check(await db.from("artworks").update({ is_published: true }).eq("id", saved.id));
    await removeUnusedFiles(db, removed.map((image) => image.storage_path));
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: id ? "Artwork saved" : "Artwork added", data: { id: saved.id } };
  });
}

const quickSchema = z.object({
  stock_quantity: z.number().int().min(0).max(10_000), on_hold: z.boolean(), is_new_arrival: z.boolean(), is_featured: z.boolean(), is_published: z.boolean(), price: z.number().int().min(0).max(100_000_000),
}).partial().strict();

export async function updateArtworkQuick(id: string, input: unknown): Promise<ActionResult> {
  return runStaff(async (db) => {
    const patch = quickSchema.parse(input);
    if (patch.is_published) {
      const { count } = check(await db.from("artwork_images").select("id", { count: "exact", head: true }).eq("artwork_id", uuid.parse(id)));
      if (!count) return { ok: false, message: "Add at least one image before publishing." };
    }
    const { data } = check(await db.from("artworks").update(patch).eq("id", uuid.parse(id)).select("id").maybeSingle());
    if (!data) return gone;
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: "Artwork updated" };
  });
}

export async function deleteArtwork(id: string): Promise<ActionResult> {
  return runStaff(async (db) => {
    const { data: held } = check(await db.from("artworks").select("reserved_quantity").eq("id", uuid.parse(id)).maybeSingle());
    if (held?.reserved_quantity) return { ok: false, message: "This piece is part of an open order. Finish or cancel that order first, or hide the piece instead." };
    const images = check(await db.from("artwork_images").select("storage_path").eq("artwork_id", id)).data!;
    const { data } = check(await db.from("artworks").delete().eq("id", id).select("id").maybeSingle());
    if (!data) return gone;
    await removeUnusedFiles(db, images.map((image) => image.storage_path));
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: "Artwork deleted" };
  });
}

export async function saveCategory(id: string | null, input: unknown): Promise<ActionResult> {
  return run(async (db) => {
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const old = id ? check(await db.from("categories").select("image_path").eq("id", uuid.parse(id)).maybeSingle()).data : null;
    const { data } = check(await (id ? db.from("categories").update(parsed.data).eq("id", id) : db.from("categories").insert(parsed.data)).select("id").maybeSingle());
    if (!data) return gone;
    if (old?.image_path !== parsed.data.image_path) await removeUnusedFiles(db, [old?.image_path]);
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: id ? "Category saved" : "Category added" };
  });
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  return run(async (db) => {
    const { count } = check(await db.from("artworks").select("id", { count: "exact", head: true }).eq("category_id", uuid.parse(id)));
    if (count) return { ok: false, message: `${count} ${count === 1 ? "artwork uses" : "artworks use"} this category. Move ${count === 1 ? "it" : "them"} to another category first.` };
    const { data } = check(await db.from("categories").delete().eq("id", id).select("image_path").maybeSingle());
    if (!data) return gone;
    await removeUnusedFiles(db, [data.image_path]);
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: "Category deleted" };
  });
}

export async function saveCollection(id: string | null, input: unknown): Promise<ActionResult> {
  return run(async (db) => {
    const parsed = collectionSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const old = id ? check(await db.from("collections").select("image_path").eq("id", uuid.parse(id)).maybeSingle()).data : null;
    const { data } = check(await (id ? db.from("collections").update(parsed.data).eq("id", id) : db.from("collections").insert(parsed.data)).select("id").maybeSingle());
    if (!data) return gone;
    if (old?.image_path !== parsed.data.image_path) await removeUnusedFiles(db, [old?.image_path]);
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: id ? "Collection saved" : "Collection added" };
  });
}

export async function deleteCollection(id: string): Promise<ActionResult> {
  return run(async (db) => {
    const { data } = check(await db.from("collections").delete().eq("id", uuid.parse(id)).select("image_path").maybeSingle());
    if (!data) return gone;
    await removeUnusedFiles(db, [data.image_path]);
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: "Collection deleted. Its artworks are still in the shop." };
  });
}

export async function saveGalleryImage(id: string | null, input: unknown): Promise<ActionResult> {
  return run(async (db) => {
    const parsed = galleryImageSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const old = id ? check(await db.from("gallery_images").select("storage_path").eq("id", uuid.parse(id)).maybeSingle()).data : null;
    const replaced = old !== null && old.storage_path !== parsed.data.storage_path;
    // A replaced picture is the artist's own, so the demonstration credit goes with the old one.
    const row = replaced ? { ...parsed.data, credit: null, source_url: null, is_demo: false } : parsed.data;
    const { data } = check(await (id ? db.from("gallery_images").update(row).eq("id", id) : db.from("gallery_images").insert(row)).select("id").maybeSingle());
    if (!data) return gone;
    if (replaced) await removeUnusedFiles(db, [old.storage_path]);
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: id ? "Photograph saved" : "Photograph added" };
  });
}

export async function deleteGalleryImage(id: string): Promise<ActionResult> {
  return run(async (db) => {
    const { data } = check(await db.from("gallery_images").delete().eq("id", uuid.parse(id)).select("storage_path").maybeSingle());
    if (!data) return gone;
    await removeUnusedFiles(db, [data.storage_path]);
    updateTag(CATALOGUE_TAG);
    return { ok: true, message: "Photograph deleted" };
  });
}

const followUp = z.object({ status: z.enum(enquiryStatuses), note: z.string().trim().max(4000) });

export async function updateEnquiry(id: string, input: unknown): Promise<ActionResult> {
  return runStaff(async (db) => {
    const { status, note } = followUp.parse(input);
    const { data } = check(await db.from("contact_enquiries").update({ status, admin_note: note }).eq("id", uuid.parse(id)).select("id").maybeSingle());
    return data ? { ok: true, message: "Enquiry updated" } : gone;
  });
}

export async function deleteEnquiry(id: string): Promise<ActionResult> {
  return run(async (db) => {
    const { data } = check(await db.from("contact_enquiries").delete().eq("id", uuid.parse(id)).select("id").maybeSingle());
    return data ? { ok: true, message: "Enquiry deleted" } : gone;
  });
}

export async function saveSettings(input: unknown): Promise<ActionResult> {
  return run(async (db) => {
    const parsed = settingsSchema.partial().safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    check(await db.from("website_settings").upsert(Object.entries(parsed.data).map(([key, value]) => ({ key, value }))));
    updateTag(SETTINGS_TAG);
    return { ok: true, message: "Settings saved" };
  });
}
