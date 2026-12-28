import { NextResponse } from "next/server";
import { z } from "zod";
import { PUSH_OFF } from "@/config/channels";
import { fail, mutation } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pushChannel } from "@/services/push";

// Only the browsers' own push services: the server will send requests to this address.
const hosts = /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
const schema = z.object({
  endpoint: z.url({ protocol: /^https$/, hostname: hosts }).max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  device: z.string().max(120).default(""),
});

export const POST = mutation(async (request) => {
  const user = await getUser();
  if (!user) return fail(401, "Sign in first.");
  if (!user.isStaff) return fail(403, "Only the dashboard can use notifications.");
  // Switched off on purpose is not an error: a page opened earlier may still ask.
  if (!pushChannel.enabled) return NextResponse.json({ ok: true, registered: false, message: PUSH_OFF });
  if (!pushChannel.ready) return fail(503, "Push is not set up yet. See PWA_SETUP.md.");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(422, "This browser's push service is not supported.");
  const { endpoint, keys, device } = parsed.data;
  await (await createClient()).rpc("save_push_subscription", { p_endpoint: endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth, p_device: device }).throwOnError();
  return NextResponse.json({ ok: true, registered: true });
});

export const DELETE = mutation(async (request) => {
  if (!(await getUser())) return fail(401, "Sign in first.");
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await request.json());
  await (await createClient()).from("push_subscriptions").delete().eq("endpoint", endpoint).throwOnError();
  return NextResponse.json({ ok: true });
});
