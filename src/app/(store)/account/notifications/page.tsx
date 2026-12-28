import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/site/notice";
import { Button } from "@/components/ui/button";
import { requireUser, safeNext } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getNotifications } from "@/services/account";
import { markMyNotificationsRead } from "@/services/actions/auth";

export const metadata: Metadata = { title: "Updates", robots: { index: false } };

export default async function NotificationsPage() {
  const items = await getNotifications((await requireUser("/account/notifications")).id);
  return (
    <>
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-4">
        <h1 className="title-md">Updates</h1>
        {items.some((n) => !n.read) && <form action={markMyNotificationsRead}><Button type="submit" variant="outline" size="sm">Mark all as read</Button></form>}
      </div>
      {!items.length ? <EmptyState icon={Bell} title="Nothing new" text="When an order or a custom request moves forward, you will see it here." /> : (
        <ul className="panel divide-y divide-line overflow-hidden">
          {items.map((n) => (
            <li key={n.id} className={`relative flex gap-4 px-4 py-4 transition-colors hover:bg-linen/60 sm:px-5 ${n.read ? "" : "bg-glow/12"}`}>
              <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full border ${n.read ? "border-line text-umber" : "border-gilt bg-paper text-brass"}`}><Bell className="size-4.5" strokeWidth={1.7} /></span>
              <span><Link href={safeNext(n.href, "/account/notifications")} className={`after:absolute after:inset-0 hover:text-brass ${n.read ? "" : "font-semibold"}`}>{n.title}</Link>{!n.read && <span className="sr-only"> (new)</span>}<span className="block text-[0.9375rem] text-umber">{n.body}</span><span className="block text-sm text-umber">{formatDateTime(n.created_at)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
