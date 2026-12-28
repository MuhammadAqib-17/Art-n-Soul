import type { Metadata } from "next";
import Link from "next/link";
import { BarsOverTime } from "@/components/admin/charts";
import { AdminEmpty, AdminError, AdminHeader, Panel } from "@/components/admin/ui";
import { orderStatusLabels } from "@/config/statuses";
import { requireAdmin } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { chartPoints, getStats } from "@/services/admin";
import type { OrderStatus } from "@/types/database";

export const metadata: Metadata = { title: "Reports" };
const periods = [7, 30, 90, 365];

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = periods.includes(asked) ? asked : 30;
  const result = await getStats(days);
  const header = <AdminHeader title="Reports" text="Revenue counts only orders that were delivered. Everything else is shown as open value." />;
  if (!result.ok) return <>{header}<AdminError detail={result.detail} /></>;
  const { by_day, by_status, popular, orders } = result.stats;
  const statuses = (Object.keys(orderStatusLabels) as OrderStatus[]).map((s) => ({ s, n: by_status[s] ?? 0 })).filter((x) => x.n);
  const most = Math.max(1, ...statuses.map((x) => x.n));
  const placed = by_day.reduce((sum, d) => sum + Number(d.value), 0), count = by_day.reduce((sum, d) => sum + d.orders, 0);
  return (
    <>
      {header}
      <nav aria-label="Period" className="mb-4 flex flex-wrap gap-2">{periods.map((p) => <Link key={p} href={`/admin/reports?days=${p}`} aria-current={p === days ? "page" : undefined} className="adm-tab">{p === 365 ? "12 months" : `${p} days`}</Link>)}</nav>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel><BarsOverTime title="Delivered revenue" money points={chartPoints(by_day, "delivered")} /></Panel>
        <Panel><BarsOverTime title="Value of orders placed" money color="#1f7a4d" points={chartPoints(by_day, "value")} /></Panel>
        <Panel><BarsOverTime title="Orders placed" color="#1f7a4d" points={chartPoints(by_day, "orders")} /></Panel>
        <Panel title="Where these orders are now">
          {statuses.length ? <dl className="grid gap-3 p-5">{statuses.map(({ s, n }) => <div key={s} className="grid grid-cols-[9.5rem_1fr_2rem] items-center gap-3 text-[0.9375rem]"><dt>{orderStatusLabels[s]}</dt><dd aria-hidden className="h-4"><span className="block h-full rounded-r-[4px] bg-[#1f7a4d]" style={{ width: `${(n / most) * 100}%` }} /></dd><dd className="text-right tabular-nums">{n}</dd></div>)}</dl> : <AdminEmpty>No orders in this period.</AdminEmpty>}
          <p className="border-t border-line px-5 py-3.5 text-sm text-umber">Average order: {count ? formatPrice(Math.round(placed / count)) : "none yet"}. Cash still to collect, all time: {formatPrice(orders.cod_due)}.</p>
        </Panel>
        <Panel title="Most wanted artwork, all time" className="xl:col-span-2">
          {popular.length ? <div className="overflow-x-auto"><table className="adm-table adm-stack "><thead><tr><th>Artwork</th><th className="!text-right">Ordered</th><th className="!text-right">Saved to wishlists</th></tr></thead><tbody>{popular.map((p) => <tr key={p.id}><td data-main><Link href={`/admin/artworks/${p.id}`} className="font-semibold hover:text-brass">{p.title}</Link></td><td data-label="Ordered" className="text-right tabular-nums">{p.ordered}</td><td data-label="Saved to wishlists" className="text-right tabular-nums">{p.saved}</td></tr>)}</tbody></table></div> : <AdminEmpty>Shows once people order or save pieces.</AdminEmpty>}
        </Panel>
      </div>
    </>
  );
}
