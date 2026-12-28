import { beforeEach, describe, expect, it, vi } from "vitest";
import { readEmailChannel, readPushChannel } from "@/config/channels";

const resend = vi.hoisted(() => ({ made: vi.fn(), send: vi.fn(async () => ({ data: { id: "r1" }, error: null })) }));
const push = vi.hoisted(() => vi.fn(async () => ({})));
const db = vi.hoisted(() => ({ touched: [] as string[], logs: [] as Record<string, unknown>[] }));
vi.mock("resend", () => ({ Resend: class { emails = { send: resend.send }; constructor() { resend.made(); } } }));
vi.mock("web-push", () => ({ sendNotification: push }));
vi.mock("next/server", () => ({ after: (work: () => Promise<unknown>) => { pending.push(work()); } }));
vi.mock("@/services/settings", () => ({ getSiteSettings: async () => ({ contact: {}, email: { admin: true, customer: true } }) }));
/** Answers every query with fixed rows, and remembers which tables were asked. */
vi.mock("@/lib/supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from(table: string) {
      db.touched.push(table);
      const data = { contact_enquiries: { full_name: "A", phone: "+923001234567", email: null, subject: "S", message: "M" }, email_logs: [{ id: "log1" }], notifications: [{ id: "n1", kind: "enquiry", title: "New message", href: "/admin" }],
        push_subscriptions: [{ id: "d1", user_id: "u1", endpoint: "https://push.example", p256dh: "p", auth: "a", device: "" }], notification_preferences: [], user_roles: [{ user_id: "u1" }] }[table] ?? [];
      const query: object = new Proxy({}, { get: (_, name) => name === "then" ? (done: (v: unknown) => void) => done({ data, error: null }) : (value: Record<string, unknown>) => { if (table === "email_logs" && name === "update") db.logs.push(value); return query; } });
      return query;
    },
  }),
}));
const pending: Promise<unknown>[] = [];
const emailKeys = { RESEND_API_KEY: "re_x", RESEND_FROM_EMAIL: "Shop <a@example.test>", ADMIN_NOTIFICATION_EMAIL: "b@example.test" };
const pushKeys = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "k", VAPID_SUBJECT: "mailto:a@example.test" };
const none = { RESEND_API_KEY: "", RESEND_FROM_EMAIL: "", ADMIN_NOTIFICATION_EMAIL: "", NEXT_PUBLIC_VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", VAPID_SUBJECT: "" };

async function withEnv(env: Record<string, string>) {
  for (const [name, value] of Object.entries({ ...none, ...env })) vi.stubEnv(name, value);
  vi.resetModules();
  return { ...(await import("@/services/events")), ...(await import("@/services/email")), ...(await import("@/services/push")) };
}
beforeEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); db.touched = []; db.logs = []; pending.length = 0; });

describe("switches", () => {
  it("email is off unless it is switched on, and then asks for nothing", () => {
    for (const env of [{}, { RESEND_EMAIL_ENABLED: "false", ...emailKeys }, { RESEND_EMAIL_ENABLED: "maybe" }]) expect(readEmailChannel(env)).toMatchObject({ enabled: false, ready: false, problems: [] });
  });
  it("email that is on names what is missing or wrong", () => {
    expect(readEmailChannel({ RESEND_EMAIL_ENABLED: "true" }).problems).toEqual(["RESEND_API_KEY is empty", "RESEND_FROM_EMAIL is empty"]);
    expect(readEmailChannel({ ...emailKeys, RESEND_EMAIL_ENABLED: "true", RESEND_FROM_EMAIL: "Shop" }).problems).toHaveLength(1);
    for (const from of ["a@example.test", "Shop <a@example.test>"]) expect(readEmailChannel({ ...emailKeys, RESEND_EMAIL_ENABLED: " TRUE ", RESEND_FROM_EMAIL: from }).ready).toBe(true);
  });
  it("push is on unless it is switched off", () => {
    expect(readPushChannel(pushKeys).ready).toBe(true);
    expect(readPushChannel({}).problems).toHaveLength(3);
    expect(readPushChannel({ ...pushKeys, PUSH_NOTIFICATIONS_ENABLED: "false" })).toMatchObject({ enabled: false, ready: false, problems: [] });
  });
});

describe("the channels do not depend on each other", () => {
  it.each([[true, true], [true, false], [false, true], [false, false]])("email %s, push %s", async (email, alerts) => {
    const { announce } = await withEnv({ ...emailKeys, ...pushKeys, RESEND_EMAIL_ENABLED: String(email), PUSH_NOTIFICATIONS_ENABLED: String(alerts) });
    announce("e1", "admin_enquiry");
    await Promise.all(pending);
    expect(resend.made).toHaveBeenCalledTimes(email ? 1 : 0);
    expect(resend.send).toHaveBeenCalledTimes(email ? 1 : 0);
    expect(db.touched.includes("email_logs")).toBe(email);
    expect(push).toHaveBeenCalledTimes(alerts ? 1 : 0);
    expect(db.touched.includes("push_subscriptions")).toBe(alerts);
  });
  it("email that is off touches nothing, even for a test or a retry", async () => {
    const { sendEmail, sendTestEmail, retryEmail } = await withEnv({ RESEND_EMAIL_ENABLED: "false" });
    await sendEmail("order_received", "o1");
    for (const answer of [await sendTestEmail("a@example.test"), await retryEmail("log1")]) expect(answer).toEqual({ ok: false, message: "Email notifications are disabled." });
    expect(db.touched).toEqual([]);
    expect(resend.made).not.toHaveBeenCalled();
  });
  it("email that is on without keys is logged as not sent, never as failed, and push still goes", async () => {
    const { announce } = await withEnv({ ...pushKeys, RESEND_EMAIL_ENABLED: "true", ADMIN_NOTIFICATION_EMAIL: "b@example.test", PUSH_NOTIFICATIONS_ENABLED: "true" });
    announce("e1", "admin_enquiry");
    await Promise.all(pending);
    expect(db.logs).toEqual([{ status: "skipped", error: expect.stringContaining("RESEND_API_KEY is empty") }]);
    expect(resend.made).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledTimes(1);
  });
});
