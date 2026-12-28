import "server-only";
import { after } from "next/server";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import { emailChannel, sendEmail, type EmailTemplate } from "./email";
import { pushPending } from "./push";

/**
 * Emails and pushes, once the visitor already has their answer. Nothing here can undo
 * what was saved. The two do not wait for or look at each other, and either can be switched off.
 */
export function announce(id: string, ...templates: Exclude<EmailTemplate, "test">[]) {
  after(() => Promise.all([pushPending(), ...templates.map((t) => sendEmail(t, id))]));
}

let lastRun = 0;
/** Lets go of unconfirmed orders and raises reminders, at most every five minutes per server. */
export function housekeeping() {
  if (Date.now() - lastRun < 5 * 60_000) return;
  lastRun = Date.now();
  after(async () => {
    try {
      const db = createPrivilegedClient();
      await db.rpc("run_maintenance").throwOnError();
      await pushPending();
      if (!emailChannel.enabled) return;
      // Orders the database cancelled by itself. The email log makes sure each is written about once.
      const { data } = await db.from("orders").select("id").eq("status", "cancelled").eq("cancel_reason", "Not confirmed in time, so the reservation expired").gte("updated_at", new Date(Date.now() - 86_400_000).toISOString()).limit(50).throwOnError();
      for (const { id } of data) { await sendEmail("admin_cancelled", id); await sendEmail("order_cancelled", id); }
    }
    catch (error) { console.error("[maintenance]", (error as { message?: string }).message ?? error); }
  });
}
