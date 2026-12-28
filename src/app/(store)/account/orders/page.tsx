import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { FormMessage } from "@/components/forms/feedback";
import { EmptyState } from "@/components/site/notice";
import { ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { orderStatusLabels } from "@/config/statuses";
import { requireUser } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getOrders } from "@/services/account";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default async function OrdersPage() {
  const { orders, failed } = await getOrders((await requireUser("/account/orders")).id);
  return (
    <>
      <h1 className="title-md mb-4">Orders</h1>
      {failed ? <FormMessage>Your orders could not be loaded. Please refresh the page.</FormMessage> : !orders.length ? (
        <EmptyState icon={Package} title="No orders yet" text="Ordered without signing in? Use your order number and phone on the tracking page."><ButtonLink href="/shop">Shop all artwork</ButtonLink><ButtonLink href="/track" variant="outline">Track an order</ButtonLink></EmptyState>
      ) : (
        <ul className="grid gap-3">
          {orders.map((o) => (
            <li key={o.id} className="panel group relative flex items-center gap-4 p-3.5 transition-[translate,border-color] duration-500 ease-soft hover:-translate-y-0.5 hover:border-gold sm:gap-5 sm:p-4">
              <span className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-linen sm:size-24">{o.items[0]?.imageUrl && <Image src={o.items[0].imageUrl} alt="" fill sizes="96px" className="object-cover" />}</span>
              <span className="min-w-0 flex-1"><Link href={`/order/${o.tracking_token}`} className="font-semibold leading-snug after:absolute after:inset-0 group-hover:text-brass">{o.items.map((i) => i.title).join(", ")}</Link><span className="mb-2 block text-sm text-umber">{o.order_number}, {formatDate(o.created_at)}</span><StatusBadge status={o.status}>{orderStatusLabels[o.status]}</StatusBadge><span className="ml-2.5 text-sm font-semibold tabular-nums sm:hidden">{formatPrice(o.total)}</span></span>
              <span className="font-semibold tabular-nums max-sm:hidden">{formatPrice(o.total)}</span><ChevronRight className="size-5 shrink-0 text-brass transition-transform duration-500 group-hover:translate-x-1" aria-hidden />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
