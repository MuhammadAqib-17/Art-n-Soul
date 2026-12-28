"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { withinRateLimit } from "@/lib/rate-limit";
import { ARTWORK_BUCKET, MEDIA_BUCKET } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { CATALOGUE_TAG } from "@/services/catalogue";
import { CONTENT_TAG } from "@/services/content";
import { retryEmail, sendTestEmail } from "@/services/email";
import { announce } from "@/services/events";
import { placeOrder } from "@/services/orders";
import { PROMOTIONS_TAG } from "@/services/promotions";
import { pushTest } from "@/services/push";
import {
  checkoutSchema, convertSchema, invalid, noteSchema, orderDetailsSchema, orderStatuses, paymentStatuses, requestDetailsSchema, requestStatuses, resourceSchemas,
  type ActionResult, type ResourceKind,
} from "@/validations";
import { check, gone, run, runStaff } from "./run";

const uuid = z.uuid();
const reasonText = z.string().trim().max(400).default("");

// ---------------------------------------------------------------- Orders
export async function setOrderStatus(id: string, status: unknown, reason?: string): Promise<ActionResult> {
  return runStaff(async (db) => {
    const next = z.enum(orderStatuses).parse(status);
    check(await db.rpc("set_order_status", { p_order: uuid.parse(id), p_status: next, p_reason: reasonText.parse(reason) }));
    if (["delivered", "cancelled", "returned"].includes(next)) updateTag(CATALOGUE_TAG);
    if (next === "confirmed") announce(id, "order_confirmed");
    else if (next === "dispatched") announce(id, "order_dispatched");
    else if (next === "delivered") announce(id, "order_delivered");
    else if (next === "cancelled") announce(id, "admin_cancelled", "order_cancelled");
    return { ok: true, message: "Order updated" };
  });
}
export async function setPaymentStatus(id: string, status: unknown): Promise<ActionResult> {
  return runStaff(async (db) => {
    check(await db.rpc("set_payment_status", { p_order: uuid.parse(id), p_status: z.enum(paymentStatuses).parse(status) }));
    return { ok: true, message: "Payment updated" };
  });
}
export async function updateOrderDetails(id: string, input: unknown): Promise<ActionResult> {
  return runStaff(async (db) => {
    const parsed = orderDetailsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { data: now } = check(await db.from("orders").select("status, delivery_charge").eq("id", uuid.parse(id)).maybeSingle());
    if (!now) return gone;
    if (now.delivery_charge !== parsed.data.delivery_charge && !["pending_confirmation", "confirmed", "processing", "ready_to_dispatch"].includes(now.status))
      return { ok: false, message: "The amount cannot change once the order has been sent.", errors: { delivery_charge: "Too late to change" } };
    const { data } = check(await db.from("orders").update(parsed.data).eq("id", id).select("id").maybeSingle());
    return data ? { ok: true, message: "Details saved" } : gone;
  });
}
/** For orders taken by phone, on WhatsApp or in person. Same price and stock rules as the website. */
export async function createManualOrder(input: unknown): Promise<ActionResult<{ id: string }>> {
  const staff = await requireStaff();
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return runStaff(async () => {
    const result = await placeOrder(parsed.data, { userId: null, actorId: staff.id, manual: true });
    if (!result.ok) return { ok: false, message: result.message, errors: result.errors };
    updateTag(CATALOGUE_TAG);
    announce(result.id, "order_received");
    return { ok: true, message: `Order ${result.orderNumber} created`, data: { id: result.id } };
  });
}

// ---------------------------------------------------------------- Custom requests
export async function setRequestStatus(id: string, status: unknown, reason?: string): Promise<ActionResult> {
  return runStaff(async (db) => {
    check(await db.rpc("set_request_status", { p_request: uuid.parse(id), p_status: z.enum(requestStatuses).parse(status), p_reason: reasonText.parse(reason) }));
    return { ok: true, message: "Request updated" };
  });
}
export async function updateRequestDetails(id: string, input: unknown): Promise<ActionResult> {
  return runStaff(async (db) => {
    const parsed = requestDetailsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { data } = check(await db.from("custom_requests").update(parsed.data).eq("id", uuid.parse(id)).select("id").maybeSingle());
    return data ? { ok: true, message: "Agreed details saved" } : gone;
  });
}
export async function convertRequest(id: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runStaff(async (db) => {
    const parsed = convertSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { data } = check(await db.rpc("convert_custom_request", { p_request: uuid.parse(id), p: parsed.data }));
    const order = data as { id: string; order_number: string };
    announce(order.id, "order_confirmed");
    return { ok: true, message: `Order ${order.order_number} created`, data: { id: order.id } };
  });
}

// ---------------------------------------------------------------- Notes and customers
export async function addNote(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  return runStaff(async (db) => {
    const parsed = noteSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    check(await db.from("internal_notes").insert({ ...parsed.data, author_id: staff.id, author_name: staff.name || staff.email }));
    return { ok: true, message: "Note added" };
  });
}
export async function deleteNote(id: string): Promise<ActionResult> {
  return runStaff(async (db) => {
    const { data } = check(await db.from("internal_notes").delete().eq("id", uuid.parse(id)).select("id").maybeSingle());
    return data ? { ok: true, message: "Note deleted" } : { ok: false, message: "Only the person who wrote a note can delete it." };
  });
}
export async function updateCustomer(id: string, input: unknown): Promise<ActionResult> {
  return runStaff(async (db) => {
    const parsed = z.object({
      full_name: z.string().trim().min(2, "Enter a name").max(120), email: z.union([z.literal("").transform(() => null), z.email("Enter an email address")]),
      city: z.string().trim().max(80), address: z.string().trim().max(400),
    }).safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { data } = check(await db.from("customers").update(parsed.data).eq("id", uuid.parse(id)).select("id").maybeSingle());
    return data ? { ok: true, message: "Customer saved" } : gone;
  });
}

// ---------------------------------------------------------------- Lists that share one editor
const tags: Record<ResourceKind, string | null> = {
  discounts: PROMOTIONS_TAG, coupons: null, banners: PROMOTIONS_TAG, faqs: CONTENT_TAG, delivery_zones: null, delivery_rates: null, message_templates: null, homepage_sections: CONTENT_TAG,
};
const keyOf = (kind: ResourceKind) => (kind === "message_templates" || kind === "homepage_sections" ? "key" : "id");
const kinds = z.enum(Object.keys(resourceSchemas) as [ResourceKind, ...ResourceKind[]]);

export async function saveResource(kindInput: unknown, id: string | null, input: unknown): Promise<ActionResult> {
  return run(async (db) => {
    const kind = kinds.parse(kindInput);
    const parsed = resourceSchemas[kind].safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!id && kind === "homepage_sections") return gone;
    // The schema for this kind has just checked the row, so its shape matches the table.
    const table = db.from(kind as "faqs");
    const row = parsed.data as never;
    const column = keyOf(kind) as "id";
    const { data } = check(await (id ? table.update(row).eq(column, id) : table.insert(row)).select(column).maybeSingle());
    if (!data) return gone;
    const tag = tags[kind];
    if (tag) updateTag(tag);
    return { ok: true, message: id ? "Saved" : "Added" };
  });
}
export async function deleteResource(kindInput: unknown, id: string): Promise<ActionResult> {
  return run(async (db) => {
    const kind = kinds.exclude(["homepage_sections"]).parse(kindInput);
    const column = keyOf(kind) as "id";
    const { data } = check(await db.from(kind as "faqs").delete().eq(column, id).select(column).maybeSingle());
    if (!data) return gone;
    const tag = tags[kind];
    if (tag) updateTag(tag);
    return { ok: true, message: "Deleted" };
  });
}

// ---------------------------------------------------------------- Notifications
export async function markRead(ids: string[] | "all", read = true): Promise<ActionResult> {
  const staff = await requireStaff();
  return runStaff(async (db) => {
    let list = ids;
    if (list === "all") list = (check(await db.from("notifications").select("id").is("user_id", null).order("created_at", { ascending: false }).limit(1000)).data ?? []).map((n) => n.id);
    const safe = z.array(uuid).max(1000).parse(list);
    if (safe.length) check(await (read
      ? db.from("notification_reads").upsert(safe.map((notification_id) => ({ notification_id, user_id: staff.id })), { ignoreDuplicates: true })
      : db.from("notification_reads").delete().eq("user_id", staff.id).in("notification_id", safe)));
    refresh();
    return { ok: true, message: ids === "all" ? "All marked as read" : read ? "Marked as read" : "Marked as unread" };
  });
}
export async function savePreferences(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  return runStaff(async (db) => {
    const parsed = z.object({ sound: z.boolean(), push_kinds: z.array(z.enum(["order", "request", "enquiry", "cancellation", "customer", "stock", "attention", "promotion", "email", "system"])) }).parse(input);
    check(await db.from("notification_preferences").upsert({ user_id: staff.id, ...parsed }));
    return { ok: true, message: "Preferences saved" };
  });
}
export async function sendTestPush(): Promise<ActionResult> {
  const staff = await requireStaff();
  return runStaff(async () => pushTest(staff.id));
}

// ---------------------------------------------------------------- Email, media, people
export async function testEmail(): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run(async () => ((await withinRateLimit("test-email", 10, 3600, admin.id)) ? sendTestEmail(admin.email) : { ok: false, message: "Enough tests for now. Try again in an hour." }));
}
export async function resendEmail(logId: string): Promise<ActionResult> {
  return run(async () => retryEmail(uuid.parse(logId)));
}
export async function deleteMedia(path: string): Promise<ActionResult> {
  return run(async (db) => {
    const safe = z.string().max(300).regex(/^[\w][\w./-]*$/).refine((v) => !v.includes("..")).parse(path);
    const { data: used } = check(await db.from("banners").select("heading").or(`image_path.eq.${safe},mobile_image_path.eq.${safe}`).limit(1));
    if (used?.[0]) return { ok: false, message: `The banner “${used[0].heading}” uses this image. Change the banner first.` };
    check(await db.storage.from(MEDIA_BUCKET).remove([safe]));
    return { ok: true, message: "Image deleted" };
  });
}
export async function setUserRole(input: unknown): Promise<ActionResult> {
  return run(async (db) => {
    const parsed = z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Enter an email address")), role: z.enum(["customer", "staff", "admin"]) }).safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { data } = check(await db.from("profiles").select("id").eq("email", parsed.data.email).maybeSingle());
    if (!data) return { ok: false, message: "Nobody has an account with that email.", errors: { email: "They need to sign up on the website first." } };
    check(await db.rpc("set_user_role", { p_user: data.id, p_role: parsed.data.role }));
    return { ok: true, message: parsed.data.role === "customer" ? "Dashboard access removed" : "Dashboard access given" };
  });
}

/** For the picker in the manual order form. */
export async function searchArtworks(q: string) {
  await requireStaff();
  let query = (await createClient()).from("artworks").select("id, title, price, stock_quantity, reserved_quantity, images:artwork_images(storage_path, position)").order("created_at", { ascending: false }).limit(8);
  for (const word of q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) query = query.ilike("search_text", `%${word.replace(/[\\%_]/g, "\\$&")}%`);
  const { data } = await query;
  return (data ?? []).map(({ images, ...a }) => ({ ...a, free: a.stock_quantity - a.reserved_quantity, bucket: ARTWORK_BUCKET, image: images.sort((x, y) => x.position - y.position)[0]?.storage_path ?? null }));
}
export async function changeRole(email: string, role: unknown): Promise<ActionResult> {
  return setUserRole({ email, role });
}
