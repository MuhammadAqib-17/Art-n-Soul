import "server-only";
import { sendNotification } from "web-push";
import { brand } from "@/config/brand";
import { PUSH_OFF, readPushChannel } from "@/config/channels";
import { createPrivilegedClient } from "@/lib/supabase/admin";

export const pushChannel = readPushChannel(process.env);
const vapid = { publicKey: pushChannel.publicKey, privateKey: pushChannel.privateKey, subject: pushChannel.subject };

type Device = { id: string; endpoint: string; p256dh: string; auth: string; device: string };
type Message = { id: string | null; title: string; body: string; href: string };

async function sendTo(device: Device, message: Message) {
  const db = createPrivilegedClient();
  let status: "sent" | "expired" | "failed" = "sent", problem = "";
  try {
    await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify({ title: message.title, body: message.body, href: message.href, tag: message.id ?? "test" }), { vapidDetails: vapid, TTL: 60 * 60 * 24, urgency: "high", timeout: 10_000 });
    await db.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", device.id);
  } catch (error) {
    const code = (error as { statusCode?: number }).statusCode;
    // The browser has dropped this device, so stop trying.
    status = code === 404 || code === 410 ? "expired" : "failed";
    problem = error instanceof Error ? error.message : String(error);
    if (status === "expired") await db.from("push_subscriptions").update({ is_active: false }).eq("id", device.id);
  }
  await db.from("notification_delivery_logs").upsert({ notification_id: message.id, subscription_id: device.id, device: device.device, status, error: problem.slice(0, 300) }, { onConflict: "notification_id,subscription_id", ignoreDuplicates: true });
  return { status, problem };
}

/**
 * Sends every staff notification that has not been pushed yet. Each is claimed
 * first (pushed_at), so two servers running this at once cannot send it twice.
 * The text never includes customer names, because it shows on a lock screen.
 */
export async function pushPending() {
  if (!pushChannel.ready) return;
  try {
    const db = createPrivilegedClient();
    const { data: claimed } = await db.from("notifications").update({ pushed_at: new Date().toISOString() })
      .is("user_id", null).is("pushed_at", null).gte("created_at", new Date(Date.now() - 60 * 60_000).toISOString()).select("id, kind, title, href").throwOnError();
    if (!claimed.length) return;
    const [devices, preferences, staff] = await Promise.all([
      db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth, device").eq("is_active", true).throwOnError(),
      db.from("notification_preferences").select("user_id, push_kinds").throwOnError(),
      db.from("user_roles").select("user_id").in("role", ["staff", "admin"]).throwOnError(),
    ]);
    const allowed = new Set(staff.data.map((s) => s.user_id));
    const chosen = new Map(preferences.data.map((p) => [p.user_id, p.push_kinds]));
    const wants = (user: string, kind: string) => (chosen.get(user) ?? ["order", "request", "enquiry", "cancellation", "stock", "attention", "system"]).includes(kind);
    await Promise.all(claimed.flatMap((n) => devices.data.filter((d) => allowed.has(d.user_id) && wants(d.user_id, n.kind)).map((d) => sendTo(d, { id: n.id, title: `${brand.name}: ${n.title}`, body: "Open the dashboard to see it.", href: n.href }))));
  } catch (error) {
    console.error("[push]", error instanceof Error ? error.message : error);
  }
}

export async function pushTest(userId: string) {
  if (!pushChannel.enabled) return { ok: false, message: PUSH_OFF };
  if (!pushChannel.ready) return { ok: false, message: "Push is not set up yet. See PWA_SETUP.md." };
  const { data } = await createPrivilegedClient().from("push_subscriptions").select("id, endpoint, p256dh, auth, device").eq("user_id", userId).eq("is_active", true).throwOnError();
  if (!data.length) return { ok: false, message: "No device is signed up yet. Turn notifications on first." };
  const results = await Promise.all(data.map((d) => sendTo(d, { id: null, title: `${brand.name} notifications are working`, body: "New orders and requests will appear like this.", href: "/admin/notifications" })));
  const sent = results.filter((r) => r.status === "sent").length;
  return sent ? { ok: true, message: `Sent to ${sent} ${sent === 1 ? "device" : "devices"}` } : { ok: false, message: results[0]!.status === "expired" ? "This device's sign-up has expired. Turn notifications off and on again." : `The push service refused it: ${results[0]!.problem}` };
}
