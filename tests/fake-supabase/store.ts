/** In-memory rows plus JavaScript versions of the triggers and functions in migrations 2 and 3. */
import { randomUUID } from "node:crypto";
import { now, type Row, tables } from "./schema";

export type Caller = { kind: "anon" } | { kind: "service" } | { kind: "user"; id: string };
export class DbError extends Error { constructor(public code: string, message: string, public status = 400) { super(message); } }
function raise(message: string, code = "P0001", status = 400): never { throw new DbError(code, message, status); }
type Change = { type: "INSERT" | "UPDATE" | "DELETE"; table: string; row: Row };
const audited = ["artworks", "categories", "collections", "gallery_images", "website_settings", "orders", "custom_requests", "contact_enquiries", "customers", "discounts", "coupons", "banners", "homepage_sections", "faqs", "message_templates", "delivery_zones", "delivery_rates", "user_roles"];
const n = (v: unknown) => Number(v ?? 0);
const s = (v: unknown) => String(v ?? "").trim();
const karachi = (at: unknown) => new Date(new Date(String(at)).getTime() + 5 * 3_600_000).toISOString().slice(0, 10);

export function createStore(onChange: (change: Change) => void) {
  const db = Object.fromEntries(Object.keys(tables).map((t) => [t, [] as Row[]])) as Record<string, Row[]>;
  const rows = (t: string) => db[t]!;
  const find = (t: string, id: unknown) => rows(t).find((r) => r.id === id);
  const roleOf = (id: string) => rows("user_roles").find((r) => r.user_id === id)?.role as string | undefined;
  const staff = (who: Caller) => who.kind === "user" && ["staff", "admin"].includes(roleOf(who.id) ?? "");
  const admin = (who: Caller) => who.kind === "user" && roleOf(who.id) === "admin";
  /** Set while a function runs, like the app.* settings in SQL. */
  let context: { actor: string | null; order: string | null; stockReason: string; reason: string } = { actor: null, order: null, stockReason: "", reason: "" };
  function within<T>(patch: Partial<typeof context>, work: () => T): T {
    const before = context;
    context = { ...context, ...patch };
    try { return work(); } finally { context = before; }
  }

  function check(table: string, row: Row, except?: Row) {
    const t = tables[table]!;
    for (const [name, value] of Object.entries(row)) {
      const column = t.columns[name];
      if (!column) raise(`Could not find the '${name}' column of '${table}' in the schema cache`, "PGRST204");
      if (value !== null && column!.values && !column!.values.includes(String(value))) raise(`invalid value for ${table}.${name}: ${String(value)}`, "22P02");
      if (value !== null && name === "phone" && !/^\+[1-9]\d{7,14}$/.test(String(value))) raise(`phone_number_check: ${String(value)}`, "23514");
    }
    for (const [name, column] of Object.entries(t.columns)) if (column.required && (row[name] === null || row[name] === undefined)) raise(`null value in column "${name}" of relation "${table}" violates not-null constraint`, "23502");
    for (const cols of t.unique) if (cols.every((c) => row[c] !== null) && rows(table).some((r) => r !== except && cols.every((c) => r[c] === row[c]))) raise(`duplicate key value violates unique constraint on ${table} (${cols.join(", ")})`, "23505", 409);
    for (const f of t.foreign) if (row[f.column] && f.table !== "users" && !find(f.table, row[f.column])) raise(`insert or update on "${table}" violates foreign key constraint (${f.column})`, "23503", 409);
    if (table === "artworks") {
      if (n(row.reserved_quantity) > n(row.stock_quantity) || n(row.stock_quantity) < 0) raise("artworks_reserved_within_stock", "23514");
      if (row.sale_price !== null && n(row.sale_price) >= n(row.price)) raise("artworks_sale_below_price", "23514");
    }
    if (table === "delivery_rates" && rows(table).some((r) => r !== except && s(r.city).toLowerCase() === s(row.city).toLowerCase())) raise("delivery_rates_city", "23505", 409);
  }
  /** Generated columns and "before" triggers. */
  function derive(table: string, row: Row) {
    if (table === "artworks") {
      row.search_text = [row.title, row.sku ?? "", row.medium, row.surface, row.short_description, row.description].join(" ").toLowerCase();
      row.availability = n(row.stock_quantity) === 0 ? "sold" : row.on_hold || n(row.reserved_quantity) >= n(row.stock_quantity) ? "reserved" : "available";
    }
    if (table === "orders") row.total = n(row.subtotal) - n(row.discount_total) - n(row.coupon_discount) + n(row.delivery_charge);
    if (table === "order_items") row.line_total = n(row.unit_price) * n(row.quantity);
  }

  function insert(table: string, input: Row): Row {
    const row: Row = Object.fromEntries(Object.entries(tables[table]!.columns).map(([name, c]) => [name, c.fallback?.() ?? null]));
    Object.assign(row, Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)));
    derive(table, row);
    check(table, row);
    rows(table).push(row);
    after("INSERT", table, row, null);
    return row;
  }
  function update(table: string, row: Row, patch: Row): Row {
    const next = { ...row, ...patch, ...("updated_at" in tables[table]!.columns && { updated_at: now() }) };
    derive(table, next);
    check(table, next, row);
    const old = { ...row };
    Object.assign(row, next);
    after("UPDATE", table, row, old);
    return row;
  }
  function remove(table: string, row: Row) {
    if (table !== "profiles") for (const [name, t] of Object.entries(tables)) for (const f of t.foreign) if (f.table === table && f.onDelete === "restrict" && rows(name).some((r) => r[f.column] === row.id)) raise(`update or delete on table "${table}" violates foreign key constraint on ${name}`, "23503", 409);
    db[table] = rows(table).filter((r) => r !== row);
    detach(table, row.id);
    after("DELETE", table, row, row);
  }
  /** Foreign keys pointing at something that is gone. `table` may be auth.users. */
  function detach(table: string, id: unknown) {
    if (!id) return;
    for (const [name, t] of Object.entries(tables)) for (const f of t.foreign) if (f.table === table)
      for (const child of rows(name).filter((r) => r[f.column] === id)) { if (f.onDelete === "cascade") remove(name, child); else child[f.column] = null; }
  }

  function notify(user: unknown, kind: string, title: string, body: string, href: string, key: string) {
    if (!rows("notifications").some((r) => r.dedupe_key === key)) insert("notifications", { user_id: user ?? null, kind, title: title.slice(0, 160), body: body.slice(0, 400), href, dedupe_key: key });
  }
  function after(type: Change["type"], table: string, row: Row, old: Row | null) {
    const label = s(row.status).replaceAll("_", " "), moved = type === "INSERT" || (type === "UPDATE" && old!.status !== row.status);
    if (table === "artworks" && type !== "DELETE" && (!old || old.stock_quantity !== row.stock_quantity || old.reserved_quantity !== row.reserved_quantity)) {
      const free = n(row.stock_quantity) - n(row.reserved_quantity), low = n((rows("website_settings").find((x) => x.key === "delivery")?.value as Row | undefined)?.low_stock);
      insert("inventory_movements", { artwork_id: row.id, order_id: context.order, stock_change: n(row.stock_quantity) - n(old?.stock_quantity), reserved_change: n(row.reserved_quantity) - n(old?.reserved_quantity), stock_after: row.stock_quantity, reason: context.stockReason || (old ? "Adjusted in the dashboard" : "Artwork added"), created_by: context.actor });
      if (old && !row.stock_quantity && old.stock_quantity) notify(null, "stock", `Sold out: ${s(row.title)}`, "There are none left.", "/admin/inventory", `soldout:${s(row.id)}:${now()}`);
      else if (old && free <= low && n(old.stock_quantity) - n(old.reserved_quantity) > low && n(row.stock_quantity) > 1) notify(null, "stock", `Low stock: ${s(row.title)}`, `${free} left to sell.`, "/admin/inventory", `lowstock:${s(row.id)}:${now()}`);
    }
    if (table === "orders" && moved) {
      insert("order_status_history", { order_id: row.id, status: row.status, note: context.reason, changed_by: context.actor });
      if (type === "INSERT" && row.source === "website") notify(null, "order", `New order ${s(row.order_number)}`, "Waiting for you to confirm it.", `/admin/orders/${s(row.id)}`, `order:${s(row.id)}`);
      if (type === "UPDATE" && row.status === "cancelled") notify(null, "cancellation", `Order cancelled: ${s(row.order_number)}`, s(row.cancel_reason), `/admin/orders/${s(row.id)}`, `order-cancelled:${s(row.id)}`);
      if (row.user_id) notify(row.user_id, "order", `${type === "INSERT" ? "Order received: " : `Order ${label}: `}${s(row.order_number)}`, "", `/order/${s(row.tracking_token)}`, `customer-order:${s(row.id)}:${s(row.status)}:${now()}`);
    }
    if (table === "custom_requests" && moved) {
      insert("custom_request_status_history", { request_id: row.id, status: row.status, note: context.reason, changed_by: context.actor });
      if (type === "INSERT") notify(null, "request", `New custom request ${s(row.reference)}`, s(row.artwork_type), `/admin/requests/${s(row.id)}`, `request:${s(row.id)}`);
      if (row.user_id) notify(row.user_id, "request", `${type === "INSERT" ? "Request received: " : `Custom request ${label}: `}${s(row.reference)}`, "", "/account/requests", `customer-request:${s(row.id)}:${s(row.status)}:${now()}`);
    }
    if (table === "contact_enquiries" && type === "INSERT") notify(null, "enquiry", "New message from the contact form", s(row.subject).slice(0, 120), "/admin/enquiries", `enquiry:${s(row.id)}`);
    if (table === "profiles" && type === "INSERT") notify(null, "customer", "New customer account", "", "/admin/customers", `account:${s(row.id)}`);
    if (table === "email_logs" && type === "UPDATE" && row.status === "failed" && old!.status !== "failed") notify(null, "email", "An email could not be sent", s(row.subject), "/admin/logs", `email:${s(row.id)}:${s(row.attempts)}`);
    if (table === "user_roles" && type === "UPDATE" && old!.role !== row.role) notify(null, "system", "Dashboard access changed", `Someone is now: ${s(row.role)}`, "/admin/users", `role:${s(row.user_id)}:${now()}`);
    if (audited.includes(table) && context.actor && ["staff", "admin"].includes(roleOf(context.actor) ?? "")) {
      const strip = (r: Row) => JSON.stringify({ ...r, updated_at: null });
      if (type !== "UPDATE" || strip(row) !== strip(old!)) {
        const name = [row.title, row.name, row.order_number, row.reference, row.code, row.heading, row.question, row.city, row.caption, row.key, row.role].find((v) => v !== null && v !== undefined);
        insert("activity_logs", { actor_id: context.actor, actor_email: rows("profiles").find((p) => p.id === context.actor)?.email ?? "", action: { INSERT: "added", UPDATE: "changed", DELETE: "deleted" }[type], entity: table, entity_id: s(row.id ?? row.key ?? row.user_id), summary: [name, type === "UPDATE" && old!.status !== row.status && label].filter(Boolean).join(", ") });
      }
    }
    onChange({ type, table, row });
  }

  // ---------------------------------------------------------------- Functions
  const reference = (prefix: string) => `${prefix}-${karachi(new Date()).slice(2).replaceAll("-", "")}-${Array.from({ length: 6 }, () => "23456789ABCDEFGHJKMNPQRSTVWXYZ"[Math.floor(Math.random() * 30)]).join("")}`;
  const setting = (key: string, name: string, other: number) => n((rows("website_settings").find((r) => r.key === key)?.value as Row | undefined)?.[name] ?? other);
  function customer(user: unknown, p: Row) {
    const owner = user && !rows("customers").some((c) => c.user_id === user) ? user : null;
    const found = rows("customers").find((c) => c.phone === p.phone);
    if (!found) return insert("customers", { user_id: owner, full_name: p.full_name, phone: p.phone, email: p.email || null, city: p.city ?? "", address: p.address ?? "" }).id;
    return update("customers", found, { full_name: p.full_name, email: p.email || found.email, city: p.city || found.city, address: p.address || found.address, user_id: found.user_id ?? owner }).id;
  }
  const next: Record<string, string[]> = {
    pending_confirmation: ["confirmed", "cancelled"], confirmed: ["processing", "ready_to_dispatch", "cancelled"], processing: ["ready_to_dispatch", "cancelled"], ready_to_dispatch: ["dispatched", "delivered", "cancelled"],
    dispatched: ["delivered", "failed_delivery", "returned"], failed_delivery: ["dispatched", "returned", "cancelled"], delivered: ["returned"],
  };
  function setStatus(o: Row, status: string, reason: string) {
    if (!next[o.status as string]?.includes(status)) raise("BAD_TRANSITION");
    if (status === "cancelled" && !reason.trim()) raise("REASON_REQUIRED");
    if (["delivered", "cancelled", "returned"].includes(status)) within({ order: o.id as string, stockReason: `${{ delivered: "Delivered ", returned: "Returned ", cancelled: "Released from " }[status]}${s(o.order_number)}` }, () => {
      for (const item of rows("order_items").filter((i) => i.order_id === o.id && i.artwork_id)) {
        const art = find("artworks", item.artwork_id)!, q = n(item.quantity);
        update("artworks", art, status === "delivered" ? { stock_quantity: n(art.stock_quantity) - q, reserved_quantity: n(art.reserved_quantity) - q } : o.status === "delivered" ? { stock_quantity: n(art.stock_quantity) + q } : { reserved_quantity: n(art.reserved_quantity) - q });
      }
    });
    if (status === "cancelled") for (const use of rows("coupon_usage").filter((u) => u.order_id === o.id)) remove("coupon_usage", use);
    const request = o.custom_request_id ? find("custom_requests", o.custom_request_id) : undefined;
    if (status === "delivered" && request && request.status !== "completed") update("custom_requests", request, { status: "completed" });
    within({ reason: reason.trim() }, () => update("orders", o, { status, reserved_until: null, ...(status === "cancelled" && { cancel_reason: reason.trim() }), ...(status === "delivered" && { delivered_at: now() }) }));
  }
  function expire() { for (const o of rows("orders").filter((r) => r.status === "pending_confirmation" && r.reserved_until && Date.parse(s(r.reserved_until)) < Date.now())) setStatus(o, "cancelled", "Not confirmed in time, so the reservation expired"); }

  const functions: Record<string, { by: "service" | "staff" | "admin"; run: (a: Row, who: Caller) => unknown }> = {
    check_rate_limit: { by: "service", run: (a) => {
      const row = rows("rate_limits").find((r) => r.key === a.p_key), resets_at = new Date(Date.now() + n(a.p_window_seconds) * 1000).toISOString();
      if (!row) { insert("rate_limits", { key: a.p_key, hits: 1, resets_at }); return 1 <= n(a.p_limit); }
      if (Date.parse(s(row.resets_at)) < Date.now()) Object.assign(row, { hits: 1, resets_at }); else row.hits = n(row.hits) + 1;
      return n(row.hits) <= n(a.p_limit);
    } },
    create_order: { by: "service", run: ({ p }) => {
      const o = p as Row & { items: Row[] };
      const same = rows("orders").find((r) => r.idempotency_key === o.idempotency_key);
      if (same) return { id: same.id, order_number: same.order_number, tracking_token: same.tracking_token, existing: true };
      return within({ actor: (o.actor_id as string | null) ?? null }, () => {
        expire();
        if (!o.items.length) raise("NO_ITEMS");
        for (const item of o.items) {
          const art = find("artworks", item.artwork_id);
          if (!art || !(art.is_published || o.source === "manual")) raise("UNAVAILABLE");
          if (art!.price !== item.list_price) raise("PRICE_CHANGED");
          const wanted = o.items.filter((i) => i.artwork_id === item.artwork_id).reduce((sum, i) => sum + n(i.quantity), 0);
          if (n(art!.stock_quantity) - n(art!.reserved_quantity) < wanted || (art!.on_hold && o.source !== "manual")) raise("OUT_OF_STOCK");
        }
        const list = o.items.reduce((sum, i) => sum + n(i.list_price) * n(i.quantity), 0), less = o.items.reduce((sum, i) => sum + (n(i.list_price) - n(i.unit_price)) * n(i.quantity), 0);
        if (list !== o.subtotal || less !== o.discount_total) raise("PRICE_CHANGED");
        const coupon = o.coupon_id ? find("coupons", o.coupon_id) : undefined;
        if (o.coupon_id && !(coupon && running(coupon))) raise("COUPON_INVALID");
        if (coupon) {
          const used = rows("coupon_usage").filter((u) => u.coupon_id === coupon.id);
          if ((coupon.usage_limit !== null && used.length >= n(coupon.usage_limit)) || (coupon.per_customer_limit !== null && used.filter((u) => u.phone === o.phone).length >= n(coupon.per_customer_limit))) raise("COUPON_USED_UP");
        }
        const saved = insert("orders", {
          order_number: reference("ORD"), user_id: o.user_id, customer_id: customer(o.user_id, o), source: o.source, idempotency_key: o.idempotency_key, full_name: o.full_name, phone: o.phone, email: o.email || null, city: o.city, address: o.address,
          postal_code: o.postal_code ?? "", delivery_instructions: o.delivery_instructions ?? "", customer_note: o.customer_note ?? "", self_pickup: o.self_pickup ?? false, subtotal: o.subtotal, discount_total: o.discount_total, coupon_id: coupon?.id ?? null,
          coupon_code: coupon?.code ?? null, coupon_discount: o.coupon_discount, delivery_charge: o.delivery_charge, delivery_estimate: o.delivery_estimate ?? "", reserved_until: new Date(Date.now() + Math.max(1, setting("delivery", "reservation_hours", 48)) * 3_600_000).toISOString(),
        });
        within({ order: saved.id as string, stockReason: `Reserved for ${s(saved.order_number)}` }, () => { for (const item of o.items) {
          const art = find("artworks", item.artwork_id)!, image = rows("artwork_images").filter((i) => i.artwork_id === art.id).sort((a, b) => n(a.position) - n(b.position))[0];
          insert("order_items", { order_id: saved.id, artwork_id: art.id, title: art.title, sku: art.sku ?? "", image_path: image?.storage_path ?? null, details: item.details ?? "", quantity: item.quantity, list_price: item.list_price, unit_price: item.unit_price });
          update("artworks", art, { reserved_quantity: n(art.reserved_quantity) + n(item.quantity) });
        } });
        if (coupon) insert("coupon_usage", { coupon_id: coupon.id, order_id: saved.id, phone: saved.phone });
        return { id: saved.id, order_number: saved.order_number, tracking_token: saved.tracking_token, existing: false };
      });
    } },
    create_custom_request: { by: "service", run: ({ p }) => {
      const r = p as Row & { images: string[] };
      const same = rows("custom_requests").find((x) => x.idempotency_key === r.idempotency_key);
      if (same) return { id: same.id, reference: same.reference, existing: true };
      const source = rows("artworks").find((a) => a.id === r.artwork_id && a.is_published);
      const saved = insert("custom_requests", { id: r.id, reference: reference("REQ"), user_id: r.user_id, customer_id: customer(r.user_id, { ...r, city: "", address: "" }), artwork_id: source?.id ?? null, artwork_title: source?.title ?? "", full_name: r.full_name, phone: r.phone, email: r.email || null, artwork_type: r.artwork_type, description: r.description, dimensions: r.dimensions ?? "", medium: r.medium ?? "", budget: r.budget ?? "", needed_by: r.needed_by || null, idempotency_key: r.idempotency_key });
      r.images.forEach((storage_path, position) => insert("custom_request_images", { request_id: saved.id, storage_path, position }));
      return { id: saved.id, reference: saved.reference, existing: false };
    } },
    run_maintenance: { by: "service", run: () => { expire(); return null; } },
    set_order_status: { by: "staff", run: (a) => { setStatus(find("orders", a.p_order) ?? raise("NOT_FOUND"), s(a.p_status), s(a.p_reason)); return null; } },
    set_payment_status: { by: "staff", run: (a) => {
      const o = find("orders", a.p_order) ?? raise("NOT_FOUND"), to = a.p_status;
      if ((to === "collected" && !(o.payment_status === "unpaid" && ["dispatched", "delivered"].includes(s(o.status)))) || (to !== "collected" && o.payment_status !== "collected")) raise("BAD_TRANSITION");
      update("orders", o, { payment_status: to, collected_at: to === "collected" ? now() : to === "unpaid" ? null : o.collected_at });
      return null;
    } },
    set_request_status: { by: "staff", run: (a) => {
      const r = find("custom_requests", a.p_request) ?? raise("NOT_FOUND"), to = s(a.p_status), reason = s(a.p_reason);
      if (r.status === to || ["completed", "cancelled"].includes(s(r.status)) || to === "new") raise("BAD_TRANSITION");
      if (to === "cancelled" && !reason) raise("REASON_REQUIRED");
      if (to === "cancelled" && rows("orders").some((o) => o.custom_request_id === r.id && o.status !== "cancelled")) raise("HAS_ORDER");
      if (["confirmed", "in_progress", "artwork_ready", "completed"].includes(to) && r.agreed_price === null) raise("PRICE_REQUIRED");
      within({ reason }, () => update("custom_requests", r, { status: to, ...(to === "cancelled" && { cancel_reason: reason }) }));
      return null;
    } },
    convert_custom_request: { by: "staff", run: ({ p_request, p }) => {
      const r = find("custom_requests", p_request) ?? raise("NOT_FOUND"), d = p as Row;
      if (!["confirmed", "in_progress", "artwork_ready"].includes(s(r.status))) raise("BAD_TRANSITION");
      if (r.agreed_price === null) raise("PRICE_REQUIRED");
      if (rows("orders").some((o) => o.custom_request_id === r.id && o.status !== "cancelled")) raise("ALREADY_CONVERTED");
      const saved = insert("orders", { order_number: reference("ORD"), user_id: r.user_id, customer_id: customer(r.user_id, d), custom_request_id: r.id, source: "custom_request", idempotency_key: randomUUID(), full_name: d.full_name, phone: d.phone, email: d.email || null, city: d.city, address: d.address, postal_code: d.postal_code ?? "", delivery_instructions: d.delivery_instructions ?? "", subtotal: r.agreed_price, delivery_charge: d.delivery_charge, delivery_estimate: r.estimated_completion ? `Ready around ${s(r.estimated_completion)}` : "", status: "confirmed" });
      insert("order_items", { order_id: saved.id, title: `Custom artwork: ${s(r.artwork_type)}`, details: [r.reference, r.medium, r.dimensions].filter(Boolean).join(", "), quantity: 1, list_price: r.agreed_price, unit_price: r.agreed_price });
      return { id: saved.id, order_number: saved.order_number };
    } },
    set_user_role: { by: "admin", run: (a, who) => {
      if (who.kind === "user" && who.id === a.p_user) raise("OWN_ROLE");
      update("user_roles", rows("user_roles").find((r) => r.user_id === a.p_user) ?? raise("NOT_FOUND"), { role: a.p_role });
      return null;
    } },
    save_push_subscription: { by: "staff", run: (a, who) => {
      const user_id = who.kind === "user" ? who.id : null, found = rows("push_subscriptions").find((r) => r.endpoint === a.p_endpoint), values = { user_id, p256dh: a.p_p256dh, auth: a.p_auth, device: s(a.p_device).slice(0, 120) };
      return (found ? update("push_subscriptions", found, { ...values, is_active: true }) : insert("push_subscriptions", { endpoint: a.p_endpoint, ...values })).id;
    } },
    dashboard_stats: { by: "staff", run: ({ p_days }) => {
      const orders = rows("orders"), sum = (list: Row[]) => list.reduce((t, o) => t + n(o.total), 0), is = (...list: string[]) => orders.filter((o) => list.includes(s(o.status)));
      const days = Math.min(366, Math.max(1, n(p_days))), today = Date.parse(karachi(new Date())), dates = Array.from({ length: days }, (_, i) => new Date(today - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10));
      const recent = orders.filter((o) => karachi(o.created_at) >= dates[0]!), arts = rows("artworks"), requests = rows("custom_requests");
      return {
        orders: { total: orders.length, pending: is("pending_confirmation").length, confirmed: is("confirmed", "processing", "ready_to_dispatch", "dispatched").length, delivered: is("delivered").length, cancelled: is("cancelled", "returned", "failed_delivery").length, delivered_revenue: sum(is("delivered")), open_value: sum(is("pending_confirmation", "confirmed", "processing", "ready_to_dispatch", "dispatched")), cod_due: sum(is("dispatched", "delivered").filter((o) => o.payment_status === "unpaid")) },
        artworks: { total: arts.length, available: arts.filter((a) => a.is_published && a.availability === "available").length, sold_out: arts.filter((a) => a.availability === "sold").length, drafts: arts.filter((a) => !a.is_published).length, demo: arts.filter((a) => a.is_demo && a.is_published).length },
        requests: { total: requests.length, new: requests.filter((r) => r.status === "new").length, open: requests.filter((r) => !["completed", "cancelled"].includes(s(r.status))).length },
        enquiries_new: rows("contact_enquiries").filter((r) => r.status === "new").length, new_customers: rows("customers").filter((c) => karachi(c.created_at) >= dates[0]!).length,
        by_day: dates.map((day) => { const made = recent.filter((o) => karachi(o.created_at) === day && !["cancelled", "returned"].includes(s(o.status))); return { day, orders: made.length, value: sum(made), delivered: sum(is("delivered").filter((o) => karachi(o.delivered_at) === day)) }; }),
        by_status: Object.fromEntries([...new Set(recent.map((o) => s(o.status)))].map((status) => [status, recent.filter((o) => o.status === status).length])),
        popular: arts.map((a) => ({ id: a.id, title: a.title, slug: a.slug, ordered: rows("order_items").filter((i) => i.artwork_id === a.id && !["cancelled", "returned"].includes(s(find("orders", i.order_id)?.status))).reduce((t, i) => t + n(i.quantity), 0), saved: rows("wishlists").filter((w) => w.artwork_id === a.id).length })).filter((a) => a.ordered + a.saved > 0).sort((a, b) => b.ordered - a.ordered || b.saved - a.saved).slice(0, 8),
      };
    } },
  };
  function call(name: string, args: Row, who: Caller) {
    const f = functions[name] ?? raise(`Could not find the function public.${name}`, "PGRST202", 404);
    if (f.by === "service" ? who.kind !== "service" : who.kind !== "user") raise(`permission denied for function ${name}`, "42501", who.kind === "anon" ? 401 : 403);
    if ((f.by === "staff" && !staff(who)) || (f.by === "admin" && !admin(who))) raise("NOT_ALLOWED", "42501", 403);
    return within({ actor: who.kind === "user" ? who.id : null }, () => f.run(args, who));
  }

  // ---------------------------------------------------------------- Row Level Security, coarsely
  const running = (r: Row) => Boolean(r.is_active) && (!r.starts_at || Date.parse(s(r.starts_at)) <= Date.now()) && (!r.ends_at || Date.parse(s(r.ends_at)) > Date.now());
  function visible(table: string, row: Row, who: Caller): boolean {
    if (who.kind === "service") return true;
    const own = who.kind === "user" && row.user_id === who.id, team = staff(who);
    switch (table) {
      case "categories": case "collections": case "artworks": case "gallery_images": case "faqs": return Boolean(row.is_published) || team;
      case "discounts": case "banners": return running(row) || team;
      case "delivery_zones": return Boolean(row.is_active) || team;
      case "delivery_rates": case "website_settings": case "homepage_sections": return true;
      case "artwork_images": case "artwork_collections": { const a = find("artworks", row.artwork_id); return Boolean(a && visible("artworks", a, who)); }
      case "profiles": return (who.kind === "user" && row.id === who.id) || team;
      case "user_roles": case "orders": case "custom_requests": return own || team;
      case "notifications": return own || (row.user_id === null && team);
      case "wishlists": case "customer_addresses": case "notification_reads": case "notification_preferences": case "push_subscriptions": return own;
      case "order_items": case "order_status_history": { const o = find("orders", row.order_id); return Boolean(o && visible("orders", o, who)); }
      case "custom_request_images": case "custom_request_status_history": { const r = find("custom_requests", row.request_id); return Boolean(r && visible("custom_requests", r, who)); }
      case "contact_enquiries": case "customers": case "coupon_usage": case "coupons": case "inventory_movements": case "internal_notes": case "message_templates": return team;
      case "notification_delivery_logs": case "email_logs": case "activity_logs": return admin(who);
      default: return false;
    }
  }
  function mayWrite(table: string, op: string, row: Row, who: Caller): boolean {
    if (who.kind !== "user") return who.kind === "service";
    const own = row.user_id === who.id;
    switch (table) {
      case "customer_addresses": return own;
      case "wishlists": case "notification_reads": return own && op !== "PATCH";
      case "notification_preferences": return own && op !== "DELETE";
      case "push_subscriptions": return own && op !== "POST";
      case "profiles": return op === "PATCH" && row.id === who.id;
      case "artworks": case "artwork_images": case "artwork_collections": return staff(who);
      case "contact_enquiries": return op === "PATCH" ? staff(who) : op === "DELETE" && admin(who);
      case "customers": case "orders": case "custom_requests": return op === "PATCH" && staff(who);
      case "internal_notes": return op !== "PATCH" && staff(who) && row.author_id === who.id;
      case "categories": case "collections": case "gallery_images": case "website_settings": case "discounts": case "coupons": case "banners": case "homepage_sections": case "faqs": case "message_templates": case "delivery_zones": case "delivery_rates": return admin(who);
      default: return false;
    }
  }
  return { db, rows, insert, update, remove, detach, call, visible, mayWrite, staff, admin, as: <T>(who: Caller, work: () => T) => within({ actor: who.kind === "user" ? who.id : null }, work) };
}
