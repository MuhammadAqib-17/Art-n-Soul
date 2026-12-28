import type { Metadata } from "next";
import Link from "next/link";
import { TableFilters, TableWrap } from "@/components/admin/controls";
import { AdminEmpty, AdminError, AdminHeader } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { listCustomers, listParams, pageHref } from "@/services/admin";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireStaff();
  const raw = await searchParams;
  const params = listParams(raw);
  const list = await listCustomers(params);
  return (
    <>
      <AdminHeader title="Customers" text="Everyone who ordered or sent a request, with or without an account. One phone number is one customer." />
      <TableFilters placeholder="Name, phone, email or city" />
      {!list.ok ? <AdminError detail={list.detail} /> : (
        <>
          <TableWrap label="Customers">
            <table className="adm-table adm-stack md:min-w-[46rem]">
              <thead><tr><th>Name</th><th>Phone</th><th>City</th><th className="!text-right">Orders</th><th className="!text-right">Requests</th><th className="!text-right">Delivered value</th><th>Since</th></tr></thead>
              <tbody>{list.rows.map((c) => <tr key={c.id}><td data-main><Link href={`/admin/customers/${c.id}`} className="flex items-center gap-3 font-semibold hover:text-brass"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-sage font-display text-wall">{c.full_name.charAt(0).toUpperCase()}</span>{c.full_name}</Link><span className="block pl-12 text-[0.8125rem] text-umber">{c.user_id ? "Has an account" : "Guest"}</span></td><td data-label="Phone" className="whitespace-nowrap">{c.phone}</td><td data-label="City">{c.city || "—"}</td><td data-label="Orders" className="text-right tabular-nums">{c.orders}</td><td data-label="Requests" className="text-right tabular-nums">{c.requests}</td><td data-label="Delivered value" className="whitespace-nowrap text-right tabular-nums">{formatPrice(c.spent)}</td><td data-label="Since" className="whitespace-nowrap text-sm text-umber">{formatDate(c.created_at)}</td></tr>)}</tbody>
            </table>
            {!list.rows.length && <AdminEmpty>{params.q ? "Nobody matches that search." : "No customers yet."}</AdminEmpty>}
          </TableWrap>
          <Pagination page={params.page} pages={list.pages} href={(n) => pageHref("/admin/customers", raw, n)} />
        </>
      )}
    </>
  );
}
