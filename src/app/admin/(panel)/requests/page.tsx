import type { Metadata } from "next";
import Link from "next/link";
import { TableFilters } from "@/components/admin/controls";
import { AdminEmpty, AdminError, AdminHeader, StatusText } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { requestStatusLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { listParams, listRequests, pageHref } from "@/services/admin";

export const metadata: Metadata = { title: "Custom requests" };

export default async function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  await requireStaff();
  const raw = await searchParams;
  const params = listParams(raw);
  const list = await listRequests(params);
  return (
    <>
      <AdminHeader title="Custom requests" text="Talk on WhatsApp, agree a price, then turn the request into a cash on delivery order." />
      <TableFilters placeholder="Number, name, phone or words" filters={[{ name: "status", label: "Status", options: Object.entries(requestStatusLabels).map(([value, label]) => ({ value, label })) }]} />
      {!list.ok ? <AdminError detail={list.detail} /> : (
        <>
          <ul className="adm-list panel overflow-hidden">
            {list.rows.map((r) => (
              <li key={r.id} className="relative grid gap-x-6 gap-y-1 px-5 py-3.5 sm:grid-cols-[13rem_1fr_auto] sm:items-center">
                <div><Link href={`/admin/requests/${r.id}`} className="font-semibold after:absolute after:inset-0">{r.full_name}</Link><p className="text-sm text-umber">{r.reference}</p></div>
                <div className="min-w-0"><p className="truncate">{r.artwork_type}{r.artwork_title && <span className="text-umber">, inspired by {r.artwork_title}</span>}</p><p className="text-sm text-umber">{r.agreed_price !== null ? `Agreed ${formatPrice(r.agreed_price)}` : r.budget || "No budget given"}</p></div>
                <p className="mt-1 flex items-center gap-3 text-[0.8125rem] sm:mt-0 sm:flex-col sm:items-end sm:gap-1"><StatusText status={r.status}>{requestStatusLabels[r.status]}</StatusText><span className="block text-umber">{formatDate(r.created_at)}</span></p>
              </li>
            ))}
            {!list.rows.length && <li><AdminEmpty>{params.q || params.requestStatus ? "No requests match." : "No requests yet. They arrive here from the custom art page."}</AdminEmpty></li>}
          </ul>
          <Pagination page={params.page} pages={list.pages} href={(n) => pageHref("/admin/requests", raw, n)} />
        </>
      )}
    </>
  );
}
