import "server-only";
import { artworkImageUrl, isSupabaseConfigured, MEDIA_BUCKET, mediaUrl } from "@/lib/supabase/env";
import type { NotificationKind } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth";
import { availabilityValues, enquiryStatuses, orderStatuses, paymentStatuses, requestStatuses, type ResourceKind } from "@/validations";

/** Dashboard reads. All run as the signed-in person, under Row Level Security. */
export const ADMIN_PAGE_SIZE = 20;
type Params = Record<string, string | string[] | undefined>;
const one = (params: Params, key: string) => { const v = params[key]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
const pick = <T extends string>(values: readonly T[], value: string) => values.find((v) => v === value);

const day = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "");

export function listParams(params: Params) {
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(one(params, "page"))) || 1));
  return { q: one(params, "q").trim().slice(0, 80), page, status: pick(enquiryStatuses, one(params, "status")),
    orderStatus: pick(orderStatuses, one(params, "status")), requestStatus: pick(requestStatuses, one(params, "status")), payment: pick(paymentStatuses, one(params, "payment")), from: day(one(params, "from")), to: day(one(params, "to")), availability: pick(availabilityValues, one(params, "availability")), category: one(params, "category"), show: pick(["live", "draft", "featured", "new", "offer", "demo"] as const, one(params, "show")) };
}
export type ListParams = ReturnType<typeof listParams>;
export function pageHref(path: string, params: Params, page: number) {
  const query = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" && v && k !== "page" ? [[k, v]] : [])));
  if (page > 1) query.set("page", String(page));
  return `${path}${query.size ? `?${query}` : ""}`;
}

/** Characters with meaning in a PostgREST or() filter are dropped from the search text. */
const orSearch = (columns: string[], q: string) => { const term = q.replace(/[,()"\\%_*:]/g, " ").trim(); return term ? columns.map((c) => `${c}.ilike."%${term}%"`).join(",") : null; };
const range = (page: number) => [(page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE - 1] as const;

type Page<T> = { ok: true; rows: T[]; total: number; pages: number } | { ok: false; detail: string };
function toPage<T>(result: { data: T[] | null; count: number | null; error: { message: string; code?: string } | null }): Page<T> {
  if (result.error?.code === "PGRST103") return { ok: true, rows: [], total: 0, pages: 1 };
  if (result.error) return { ok: false, detail: result.error.message };
  return { ok: true, rows: result.data ?? [], total: result.count ?? 0, pages: Math.max(1, Math.ceil((result.count ?? 0) / ADMIN_PAGE_SIZE)) };
}

export type Stats = {
  orders: { total: number; pending: number; confirmed: number; delivered: number; cancelled: number; delivered_revenue: number; open_value: number; cod_due: number };
  artworks: { total: number; available: number; sold_out: number; drafts: number; demo: number }; requests: { total: number; new: number; open: number };
  enquiries_new: number; new_customers: number; by_day: { day: string; orders: number; value: number; delivered: number }[]; by_status: Record<string, number>;
  popular: { id: string; title: string; slug: string; ordered: number; saved: number }[];
};
export async function getStats(days: number): Promise<{ ok: true; stats: Stats } | { ok: false; detail: string }> {
  const { data, error } = await (await createClient()).rpc("dashboard_stats", { p_days: days });
  return error ? { ok: false, detail: error.message } : { ok: true, stats: data as unknown as Stats };
}
export async function getRecent() {
  const db = await createClient();
  const [orders, requests] = await Promise.all([
    db.from("orders").select("id, order_number, full_name, total, status, created_at").order("created_at", { ascending: false }).limit(6),
    db.from("custom_requests").select("id, reference, full_name, artwork_type, status, created_at").order("created_at", { ascending: false }).limit(6),
  ]);
  return { orders: orders.data ?? [], requests: requests.data ?? [] };
}

export async function getBadges() {
  const user = isSupabaseConfigured ? await getUser() : null;
  if (!user?.isStaff) return { orders: 0, requests: 0, enquiries: 0 };
  const db = await createClient();
  const head = { count: "exact", head: true } as const;
  const [a, b, c] = await Promise.all([db.from("orders").select("id", head).eq("status", "pending_confirmation"), db.from("custom_requests").select("id", head).eq("status", "new"), db.from("contact_enquiries").select("id", head).eq("status", "new")]);
  return { orders: a.count ?? 0, requests: b.count ?? 0, enquiries: c.count ?? 0 };
}

export async function listAdminArtworks({ q, page, availability, category, show }: ListParams) {
  let query = (await createClient()).from("artworks")
    .select("id, slug, title, price, availability, sku, sale_price, stock_quantity, reserved_quantity, on_hold, is_new_arrival, is_featured, is_published, is_demo, medium, surface, category:categories(name), images:artwork_images(storage_path, position)", { count: "exact" });
  for (const word of q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) query = query.ilike("search_text", `%${word.replace(/[\\%_]/g, "\\$&")}%`);
  if (availability) query = query.eq("availability", availability);
  if (/^[0-9a-f-]{36}$/.test(category)) query = query.eq("category_id", category);
  if (show === "live" || show === "draft") query = query.eq("is_published", show === "live");
  if (show === "featured") query = query.eq("is_featured", true);
  if (show === "new") query = query.eq("is_new_arrival", true);
  if (show === "offer") query = query.not("sale_price", "is", null);
  if (show === "demo") query = query.eq("is_demo", true);
  const result = toPage(await query.order("created_at", { ascending: false }).order("id").range(...range(page)));
  if (!result.ok) return result;
  return { ...result, rows: result.rows.map(({ images, ...row }) => { const first = [...images].sort((a, b) => a.position - b.position)[0]; return { ...row, imageUrl: first ? artworkImageUrl(first.storage_path) : null }; }) };
}

export async function getAdminArtwork(id: string) {
  const { data } = await (await createClient()).from("artworks").select("*, images:artwork_images(id, storage_path, alt, width, height, position), links:artwork_collections(collection_id)").eq("id", id).maybeSingle().throwOnError();
  if (!data) return null;
  const { images, links, ...row } = data;
  return { ...row, width_cm: Number(row.width_cm), height_cm: Number(row.height_cm), collection_ids: links.map((l) => l.collection_id), images: images.sort((a, b) => a.position - b.position).map((i) => ({ ...i, url: artworkImageUrl(i.storage_path) })) };
}

export async function getTaxonomyOptions() {
  const db = await createClient();
  const [c, k] = await Promise.all([db.from("categories").select("id, name").order("position").throwOnError(), db.from("collections").select("id, name").order("position").throwOnError()]);
  return { categories: c.data, collections: k.data };
}

export async function listTaxonomy(kind: "categories" | "collections") {
  const db = await createClient();
  const image = (path: string | null) => (path ? artworkImageUrl(path) : null);
  if (kind === "categories") {
    const { data } = await db.from("categories").select("*, artworks(count)").order("position").throwOnError();
    return data.map(({ artworks, ...row }) => ({ ...row, imageUrl: image(row.image_path), count: (artworks as unknown as { count: number }[])[0]?.count ?? 0 }));
  }
  const { data } = await db.from("collections").select("*, artwork_collections(count)").order("position").throwOnError();
  return data.map(({ artwork_collections, ...row }) => ({ ...row, imageUrl: image(row.image_path), count: (artwork_collections as unknown as { count: number }[])[0]?.count ?? 0 }));
}

export async function listAdminGallery() {
  const { data } = await (await createClient()).from("gallery_images").select("id, section, storage_path, alt, caption, width, height, position, is_published, is_demo").order("position").throwOnError();
  return data.map((row) => ({ ...row, url: artworkImageUrl(row.storage_path) }));
}

export async function listEnquiries({ q, page, status }: ListParams) {
  let query = (await createClient()).from("contact_enquiries").select("*, artwork:artworks(title, slug)", { count: "exact" });
  if (status) query = query.eq("status", status);
  const search = orSearch(["full_name", "email", "subject", "message"], q);
  if (search) query = query.or(search);
  return toPage(await query.order("created_at", { ascending: false }).range(...range(page)));
}

export async function listOrders({ q, page, orderStatus, payment, from, to }: ListParams, all = false) {
  let query = (await createClient()).from("orders").select("*, items:order_items(title, sku, quantity)", { count: "exact" });
  if (orderStatus) query = query.eq("status", orderStatus);
  if (payment) query = query.eq("payment_status", payment);
  if (from) query = query.gte("created_at", `${from}T00:00:00+05:00`);
  if (to) query = query.lte("created_at", `${to}T23:59:59+05:00`);
  // "0300 1234567" should find "+923001234567".
  const search = orSearch(["order_number", "full_name", "phone"], /^[\d\s+-]+$/.test(q) ? q.replace(/\D/g, "").replace(/^0/, "") : q);
  if (search) query = query.or(search);
  const ordered = query.order("created_at", { ascending: false });
  return toPage(await (all ? ordered.limit(1000) : ordered.range(...range(page))));
}
export async function getNotes(entity: "order" | "request" | "customer", id: string) {
  const { data } = await (await createClient()).from("internal_notes").select("id, body, author_id, author_name, created_at").eq("entity", entity).eq("entity_id", id).order("created_at", { ascending: false });
  return data ?? [];
}
const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
export async function getOrder(id: string) {
  if (!isId(id)) return null;
  const db = await createClient();
  const [{ data }, notes] = await Promise.all([
    db.from("orders").select("*, items:order_items(*), history:order_status_history(id, status, note, created_at), request:custom_requests(id, reference)").eq("id", id).maybeSingle().throwOnError(), getNotes("order", id),
  ]);
  return data && { ...data, notes, items: data.items.map((i) => ({ ...i, imageUrl: i.image_path && artworkImageUrl(i.image_path) })), history: data.history.sort((a, b) => a.created_at.localeCompare(b.created_at)) };
}

export async function listRequests({ q, page, requestStatus }: ListParams) {
  let query = (await createClient()).from("custom_requests").select("id, reference, full_name, phone, artwork_type, artwork_title, budget, agreed_price, status, created_at", { count: "exact" });
  if (requestStatus) query = query.eq("status", requestStatus);
  const search = orSearch(["reference", "full_name", "phone", "artwork_type", "description"], /^[\d\s+-]+$/.test(q) ? q.replace(/\D/g, "").replace(/^0/, "") : q);
  if (search) query = query.or(search);
  return toPage(await query.order("created_at", { ascending: false }).range(...range(page)));
}
export async function getRequest(id: string) {
  if (!isId(id)) return null;
  const db = await createClient();
  const [{ data }, notes, orders] = await Promise.all([
    db.from("custom_requests").select("*, images:custom_request_images(storage_path, position), history:custom_request_status_history(id, status, note, created_at), artwork:artworks(slug, title, images:artwork_images(storage_path, position)), customer:customers(city, address)").eq("id", id).maybeSingle().throwOnError(),
    getNotes("request", id), db.from("orders").select("id, order_number, status").eq("custom_request_id", id).order("created_at", { ascending: false }),
  ]);
  if (!data) return null;
  const cover = data.artwork && [...data.artwork.images].sort((a, b) => a.position - b.position)[0];
  return { ...data, notes, orders: orders.data ?? [], images: data.images.sort((a, b) => a.position - b.position).map((i) => i.storage_path), history: data.history.sort((a, b) => a.created_at.localeCompare(b.created_at)), artworkImage: cover ? artworkImageUrl(cover.storage_path) : null };
}

export async function listCustomers({ q, page }: ListParams) {
  let query = (await createClient()).from("customers").select("id, user_id, full_name, phone, email, city, created_at, orders(status, total), requests:custom_requests(id)", { count: "exact" });
  const search = orSearch(["full_name", "email", "phone", "city"], /^[\d\s+-]+$/.test(q) ? q.replace(/\D/g, "").replace(/^0/, "") : q);
  if (search) query = query.or(search);
  const result = toPage(await query.order("created_at", { ascending: false }).range(...range(page)));
  if (!result.ok) return result;
  return { ...result, rows: result.rows.map(({ orders, requests, ...c }) => ({ ...c, orders: orders.length, requests: requests.length, spent: orders.filter((o) => o.status === "delivered").reduce((sum, o) => sum + o.total, 0) })) };
}
export async function getCustomer(id: string) {
  if (!isId(id)) return null;
  const db = await createClient();
  const [{ data }, orders, requests, notes] = await Promise.all([
    db.from("customers").select("*").eq("id", id).maybeSingle().throwOnError(),
    db.from("orders").select("id, order_number, total, status, created_at").eq("customer_id", id).order("created_at", { ascending: false }).limit(200),
    db.from("custom_requests").select("id, reference, artwork_type, status, created_at").eq("customer_id", id).order("created_at", { ascending: false }).limit(200), getNotes("customer", id),
  ]);
  const delivered = (orders.data ?? []).filter((o) => o.status === "delivered");
  return data && { ...data, orders: orders.data ?? [], requests: requests.data ?? [], notes, completed: delivered.length, spent: delivered.reduce((sum, o) => sum + o.total, 0) };
}

/** Pieces in the shop that have sold out, and editions that are running low. */
export async function getStockAlerts() {
  const db = await createClient();
  const { data: row } = await db.from("website_settings").select("value").eq("key", "delivery").maybeSingle();
  const low = Number((row?.value as { low_stock?: number } | null)?.low_stock ?? 0);
  const columns = "id, title, stock_quantity, reserved_quantity, availability, images:artwork_images(storage_path, position)";
  const [out, few] = await Promise.all([
    db.from("artworks").select(columns).eq("is_published", true).eq("availability", "sold").order("updated_at", { ascending: false }).limit(6),
    low > 1 ? db.from("artworks").select(columns).eq("is_published", true).gte("stock_quantity", 2).lte("stock_quantity", low).order("stock_quantity").limit(6) : null,
  ]);
  return [...(few?.data ?? []), ...(out.data ?? [])].slice(0, 6).map(({ images, ...a }) => { const first = [...images].sort((x, y) => x.position - y.position)[0]; return { ...a, imageUrl: first ? artworkImageUrl(first.storage_path) : null }; });
}

export async function listMovements(page: number) {
  return toPage(await (await createClient()).from("inventory_movements").select("*, artwork:artworks(title)", { count: "exact" }).order("created_at", { ascending: false }).range(...range(page)));
}
/** Message templates for the WhatsApp buttons. */
export async function getTemplates(usedFor: "order" | "request" | "customer") {
  const { data } = await (await createClient()).from("message_templates").select("key, label, body").eq("used_for", usedFor).order("position");
  return data ?? [];
}
export async function listResource(kind: ResourceKind) {
  const sort = { discounts: "created_at", coupons: "created_at", delivery_rates: "city" }[kind as string] ?? "position";
  const { data } = await (await createClient()).from(kind as "faqs").select("*").order(sort as "position", { ascending: sort !== "created_at" }).throwOnError();
  return data as unknown as Record<string, string | number | boolean | null>[];
}
export async function getCouponUse() {
  const { data } = await (await createClient()).from("coupon_usage").select("coupon_id").limit(1000);
  const counts: Record<string, number> = {};
  for (const row of data ?? []) counts[row.coupon_id] = (counts[row.coupon_id] ?? 0) + 1;
  return counts;
}
export async function getArtworkOptions() {
  const { data } = await (await createClient()).from("artworks").select("id, title").order("title").limit(1000);
  return data ?? [];
}

export type AdminNotification = { id: string; kind: NotificationKind; title: string; body: string; href: string; created_at: string; read: boolean };
export async function listNotifications(userId: string, limit: number, kind?: NotificationKind, onlyUnread = false): Promise<AdminNotification[]> {
  const db = await createClient();
  let query = db.from("notifications").select("id, kind, title, body, href, created_at, reads:notification_reads(user_id)").is("user_id", null);
  if (kind) query = query.eq("kind", kind);
  const { data } = await query.order("created_at", { ascending: false }).limit(onlyUnread ? 300 : limit);
  return (data ?? []).map(({ reads, ...n }) => ({ ...n, read: reads.some((r) => r.user_id === userId) })).filter((n) => !onlyUnread || !n.read).slice(0, limit);
}
export async function getUnreadCount(userId: string) {
  return (await listNotifications(userId, 100, undefined, true)).length;
}
export async function getPreferences(userId: string) {
  const { data } = await (await createClient()).from("notification_preferences").select("push_kinds, sound").eq("user_id", userId).maybeSingle();
  return data ?? { push_kinds: ["order", "request", "enquiry", "cancellation", "stock", "attention", "system"], sound: false };
}

export async function listEmailLogs(page: number) {
  return toPage(await (await createClient()).from("email_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(...range(page)));
}
export async function listPushLogs() {
  const { data } = await (await createClient()).from("notification_delivery_logs").select("id, device, status, error, created_at, notification:notifications(title)").order("created_at", { ascending: false }).limit(50);
  return data ?? [];
}
export async function listActivity(page: number) {
  return toPage(await (await createClient()).from("activity_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(...range(page)));
}
export async function listTeam() {
  const db = await createClient();
  const { data: roles } = await db.from("user_roles").select("user_id, role").in("role", ["staff", "admin"]).throwOnError();
  const { data: people } = await db.from("profiles").select("id, full_name, email").in("id", roles.map((r) => r.user_id)).throwOnError();
  return roles.map((r) => ({ role: r.role, id: r.user_id, name: people.find((p) => p.id === r.user_id)?.full_name ?? "", email: people.find((p) => p.id === r.user_id)?.email ?? "" }));
}
export async function listMedia() {
  const storage = (await createClient()).storage.from(MEDIA_BUCKET);
  const { data: folders } = await storage.list("uploads", { limit: 100 });
  const years = (folders ?? []).filter((f) => f.id === null).map((f) => `uploads/${f.name}`);
  const lists = await Promise.all(["demo", ...years].map(async (folder) => ({ folder, files: (await storage.list(folder, { limit: 500, sortBy: { column: "created_at", order: "desc" } })).data ?? [] })));
  return lists.flatMap(({ folder, files }) => files.filter((f) => f.id !== null).map((f) => ({ path: `${folder}/${f.name}`, url: mediaUrl(`${folder}/${f.name}`), size: Number((f.metadata as { size?: number } | null)?.size ?? 0) })));
}

export async function getStoredSettings() {
  const { data } = await (await createClient()).from("website_settings").select("key, value").throwOnError();
  return data;
}

/** Daily figures for a chart; long periods are added up by week so the bars stay readable. */
export function chartPoints(days: Stats["by_day"], measure: "orders" | "value" | "delivered") {
  const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const size = days.length > 45 ? 7 : 1;
  const points: { label: string; full: string; value: number }[] = [];
  for (let i = days.length; i > 0; i -= size) {
    const part = days.slice(Math.max(0, i - size), i);
    const label = short.format(new Date(part[0]!.day));
    points.unshift({ label, full: size > 1 ? `${label} to ${short.format(new Date(part.at(-1)!.day))}` : label, value: part.reduce((sum, d) => sum + Number(d[measure]), 0) });
  }
  return points;
}
