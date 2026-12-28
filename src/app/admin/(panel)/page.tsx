import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Banknote, Brush, HandCoins, Inbox, ShoppingBag, Truck } from "lucide-react";
import { BarsOverTime } from "@/components/admin/charts";
import { AdminEmpty, AdminError, AdminHeader, Note, Panel, Stat, StatusText } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { orderStatusLabels, requestStatusLabels } from "@/config/statuses";
import { requireStaff } from "@/lib/auth";
import { formatDateTime, formatPrice } from "@/lib/format";
import { chartPoints, getRecent, getStats, getStockAlerts, listActivity } from "@/services/admin";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }: PageProps<"/admin">) {
  const user = await requireStaff();
  const [result, recent, alerts, activity, { denied }] = await Promise.all([getStats(30), getRecent(), getStockAlerts(), user.isAdmin ? listActivity(1) : null, searchParams]);
  const header = <AdminHeader title={user.name ? `Hello, ${user.name.split(" ")[0]}` : "Overview"} text="What needs you now, and how the store is doing."><ButtonLink href="/admin/orders/new" variant="outline" size="sm">New order</ButtonLink><ButtonLink href="/admin/artworks/new" size="sm">Add artwork</ButtonLink></AdminHeader>;
  if (!result.ok) return <>{header}<AdminError detail={result.detail} /></>;
  const { orders, artworks, requests, popular, by_day, new_customers, enquiries_new } = result.stats;
  const waiting = [
    { label: "Orders to confirm", value: orders.pending, Icon: ShoppingBag, todo: "Call or message to confirm", href: "/admin/orders?status=pending_confirmation" },
    { label: "New requests", value: requests.new, Icon: Brush, todo: "Reply and agree a price", href: "/admin/requests?status=new" },
    { label: "New enquiries", value: enquiries_new, Icon: Inbox, todo: "Somebody is waiting for a reply", href: "/admin/enquiries?status=new" },
  ];
  const money = [["Delivered revenue", orders.delivered_revenue, "Orders that reached the customer", Banknote], ["Still open", orders.open_value, "Placed but not delivered yet, so not revenue", Truck], ["Cash to collect", orders.cod_due, "Sent or delivered, money not marked as collected", HandCoins]] as const;
  const counts: [string, number, string][] = [
    ["All orders", orders.total, "/admin/orders"], ["Confirmed and moving", orders.confirmed, "/admin/orders"], ["Delivered", orders.delivered, "/admin/orders?status=delivered"], ["Custom requests", requests.total, "/admin/requests"],
    ["All artworks", artworks.total, "/admin/artworks"], ["Available", artworks.available, "/admin/artworks?availability=available"], ["Sold out", artworks.sold_out, "/admin/artworks?availability=sold"], ["New customers, 30 days", new_customers, "/admin/customers"],
  ];
  return (
    <>
      {header}
      {denied && <p role="alert" className="mb-5 rounded-xl border border-madder/35 bg-madder/6 px-5 py-3.5">That page is for administrators only.</p>}
      <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">{waiting.map((w) => <li key={w.label}><Stat {...w} urgent={w.value > 0} note={w.value ? w.todo : "Nothing waiting"} /></li>)}</ul>
      <ul className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 md:grid-cols-3">{money.map(([label, value, note, Icon]) => <li key={label}><Stat label={label} value={formatPrice(value)} note={note} Icon={Icon} /></li>)}</ul>
      {artworks.demo > 0 && user.isAdmin && <Note className="mt-4">{artworks.demo} demonstration {artworks.demo === 1 ? "listing is" : "listings are"} live. <Link href="/admin/artworks?show=demo" className="font-semibold underline underline-offset-4">Replace them with real artwork</Link> before you open the store.</Note>}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2"><BarsOverTime title="Delivered revenue, last 30 days" money points={chartPoints(by_day, "delivered")} /></Panel>
        <Panel><BarsOverTime title="Orders placed, last 30 days" color="#1f7a4d" points={chartPoints(by_day, "orders")} /></Panel>
        <Panel title="Recent orders" more={{ href: "/admin/orders", label: "All orders" }} className="xl:col-span-2">
          <ul className="adm-list">{recent.orders.map((o) => <li key={o.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_auto_7.5rem]"><span className="min-w-0"><Link href={`/admin/orders/${o.id}`} className="block truncate font-semibold after:absolute after:inset-0">{o.full_name}</Link><span className="block text-[0.8125rem] text-umber">{o.order_number}, {formatDateTime(o.created_at)}</span></span><StatusText status={o.status}>{orderStatusLabels[o.status]}</StatusText><span className="font-semibold tabular-nums sm:text-right">{formatPrice(o.total)}</span></li>)}</ul>
          {!recent.orders.length && <AdminEmpty>No orders yet.</AdminEmpty>}
        </Panel>
        <Panel title="Stock to look at" more={{ href: "/admin/inventory", label: "Inventory" }}>
          <ul className="adm-list">{alerts.map((a) => <li key={a.id} className="relative flex items-center gap-3.5 px-5 py-2.5"><span className="adm-thumb size-11">{a.imageUrl && <Image src={a.imageUrl} alt="" fill sizes="44px" className="object-cover" />}</span><span className="min-w-0 flex-1"><Link href={`/admin/artworks/${a.id}`} className="block truncate font-semibold after:absolute after:inset-0">{a.title}</Link><span className={`text-[0.8125rem] font-medium ${a.availability === "sold" ? "text-madder" : "text-brass"}`}>{a.availability === "sold" ? "Sold out, still in the shop" : `${a.stock_quantity} left`}</span></span></li>)}</ul>
          {!alerts.length && <AdminEmpty>Nothing has sold out or is running low.</AdminEmpty>}
        </Panel>
        <Panel title="Recent custom requests" more={{ href: "/admin/requests", label: "All requests" }} className="xl:col-span-2">
          <ul className="adm-list">{recent.requests.map((r) => <li key={r.id} className="relative flex items-center justify-between gap-4 px-5 py-3"><span className="min-w-0"><Link href={`/admin/requests/${r.id}`} className="block truncate font-semibold after:absolute after:inset-0">{r.full_name}</Link><span className="block truncate text-[0.8125rem] text-umber">{r.artwork_type}, {formatDateTime(r.created_at)}</span></span><StatusText status={r.status}>{requestStatusLabels[r.status]}</StatusText></li>)}</ul>
          {!recent.requests.length && <AdminEmpty>No requests yet.</AdminEmpty>}
        </Panel>
        <Panel title="Most wanted artwork">
          <ol className="adm-list">{popular.map((p, i) => <li key={p.id} className="flex items-baseline gap-3 px-5 py-2.5"><span className="w-4 text-sm tabular-nums text-umber" aria-hidden>{i + 1}</span><span className="min-w-0 flex-1"><Link href={`/admin/artworks/${p.id}`} className="block truncate font-medium hover:text-brass">{p.title}</Link><span className="text-[0.8125rem] text-umber">{p.ordered} ordered, {p.saved} saved</span></span></li>)}</ol>
          {!popular.length && <AdminEmpty>Shows once people order or save pieces.</AdminEmpty>}
        </Panel>
        <Panel title="The store in numbers" className={activity?.ok && activity.rows.length > 0 ? "" : "xl:col-span-3"}><ul className="grid grid-cols-2 gap-px bg-line">{counts.map(([label, value, href]) => <li key={label} className="bg-card"><Link href={href} className="flex h-full flex-col px-5 py-3 transition-colors hover:bg-linen/60"><span className="font-display text-xl font-semibold tabular-nums">{value}</span><span className="text-[0.8125rem] leading-snug text-umber">{label}</span></Link></li>)}</ul></Panel>
        {activity?.ok && activity.rows.length > 0 && <Panel title="Recent activity" more={{ href: "/admin/activity", label: "All activity" }} className="xl:col-span-2"><ul className="adm-list">{activity.rows.slice(0, 7).map((a) => <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-6 px-5 py-2.5 text-[0.9375rem]"><span className="min-w-0 break-words">{a.summary}</span><span className="text-[0.8125rem] text-umber">{a.actor_email || "Automatic"}, {formatDateTime(a.created_at)}</span></li>)}</ul></Panel>}
      </div>
    </>
  );
}
