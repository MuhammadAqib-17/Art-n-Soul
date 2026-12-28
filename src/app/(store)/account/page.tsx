import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Brush, Heart, Package } from "lucide-react";
import { ProfileForm } from "@/components/forms/auth-forms";
import { FormMessage } from "@/components/forms/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { orderStatusLabels } from "@/config/statuses";
import { requireUser } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getOrders, getRequests, getSavedIds } from "@/services/account";
import { getArtworksBy } from "@/services/catalogue";
import { load } from "@/services/public-client";

export const metadata: Metadata = { title: "My account", robots: { index: false } };
const head = "mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1";

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const user = await requireUser();
  const [{ orders, failed }, { requests }, savedIds, params] = await Promise.all([getOrders(user.id), getRequests(user.id), getSavedIds(user.id), searchParams]);
  const saved = await load(() => getArtworksBy("id", savedIds.slice(0, 4)));
  const latest = orders[0];
  return (
    <>
      <h1 className="sr-only">My account</h1>
      {params.password === "updated" && <div className="mb-6"><FormMessage tone="success">Your password has been changed. Other devices have been signed out.</FormMessage></div>}
      {failed && <div className="mb-6"><FormMessage>Some of your details could not be loaded. Please refresh the page.</FormMessage></div>}
      <ul className="grid grid-cols-3 gap-3 sm:gap-4">
        {([["Orders", orders.length, "/account/orders", Package], ["Requests", requests.length, "/account/requests", Brush], ["Saved", savedIds.length, "/wishlist", Heart]] as const).map(([label, value, href, Icon]) => (
          <li key={label}><Link href={href} className="panel flex h-full flex-col gap-1 p-4 transition-[translate,border-color] duration-500 ease-soft hover:-translate-y-1 hover:border-gold sm:flex-row sm:items-center sm:gap-4 sm:p-5"><span className="hm-coin !size-10 sm:!size-12"><Icon className="size-5" strokeWidth={1.6} aria-hidden /></span><span><span className="block font-display text-2xl font-semibold leading-tight tabular-nums">{value}</span><span className="text-sm text-umber">{label}</span></span></Link></li>
        ))}
      </ul>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="panel p-5 sm:p-6">
          <div className={head}><h2 className="text-xl">Latest order</h2>{orders.length > 1 && <Link href="/account/orders" className="hm-link text-sm">All {orders.length} orders</Link>}</div>
          {latest ? (
            <div className="group relative flex items-center gap-4">
              <span className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-linen">{latest.items[0]?.imageUrl && <Image src={latest.items[0].imageUrl} alt="" fill sizes="80px" className="object-cover" />}</span>
              <span className="min-w-0"><Link href={`/order/${latest.tracking_token}`} className="font-semibold leading-snug after:absolute after:inset-0 group-hover:text-brass">{latest.items.map((i) => i.title).join(", ")}</Link><span className="mb-2 block text-sm text-umber">{formatPrice(latest.total)}, ordered {formatDate(latest.created_at)}</span><StatusBadge status={latest.status}>{orderStatusLabels[latest.status]}</StatusBadge></span>
            </div>
          ) : <p className="text-umber">No orders yet. Orders you place while signed in appear here.</p>}
        </section>
        <section className="panel p-5 sm:p-6">
          <div className={head}><h2 className="text-xl">Saved artwork</h2><Link href="/wishlist" className="hm-link text-sm">Open wishlist</Link></div>
          {saved.ok && saved.data.length > 0 ? (
            <ul className="grid grid-cols-4 gap-2.5">{saved.data.map((a) => <li key={a.id}><Link href={`/artwork/${a.slug}`} aria-label={a.title} className="relative block aspect-square overflow-hidden rounded-xl bg-linen">{a.images[0] && <Image src={a.images[0].url} alt={a.images[0].alt} fill sizes="128px" className="object-cover transition-transform duration-700 hover:scale-105" />}</Link></li>)}</ul>
          ) : <p className="text-umber">Nothing saved yet. Tap the heart on any artwork to keep it here.</p>}
        </section>
      </div>
      <section id="details" className="panel mt-4 scroll-mt-28 p-5 sm:p-7">
        <div className={head}><h2 className="text-xl">Your details</h2><Link href="/forgot-password" className="hm-link text-sm">Change password</Link></div>
        <ProfileForm profile={{ full_name: user.name, phone: user.phone, city: user.city, email: user.email }} />
      </section>
    </>
  );
}
