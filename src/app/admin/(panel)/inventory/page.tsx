import type { Metadata } from "next";
import Link from "next/link";
import { HoldCell, StockCell } from "@/components/admin/artwork-row";
import { TableFilters, TableWrap } from "@/components/admin/controls";
import { AdminEmpty, AdminError, AdminHeader, Panel } from "@/components/admin/ui";
import { AvailabilityBadge } from "@/components/shop/availability";
import { Pagination } from "@/components/ui/pagination";
import { requireStaff } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listAdminArtworks, listMovements, listParams, pageHref } from "@/services/admin";

export const metadata: Metadata = { title: "Inventory" };
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireStaff();
  const raw = await searchParams;
  const params = listParams(raw);
  const [list, movements] = await Promise.all([listAdminArtworks(params), listMovements(1)]);
  return (
    <>
      <AdminHeader title="Inventory" text="Orders hold pieces automatically, and a cancelled order lets them go. Change the stock number when you make or lose a piece." />
      <TableFilters placeholder="Title or stock code" filters={[{ name: "availability", label: "Availability", options: [{ value: "available", label: "Available" }, { value: "reserved", label: "Reserved" }, { value: "sold", label: "Sold out" }] }]} />
      {!list.ok ? <AdminError detail={list.detail} /> : (
        <>
          <TableWrap label="Stock">
            <table className="adm-table adm-stack md:min-w-[46rem]">
              <thead><tr><th>Artwork</th><th className="!text-right">In stock</th><th className="!text-right">Held by orders</th><th className="!text-right">Free to sell</th><th>Shown as</th><th>Hold</th></tr></thead>
              <tbody>{list.rows.map((a) => <tr key={a.id}><td data-main><Link href={`/admin/artworks/${a.id}`} className="font-semibold leading-snug hover:text-brass">{a.title}</Link>{a.sku && <span className="block text-[0.8125rem] text-umber">{a.sku}</span>}</td><td data-label="In stock" className="text-right"><StockCell key={a.stock_quantity} row={a} /></td><td data-label="Held by orders" className="text-right tabular-nums">{a.reserved_quantity}</td><td data-label="Free to sell" className="text-right tabular-nums">{a.on_hold ? 0 : a.stock_quantity - a.reserved_quantity}</td><td data-label="Shown as"><AvailabilityBadge value={a.availability} /></td><td data-label="Hold"><HoldCell row={a} /></td></tr>)}</tbody>
            </table>
            {!list.rows.length && <AdminEmpty>No artworks match.</AdminEmpty>}
          </TableWrap>
          <Pagination page={params.page} pages={list.pages} href={(n) => pageHref("/admin/inventory", raw, n)} />
        </>
      )}
      <Panel title="Latest stock changes" className="mt-5">
        {!movements.ok ? <div className="p-5"><AdminError detail={movements.detail} /></div> : !movements.rows.length ? <AdminEmpty>No changes yet.</AdminEmpty> : (
          <ul className="divide-y divide-line">{movements.rows.map((m) => <li key={m.id} className="grid gap-x-6 px-5 py-3 text-[0.9375rem] sm:grid-cols-[1fr_auto_11rem]"><span>{m.artwork?.title ?? "Deleted artwork"}<span className="block text-sm text-umber">{m.reason}{m.order_id && <>, <Link href={`/admin/orders/${m.order_id}`} className="underline underline-offset-4">see the order</Link></>}</span></span><span className="tabular-nums">{[m.stock_change && `stock ${signed(m.stock_change)}`, m.reserved_change && `held ${signed(m.reserved_change)}`].filter(Boolean).join(", ")}</span><span className="text-sm text-umber sm:text-right">{formatDateTime(m.created_at)}</span></li>)}</ul>
        )}
      </Panel>
    </>
  );
}
