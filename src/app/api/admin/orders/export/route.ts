import { orderStatusLabels, paymentLabels } from "@/config/statuses";
import { fail } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listOrders, listParams } from "@/services/admin";

/** Quotes a value, and stops a spreadsheet from running customer text as a formula. */
const cell = (value: string | number | null) => {
  if (typeof value === "number") return String(value);
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};
/** 0300 1234567 stays text in Excel; +923001234567 would turn into a rounded number. */
const localPhone = (phone: string) => phone.replace(/^\+92(3\d{2})(\d{7})$/, "0$1 $2");

/** The orders behind the current filters, at most 1,000 in one file. */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user?.isStaff) return fail(user ? 403 : 401, "Sign in to the dashboard first.");
  const list = await listOrders(listParams(Object.fromEntries(new URL(request.url).searchParams)), true);
  if (!list.ok) return fail(500, "The orders could not be read. Please try again.");
  const head = ["Order", "Placed", "Status", "Payment", "Name", "Phone", "Email", "City", "Address", "Artwork", "Subtotal", "Offer", "Coupon", "Coupon discount", "Delivery", "Total", "Courier", "Tracking number"];
  const rows = list.rows.map((o) => [o.order_number, formatDateTime(o.created_at), orderStatusLabels[o.status], paymentLabels[o.payment_status], o.full_name, localPhone(o.phone), o.email, o.city, o.address, o.items.map((i) => `${i.quantity} x ${i.title}`).join("; "), o.subtotal, o.discount_total, o.coupon_code, o.coupon_discount, o.delivery_charge, o.total, o.courier_name, o.tracking_number]);
  // The byte order mark tells Excel the file is UTF-8.
  return new Response(`\uFEFF${[head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
