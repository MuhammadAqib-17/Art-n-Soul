import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { DateRange, TableFilters, TableWrap } from "@/components/admin/controls";
import { AdminEmpty, AdminError, AdminHeader, StatusText } from "@/components/admin/ui";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { orderStatusLabels, paymentLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { formatDateTime, formatPrice } from "@/lib/format";
import { listOrders, listParams, pageHref } from "@/services/admin";

export const metadata: Metadata = { title: "Orders" };
const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireStaff();
  const raw = await searchParams;
  const params = listParams(raw);
  const list = await listOrders(params);
  const filtered = params.q || params.orderStatus || params.payment || params.from || params.to;
  return (
    <>
      <AdminHeader title="Orders" text="Every order is cash on delivery. Confirm it by phone or WhatsApp before you pack.">
        <a href={pageHref("/api/admin/orders/export", raw, 1)} download className={buttonClass("outline", "sm")}><Download className="size-4" aria-hidden />Download CSV</a><ButtonLink href="/admin/orders/new" size="sm"><Plus className="size-4" aria-hidden />New order</ButtonLink>
      </AdminHeader>
      <TableFilters placeholder="Number, name or phone" filters={[{ name: "status", label: "Status", options: options(orderStatusLabels) }, { name: "payment", label: "Payment", options: options(paymentLabels) }]}><DateRange /></TableFilters>
      {!list.ok ? <AdminError detail={list.detail} /> : (
        <>
          <p className="mb-2.5 text-sm font-medium text-umber">{list.total} {list.total === 1 ? "order" : "orders"}</p>
          <ul className="adm-list panel overflow-hidden md:hidden">
            {list.rows.map((o) => <li key={o.id} className="relative px-4 py-3.5"><div className="flex justify-between gap-4"><Link href={`/admin/orders/${o.id}`} className="font-semibold after:absolute after:inset-0">{o.full_name}</Link><span className="font-semibold tabular-nums">{formatPrice(o.total)}</span></div><p className="truncate text-sm text-umber">{o.items.map((i) => i.title).join(", ")}</p><p className="mt-1.5 flex items-center justify-between gap-4 text-[0.8125rem]"><StatusText status={o.status}>{orderStatusLabels[o.status]}</StatusText><span className="text-umber">{formatDateTime(o.created_at)}</span></p></li>)}
            {!list.rows.length && <li><AdminEmpty>{filtered ? "No orders match." : "No orders yet."}</AdminEmpty></li>}
          </ul>
          <div className="max-md:hidden"><TableWrap label="Orders">
            <table className="adm-table adm-stack min-w-[56rem]">
              <thead><tr><th>Order</th><th>Customer</th><th>Artwork</th><th className="!text-right">Total</th><th>Status</th><th>Payment</th><th>Placed</th></tr></thead>
              <tbody>
                {list.rows.map((o) => (
                  <tr key={o.id}>
                    <td className="whitespace-nowrap"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-wall underline decoration-gilt underline-offset-4 hover:text-brass">{o.order_number}</Link></td>
                    <td>{o.full_name}<span className="block text-sm text-umber">{o.phone}</span></td><td className="max-w-60 truncate">{o.items.map((i) => i.title).join(", ")}</td>
                    <td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatPrice(o.total)}</td><td><StatusText status={o.status}>{orderStatusLabels[o.status]}</StatusText></td><td>{paymentLabels[o.payment_status]}</td><td className="whitespace-nowrap text-sm text-umber">{formatDateTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.rows.length && <AdminEmpty>{filtered ? "No orders match. Try clearing a filter." : "No orders yet. They appear here the moment somebody buys."}</AdminEmpty>}
          </TableWrap></div>
          <Pagination page={params.page} pages={list.pages} href={(n) => pageHref("/admin/orders", raw, n)} />
        </>
      )}
    </>
  );
}
