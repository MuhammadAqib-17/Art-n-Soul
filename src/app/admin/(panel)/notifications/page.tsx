import type { Metadata } from "next";
import Link from "next/link";
import { MarkAll, NotificationList } from "@/components/admin/notifications";
import { AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";
import { listNotifications } from "@/services/admin";
import type { NotificationKind } from "@/types/database";

export const metadata: Metadata = { title: "Notifications" };
const kinds: Record<NotificationKind, string> = { order: "Orders", request: "Requests", enquiry: "Enquiries", cancellation: "Cancellations", attention: "Waiting too long", stock: "Stock", customer: "Accounts", promotion: "Offers", email: "Emails", system: "Dashboard" };

export default async function NotificationsPage({ searchParams }: PageProps<"/admin/notifications">) {
  const user = await requireStaff();
  const { kind: k, show } = await searchParams;
  const kind = typeof k === "string" && k in kinds ? (k as NotificationKind) : undefined;
  const unread = show === "unread";
  const items = await listNotifications(user.id, 100, kind, unread);
  const tab = "adm-tab";
  return (
    <>
      <AdminHeader title="Notifications" text="The latest hundred. Read marks are yours alone; the rest of the team keeps their own."><ButtonLink href="/admin/app" variant="outline" size="sm">Alerts and sound</ButtonLink><MarkAll disabled={!items.some((n) => !n.read)} /></AdminHeader>
      <nav aria-label="Kind" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1">
        <Link href="/admin/notifications" aria-current={!kind && !unread ? "page" : undefined} className={tab}>All</Link><Link href="/admin/notifications?show=unread" aria-current={unread ? "page" : undefined} className={tab}>Unread</Link>
        {Object.entries(kinds).map(([value, label]) => <Link key={value} href={`/admin/notifications?kind=${value}`} aria-current={kind === value ? "page" : undefined} className={tab}>{label}</Link>)}
      </nav>
      <div className="panel overflow-hidden"><NotificationList items={items} /></div>
    </>
  );
}
