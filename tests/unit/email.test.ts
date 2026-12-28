import { describe, expect, it } from "vitest";
import { brand } from "@/config/brand";
import { enquiryEmail, orderEmail, renderEmail, requestEmail, testEmailContent, type OrderData, type OrderEmail, type RequestData } from "@/services/email-templates";

export const sampleOrder: OrderData = {
  id: "11111111-1111-4111-8111-111111111111", order_number: "ORD-260214-7KQ2MX", tracking_token: "22222222-2222-4222-8222-222222222222", full_name: "Example Customer", phone: "+923001234567", email: "customer@example.test",
  city: "Lahore", address: "House 1, Example Street", postal_code: "54000", customer_note: "Please call first", self_pickup: false, coupon_code: "WELCOME10", coupon_discount: 4000, delivery_charge: 300, total: 36300,
  courier_name: "TCS", tracking_number: "TCS-123", tracking_url: "https://courier.example/TCS-123", delivery_estimate: "3 to 5 working days", cancel_reason: "The piece was damaged", items: [{ title: "Example Painting", details: "Oil on canvas, 60 × 40 cm", quantity: 2, line_total: 40000 }],
};
export const sampleRequest: RequestData = { id: "33333333-3333-4333-8333-333333333333", reference: "REQ-260214-7KQ2MX", full_name: "Example Customer", phone: "+923001234567", email: "customer@example.test", artwork_type: "Oil painting", artwork_title: "Low Tide", description: "Our old house in Murree.\nWarm colours, please.", dimensions: "90 × 60 cm", medium: "Oil", budget: "", needed_by: "2027-03-01" };
const admin = "studio@example.test", forCustomer: OrderEmail[] = ["order_received", "order_confirmed", "order_dispatched", "order_delivered", "order_cancelled"];

export const everyEmail = () => [
  ...(["admin_order", "admin_cancelled", ...forCustomer] as const).map((t) => [t, orderEmail(t, sampleOrder, admin)!] as const),
  ["admin_request", requestEmail("admin_request", sampleRequest, admin)!] as const, ["request_received", requestEmail("request_received", sampleRequest, admin)!] as const,
  ["admin_enquiry", enquiryEmail({ full_name: "Example Customer", phone: "+923001234567", email: null, subject: "Framing", message: "Do you frame the pieces?" }, admin)] as const, ["test", testEmailContent(admin)] as const,
];

describe("emails", () => {
  it.each(everyEmail())("%s is complete, branded and goes to the right person", (name, content) => {
    expect(content.to).toBe(name.startsWith("admin_") || name === "test" ? admin : "customer@example.test");
    const { html, text } = renderEmail(content, { email: "hello@example.test" });
    expect(html).toContain(brand.name.split(" ")[0]);
    expect(html).toContain("hello@example.test");
    for (const out of [html, text, content.subject]) expect(out).not.toMatch(/undefined|null|NaN|\[object/);
    if (content.button) for (const out of [html, text]) expect(out).toContain(content.button.href);
  });
  it("never writes to a customer without an address, and still tells the studio", () => {
    for (const t of forCustomer) expect(orderEmail(t, { ...sampleOrder, email: null }, admin)).toBeNull();
    expect(orderEmail("admin_order", { ...sampleOrder, email: null }, admin)).not.toBeNull();
    expect(requestEmail("request_received", { ...sampleRequest, email: null }, admin)).toBeNull();
  });
  it("says what matters", () => {
    const text = (t: OrderEmail, change = {}) => renderEmail(orderEmail(t, { ...sampleOrder, ...change }, admin)!).text;
    expect(text("order_dispatched")).toContain("https://courier.example/TCS-123");
    expect(text("order_dispatched", { tracking_url: "", courier_name: "" })).not.toMatch(/Courier:|Follow/);
    expect(text("order_cancelled")).toContain("Reason: The piece was damaged");
    expect(text("order_cancelled")).not.toContain("To pay in cash");
    expect(text("order_received", { self_pickup: true })).not.toContain("Example Street");
  });
  it("customers get their private link and never a dashboard link", () => {
    for (const t of forCustomer) { const { html } = renderEmail(orderEmail(t, sampleOrder, admin)!); expect(html).toContain(`/order/${sampleOrder.tracking_token}`); expect(html).not.toContain("/admin/"); }
  });
  it("escapes everything a customer typed", () => {
    const { html } = renderEmail({ to: admin, subject: "<b>Hi</b>", heading: "Hi", intro: "<script>alert(1)</script>\nSecond line", rows: [["Note", '"><img src=x onerror=1>']], button: { label: "Open", href: 'https://x.test/"onclick="1' } });
    expect(html).not.toMatch(/<script|<img src=x|<b>Hi|href="[^"]*"onclick/);
    expect(html).toContain("<br>Second line");
  });
});
