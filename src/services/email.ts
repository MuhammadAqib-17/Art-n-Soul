import "server-only";
import { Resend } from "resend";
import { brand } from "@/config/brand";
import { EMAIL_OFF, readEmailChannel } from "@/config/channels";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import { enquiryEmail, orderEmail, renderEmail, requestEmail, testEmailContent, type Content, type EmailTemplate } from "./email-templates";
import { getSiteSettings } from "./settings";

/**
 * The one place that talks to Resend. The words are in email-templates.ts.
 *  - it runs after the order or request is saved, and never throws into that flow
 *  - each email has one row in email_logs, whose unique key stops it going out twice
 *  - while RESEND_EMAIL_ENABLED is not true, it does nothing at all: no log, no client, no call
 *  - whatever fails can be sent again from Dashboard > Email and push logs
 */
export type { EmailTemplate };
export const emailChannel = readEmailChannel(process.env);
/** A sender written as a plain address still arrives under the store's name. */
const sender = emailChannel.from.includes("<") ? emailChannel.from : `${brand.name} <${emailChannel.from}>`;
/** An email still "queued" after this long was interrupted, for example by a restart. */
export const STUCK_AFTER_MS = 15 * 60_000;

/** Builds an email from what is saved, so sending again later always says the current truth. */
async function build(template: EmailTemplate, id: string, to?: string): Promise<Content | null> {
  const db = createPrivilegedClient(), admin = emailChannel.admin;
  switch (template) {
    case "test": return testEmailContent(to ?? admin);
    case "admin_enquiry": {
      const { data } = await db.from("contact_enquiries").select("full_name, phone, email, subject, message").eq("id", id).maybeSingle().throwOnError();
      return data && enquiryEmail(data, admin);
    }
    case "admin_request": case "request_received": {
      const { data } = await db.from("custom_requests").select("*").eq("id", id).maybeSingle().throwOnError();
      return data && requestEmail(template, data, admin);
    }
    default: {
      const { data } = await db.from("orders").select("*, items:order_items(title, details, quantity, line_total)").eq("id", id).maybeSingle().throwOnError();
      return data && orderEmail(template, data, admin);
    }
  }
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function deliver(logId: string, content: Content, before: number) {
  const db = createPrivilegedClient();
  if (!emailChannel.ready) {
    const error = `Resend is not set up: ${emailChannel.problems.join(", ")}. See RESEND_SETUP.md.`;
    await db.from("email_logs").update({ status: "skipped", error }).eq("id", logId);
    return { ok: false, message: error };
  }
  const { contact } = await getSiteSettings();
  const { html, text } = renderEmail(content, contact);
  let problem = "", attempts = before;
  for (let i = 0; i < 3; i++) {
    if (i) await wait(700 * 3 ** (i - 1));
    // One key for all tries, so Resend itself refuses a duplicate. A later "Send again"
    // follows a recorded failure and may have new content, so it gets a new key.
    const { data, error } = await new Resend(emailChannel.key).emails
      .send({ from: sender, to: content.to, subject: content.subject, html, text, ...(contact.email && { replyTo: contact.email }) }, { idempotencyKey: `email-${logId}-${before}` })
      .catch((e: unknown) => ({ data: null, error: { message: e instanceof Error ? e.message : "No answer from Resend", statusCode: 500 } }));
    attempts++;
    if (!error) {
      await db.from("email_logs").update({ status: "sent", provider_id: data?.id ?? null, error: "", attempts }).eq("id", logId);
      return { ok: true, message: `Resend accepted the email to ${content.to}` };
    }
    problem = error.message;
    const code = "statusCode" in error ? error.statusCode : null;
    if (code !== null && code < 500 && code !== 429) break; // Trying again will not help.
  }
  await db.from("email_logs").update({ status: "failed", error: problem.slice(0, 500), attempts }).eq("id", logId);
  return { ok: false, message: problem };
}

/** Sends one email about one thing, once. Never throws. Does nothing while email is switched off. */
export async function sendEmail(template: Exclude<EmailTemplate, "test">, id: string) {
  if (!emailChannel.enabled) return;
  try {
    const forAdmin = template.startsWith("admin_");
    const { email } = await getSiteSettings();
    if (forAdmin ? !email.admin || !emailChannel.admin : !email.customer) return;
    const content = await build(template, id);
    if (!content) return;
    const { data } = await createPrivilegedClient().from("email_logs")
      .upsert({ template, entity_id: id, recipient: content.to, subject: content.subject, dedupe_key: `${template}:${id}` }, { onConflict: "dedupe_key", ignoreDuplicates: true }).select("id").throwOnError();
    if (data[0]) await deliver(data[0].id, content, 0);
  } catch (error) {
    console.error("[email]", template, error instanceof Error ? error.message : error);
  }
}

export async function sendTestEmail(to: string) {
  if (!emailChannel.enabled) return { ok: false, message: EMAIL_OFF };
  const content = testEmailContent(to);
  const { data } = await createPrivilegedClient().from("email_logs").insert({ template: "test", recipient: to, subject: content.subject, dedupe_key: `test:${crypto.randomUUID()}` }).select("id").single().throwOnError();
  return deliver(data.id, content, 0);
}

export async function retryEmail(logId: string) {
  if (!emailChannel.enabled) return { ok: false, message: EMAIL_OFF };
  const db = createPrivilegedClient();
  // Claiming the row first means two people pressing the button send one email.
  const claim = () => db.from("email_logs").update({ status: "queued" }).eq("id", logId);
  const columns = "id, template, entity_id, recipient, attempts";
  const { data: failed } = await claim().in("status", ["failed", "skipped"]).select(columns).maybeSingle().throwOnError();
  const log = failed ?? (await claim().eq("status", "queued").lt("updated_at", new Date(Date.now() - STUCK_AFTER_MS).toISOString()).select(columns).maybeSingle().throwOnError()).data;
  if (!log) return { ok: false, message: "That email has already been sent." };
  const giveUp = async (message: string) => { await db.from("email_logs").update({ status: "failed", error: message }).eq("id", logId); return { ok: false, message }; };
  try {
    const content = await build(log.template as EmailTemplate, log.entity_id ?? "", log.recipient);
    if (!content) return await giveUp("The order or request no longer exists, or has no email address.");
    // The address may have been corrected since.
    await db.from("email_logs").update({ recipient: content.to, subject: content.subject }).eq("id", logId);
    return await deliver(log.id, content, log.attempts);
  } catch (error) {
    console.error("[email]", log.template, error instanceof Error ? error.message : error);
    return giveUp("The email could not be prepared. Please try again.");
  }
}
