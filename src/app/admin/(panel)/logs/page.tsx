import type { Metadata } from "next";
import { TableWrap } from "@/components/admin/controls";
import { RetryEmail, TestEmail } from "@/components/admin/logs-buttons";
import { AdminEmpty, AdminError, AdminHeader, Panel } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { EMAIL_OFF, PUSH_OFF } from "@/config/channels";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listEmailLogs, listParams, listPushLogs, pageHref } from "@/services/admin";
import { emailChannel, STUCK_AFTER_MS } from "@/services/email";
import { pushChannel } from "@/services/push";

export const metadata: Metadata = { title: "Email and push logs" };
const words = { queued: "Waiting", sent: "Accepted by Resend", failed: "Failed", skipped: "Not sent" };

export default async function LogsPage({ searchParams }: PageProps<"/admin/logs">) {
  const user = await requireAdmin();
  const raw = await searchParams;
  const { page } = listParams(raw);
  // eslint-disable-next-line react-hooks/purity -- rendered per request, on the server
  const stuckBefore = Date.now() - STUCK_AFTER_MS;
  const [emails, pushes] = await Promise.all([listEmailLogs(page), listPushLogs()]);
  return (
    <>
      <AdminHeader title="Email and push logs" text="A saved order or request is never lost because an email or alert failed. You can send a failed email again here." />
      <Panel title="Set-up" className="mb-4"><div className="flex flex-wrap items-center gap-x-8 gap-y-3 p-5 text-[0.9375rem]">
        {!emailChannel.enabled ? <p>{EMAIL_OFF}</p> : emailChannel.ready ? <p>Email: sending from {emailChannel.from}{!emailChannel.admin && ". ADMIN_NOTIFICATION_EMAIL is empty, so the studio gets none"}</p>
          : <p role="alert" className="font-medium text-madder">Email is switched on, but cannot send: {emailChannel.problems.join(", ")}. See RESEND_SETUP.md.</p>}
        <p>{!pushChannel.enabled ? PUSH_OFF : pushChannel.ready ? "Push: keys are in place" : "Push: not set up, see PWA_SETUP.md"}</p><TestEmail to={user.email} disabled={!emailChannel.ready} />
      </div></Panel>
      {!emails.ok ? <AdminError detail={emails.detail} /> : (
        <><TableWrap label="Emails"><table className="adm-table adm-stack md:min-w-[48rem]"><thead><tr><th>Email</th><th>To</th><th>Result</th><th>When</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{emails.rows.map((e) => <tr key={e.id}><td data-main>{e.subject}</td><td data-label="To" className="break-all">{e.recipient}</td><td data-label="Result"><span className={e.status === "failed" ? "font-medium text-madder" : ""}>{words[e.status]}</span>{e.error && <span className="block max-w-80 text-sm text-umber">{e.error}</span>}</td><td data-label="When" className="whitespace-nowrap text-sm text-umber">{formatDateTime(e.created_at)}</td><td className="text-right">{emailChannel.enabled && (e.status === "failed" || e.status === "skipped" || (e.status === "queued" && new Date(e.updated_at).getTime() < stuckBefore)) && <RetryEmail id={e.id} />}</td></tr>)}</tbody></table>{!emails.rows.length && <AdminEmpty>No emails yet.</AdminEmpty>}</TableWrap>
          <Pagination page={page} pages={emails.pages} href={(n) => pageHref("/admin/logs", raw, n)} /></>
      )}
      <Panel title="Latest alerts to devices" className="mt-5"><ul className="divide-y divide-line">{pushes.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 px-5 py-3 text-[0.9375rem]"><span>{p.notification?.title ?? "Test"}<span className="block text-sm text-umber">{p.device || "Unknown device"}{p.error && `. ${p.error}`}</span></span><span className="text-sm text-umber">{{ sent: "Accepted by the push service", expired: "Device no longer registered", failed: "Failed" }[p.status]}, {formatDateTime(p.created_at)}</span></li>)}</ul>{!pushes.length && <AdminEmpty>No alerts sent yet.</AdminEmpty>}</Panel>
    </>
  );
}
