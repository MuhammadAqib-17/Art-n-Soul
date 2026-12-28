import { brand } from "@/config/brand";
import { formatDate, formatPrice, whatsappLink } from "@/lib/format";
import type { Tables } from "@/types/database";

/**
 * Every email the store sends, as plain functions: data in, words out. Nothing here
 * reads the database or sends anything (services/email.ts does), so all of them can
 * be tested and previewed. The brand comes from config/brand.ts, like everywhere else.
 */
export type OrderEmail = "admin_order" | "admin_cancelled" | "order_received" | "order_confirmed" | "order_dispatched" | "order_delivered" | "order_cancelled";
export type EmailTemplate = OrderEmail | "admin_request" | "request_received" | "admin_enquiry" | "test";

export type Content = {
  to: string; subject: string; heading: string; intro: string; rows?: [string, string][];
  items?: { title: string; detail: string; amount: string }[]; note?: string; button?: { label: string; href: string }; link?: { label: string; href: string };
};
type Footer = { email?: string; location?: string; whatsapp?: string };

export type OrderData = Pick<Tables<"orders">,
  "id" | "order_number" | "tracking_token" | "full_name" | "phone" | "email" | "city" | "address" | "postal_code" | "customer_note" | "self_pickup" | "coupon_code" | "coupon_discount" | "delivery_charge"
  | "total" | "courier_name" | "tracking_number" | "tracking_url" | "delivery_estimate" | "cancel_reason"> & { items: Pick<Tables<"order_items">, "title" | "details" | "quantity" | "line_total">[] };
export type RequestData = Pick<Tables<"custom_requests">, "id" | "reference" | "full_name" | "phone" | "email" | "artwork_type" | "artwork_title" | "description" | "dimensions" | "medium" | "budget" | "needed_by">;
export type EnquiryData = Pick<Tables<"contact_enquiries">, "full_name" | "phone" | "email" | "subject" | "message">;

const page = (path: string) => `${brand.siteUrl}${path}`;
const filled = (rows: [string, string][]) => rows.filter(([, value]) => value);

/** Null when the customer gave no email address. */
export function orderEmail(template: OrderEmail, o: OrderData, admin: string): Content | null {
  const items = o.items.map((i) => ({ title: i.title, detail: `${i.details}${i.quantity > 1 ? `, quantity ${i.quantity}` : ""}`, amount: formatPrice(i.line_total) }));
  const totals: [string, string][] = [
    ...(o.coupon_discount ? [[`Coupon ${o.coupon_code ?? ""}`, `- ${formatPrice(o.coupon_discount)}`] as [string, string]] : []),
    ["Delivery", o.delivery_charge ? formatPrice(o.delivery_charge) : "Free"], ["To pay in cash", formatPrice(o.total)],
  ];
  const place: [string, string] = o.self_pickup ? ["Collection", "From the studio"] : ["Delivery to", `${o.address}\n${o.city} ${o.postal_code}`.trim()];
  const open = { label: "Open the order", href: page(`/admin/orders/${o.id}`) };

  if (template === "admin_order") return { to: admin, subject: `New order ${o.order_number}`, heading: "New order", intro: `${o.full_name} has ordered with cash on delivery. Call or message them to confirm it.`, items, rows: filled([...totals, ["Phone", o.phone], place, ["Note", o.customer_note]]), button: open };
  if (template === "admin_cancelled") return { to: admin, subject: `Order cancelled: ${o.order_number}`, heading: "An order was cancelled", intro: o.cancel_reason || "No reason was given.", items, rows: [["Customer", o.full_name], ["Phone", o.phone], ["Value", formatPrice(o.total)]], button: open };
  if (!o.email) return null;

  const customer = { to: o.email, items, button: { label: "See your order", href: page(`/order/${o.tracking_token}`) } };
  switch (template) {
    case "order_received":
      return { ...customer, subject: `We have your order ${o.order_number}`, heading: "Thank you for your order", intro: `${o.full_name}, your piece is reserved for you. We will contact you on ${o.phone} to confirm the order before anything is sent. You pay in cash when it reaches you.`, rows: [...totals, place] };
    case "order_confirmed":
      return { ...customer, subject: `Order ${o.order_number} is confirmed`, heading: "Your order is confirmed", intro: o.self_pickup ? "We will let you know as soon as it is ready to collect." : "It will be packed with care, and we will write again when it is on its way.", rows: [...totals, place] };
    case "order_dispatched":
      return { ...customer, subject: `Order ${o.order_number} is on its way`, heading: "Your order is on its way", intro: `Please keep ${formatPrice(o.total)} ready in cash for the courier.`, rows: filled([...totals, ["Courier", o.courier_name], ["Tracking number", o.tracking_number], ["Expected", o.delivery_estimate], place]), ...(o.tracking_url && { link: { label: "Follow the parcel with the courier", href: o.tracking_url } }) };
    case "order_delivered":
      return { ...customer, subject: `Order ${o.order_number} has been delivered`, heading: "It has arrived", intro: "We hope you love having it on your wall. If anything is not right, please tell us straight away.", rows: totals };
    case "order_cancelled":
      return { ...customer, subject: `Order ${o.order_number} has been cancelled`, heading: "Your order was cancelled", intro: `${o.full_name}, this order will not be sent and there is nothing to pay.`, rows: filled([["Reason", o.cancel_reason]]), note: "If this is a surprise, or you would still like the piece, please get in touch. We will gladly help.", button: { label: "See your order", href: customer.button.href } };
  }
}

export function requestEmail(template: "admin_request" | "request_received", r: RequestData, admin: string): Content | null {
  const rows = filled([["Request number", r.reference], ["Artwork", r.artwork_type], ["Inspired by", r.artwork_title], ["Size", r.dimensions], ["Medium", r.medium], ["Budget", r.budget], ["Needed by", r.needed_by ? formatDate(r.needed_by) : ""]]);
  if (template === "admin_request") return { to: admin, subject: `New custom request ${r.reference}`, heading: "Somebody would like a custom artwork", intro: r.description, rows: [["Customer", r.full_name], ["Phone", r.phone], ...rows], note: "Reference photographs are private and can only be seen in the dashboard.", button: { label: "Open the request", href: page(`/admin/requests/${r.id}`) } };
  return r.email ? { to: r.email, subject: `We have your request ${r.reference}`, heading: "Your request has arrived", intro: `Thank you, ${r.full_name}. The artist will read it and contact you on ${r.phone} to talk through the details and the price. Nothing is agreed until then.`, rows, button: { label: "Check its progress", href: page("/track") } } : null;
}

export const enquiryEmail = (e: EnquiryData, admin: string): Content => ({
  to: admin, subject: `New message${e.subject ? `: ${e.subject}` : ""}`, heading: "New message", intro: e.message, rows: filled([["From", e.full_name], ["Phone", e.phone], ["Email", e.email ?? ""]]), button: { label: "Open in the dashboard", href: page("/admin/enquiries") },
});

export const testEmailContent = (to: string): Content => ({ to, subject: `Test email from ${brand.name}`, heading: "Email is working", intro: "This is a test from your dashboard. Orders, requests and messages will arrive looking like this." });

// ---------------------------------------------------------------- Layout
const esc = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (value: string) => esc(value).replaceAll("\n", "<br>");
const color = { paper: "#f6f1e7", linen: "#ebe3d4", line: "#d8cdb9", ink: "#23201b", umber: "#5f5548", brass: "#7d5c25", glow: "#d3b47a", wall: "#2a3833" };
const serif = "Georgia,'Times New Roman',serif";

/** The same logo as the website. Email programs do not show SVG, so an SVG logo falls back to the name. */
function logo() {
  if (brand.logoUrl && !/\.svg($|\?)/i.test(brand.logoUrl)) {
    const src = brand.logoUrl.startsWith("/") ? page(brand.logoUrl) : brand.logoUrl;
    return `<img src="${esc(src)}" alt="${esc(brand.name)}" height="36" style="display:block;height:36px;width:auto;max-width:220px;border:0;color:${color.paper};font:italic 24px ${serif}">`;
  }
  const [first = "", ...rest] = brand.name.split(" ");
  return `<span style="font-family:${serif};font-style:italic;font-size:27px;color:${color.paper}">${esc(first)}</span>${rest.length ? `<span style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:${color.paper}">&nbsp; ${esc(rest.join(" "))}</span>` : ""}`;
}

/** Tables and inline styles, because that is what email programs understand. */
export function renderEmail(c: Content, contact: Footer = {}) {
  const cell = `padding:10px 0;border-bottom:1px solid ${color.line};vertical-align:top`;
  const table = (body: string, top: boolean) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${top ? `border-top:1px solid ${color.line}` : ""}">${body}</table>`;
  const items = (c.items ?? []).map((i) => `<tr><td style="${cell}"><span style="font-family:${serif};font-size:18px">${esc(i.title)}</span>${i.detail ? `<br><span style="font-size:13px;color:${color.umber}">${esc(i.detail)}</span>` : ""}</td><td style="${cell};padding-left:16px;text-align:right;white-space:nowrap">${esc(i.amount)}</td></tr>`).join("");
  const rows = (c.rows ?? []).map(([label, value]) => `<tr><td style="${cell};color:${color.umber};font-size:14px">${esc(label)}</td><td style="${cell};padding-left:16px;text-align:right;font-size:14px;word-break:break-word${label === "To pay in cash" ? ";font-weight:bold" : ""}">${lines(value)}</td></tr>`).join("");
  const plain = `color:${color.umber};text-decoration:underline`;
  const reach = [
    contact.whatsapp && `<a href="${esc(whatsappLink(contact.whatsapp, `Hello ${brand.name}`))}" style="${plain}">WhatsApp</a>`,
    contact.email && `<a href="mailto:${esc(contact.email)}" style="${plain}">${esc(contact.email)}</a>`, contact.location && esc(contact.location),
  ].filter(Boolean).join(" &nbsp;|&nbsp; ");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(c.subject)}</title>
<style>@media (max-width:480px){.outer{padding:0!important}.pad{padding-left:22px!important;padding-right:22px!important}.button a{display:block!important;text-align:center!important}}</style></head>
<body style="margin:0;background:${color.linen};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${color.ink};line-height:1.55">
<div style="display:none;max-height:0;overflow:hidden">${esc(c.intro.slice(0, 120))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${color.linen}"><tr><td align="center" class="outer" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${color.paper}">
<tr><td class="pad" style="background:${color.wall};padding:22px 32px"><a href="${esc(brand.siteUrl)}" style="text-decoration:none">${logo()}</a></td></tr>
<tr><td class="pad" style="padding:34px 32px">
<h1 style="margin:0 0 12px;font-family:${serif};font-weight:normal;font-size:27px;line-height:1.2">${esc(c.heading)}</h1>
<p style="margin:0 0 22px;font-size:16px">${lines(c.intro)}</p>
${items && table(items, true)}
${rows && table(rows, !items)}
${c.button ? `<p class="button" style="margin:28px 0 0"><a href="${esc(c.button.href)}" style="display:inline-block;background:${color.ink};color:${color.paper};text-decoration:none;padding:14px 24px;font-size:15px">${esc(c.button.label)}</a></p>` : ""}
${c.link ? `<p style="margin:18px 0 0;font-size:15px"><a href="${esc(c.link.href)}" style="color:${color.brass}">${esc(c.link.label)}</a></p>` : ""}
${c.note ? `<p style="margin:26px 0 0;font-size:14px;color:${color.umber}">${lines(c.note)}</p>` : ""}
</td></tr>
<tr><td class="pad" style="padding:18px 32px 26px;font-size:12px;color:${color.umber};border-top:1px solid ${color.line}">${esc(brand.name)}${brand.tagline ? `. ${esc(brand.tagline)}` : ""}${reach ? `<br>${reach}` : ""}</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    c.heading, "", c.intro, "", ...(c.items ?? []).map((i) => `${i.title}${i.detail ? ` (${i.detail})` : ""}: ${i.amount}`), ...(c.rows ?? []).map(([k, v]) => `${k}: ${v}`), "",
    c.button ? `${c.button.label}: ${c.button.href}` : "", c.link ? `${c.link.label}: ${c.link.href}` : "", c.note ?? "", "", brand.name, contact.email ?? "",
  ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { html, text };
}
