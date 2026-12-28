import type { Metadata } from "next";
import { AdminEmpty, AdminError, AdminHeader } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listActivity, listParams, pageHref } from "@/services/admin";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  await requireAdmin();
  const raw = await searchParams;
  const { page } = listParams(raw);
  const list = await listActivity(page);
  return (
    <>
      <AdminHeader title="Activity" text="Who changed what. The database writes this itself, so it cannot be edited or skipped." />
      {!list.ok ? <AdminError detail={list.detail} /> : <><ul className="adm-list panel overflow-hidden">{list.rows.map((a) => <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-6 px-5 py-3 text-[0.9375rem]"><span className="min-w-0 break-words">{a.summary}</span><span className="text-[0.8125rem] text-umber">{a.actor_email || "Automatic"}, {formatDateTime(a.created_at)}</span></li>)}{!list.rows.length && <li><AdminEmpty>Nothing yet.</AdminEmpty></li>}</ul><Pagination page={page} pages={list.pages} href={(n) => pageHref("/admin/activity", raw, n)} /></>}
    </>
  );
}
