import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, ChevronLeft, Phone, UserRound } from "lucide-react";
import { CheckoutForm } from "@/components/forms/checkout-form";
import { customHref } from "@/components/site/custom-cta";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { ButtonLink } from "@/components/ui/button";
import { showMockProducts } from "@/config/data-source";
import { getUser } from "@/lib/auth";
import { formatMedium, formatSize } from "@/lib/format";
import { getAddresses } from "@/services/account";
import { emailChannel } from "@/services/email";
import { getArtwork } from "@/services/catalogue";
import { getQuote } from "@/services/orders";
import { getDeliveryRules } from "@/services/promotions";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const { artwork: slug } = await searchParams;
  const frame = (children: React.ReactNode) => <div className="shell pb-16 pt-8 sm:pt-12 lg:pb-20">{children}</div>;
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(slug)) return frame(<EmptyState title="Nothing to check out yet" text="Choose a piece and press Buy now. It takes about a minute."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>);
  const user = await getUser();
  const result = await load(async () => {
    const artwork = await getArtwork(slug);
    if (!artwork?.canBuy) return { artwork, quote: null, cities: [] };
    const [quote, rules] = await Promise.all([getQuote({ artwork_id: artwork.id, quantity: 1, city: user?.city ?? "", self_pickup: false, coupon: "", phone: null }), getDeliveryRules()]);
    return { artwork, quote, cities: rules.cities.map((c) => c.city) };
  });
  if (!result.ok) return frame(<CatalogueNotice failure={result} />);
  const { artwork, quote, cities } = result.data;
  if (!artwork || !quote) {
    return frame(
      <EmptyState title={artwork ? `${artwork.title} is not for sale right now` : "That piece is no longer listed"} text={artwork ? "It is reserved or already sold. The artist can paint something in the same spirit for you." : "It may have been taken down. Everything else is still in the shop."}>
        {artwork && <ButtonLink href={customHref(artwork.slug)}>Request something similar</ButtonLink>}<ButtonLink href="/shop" variant="outline">Shop all artwork</ButtonLink>
      </EmptyState>,
    );
  }
  const [{ delivery }, addresses] = await Promise.all([getSiteSettings(), user ? getAddresses(user.id) : []]);
  return frame(
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div><Link href={`/artwork/${artwork.slug}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-umber transition-colors hover:text-brass"><ChevronLeft className="size-4" aria-hidden />Back to {artwork.title}</Link><h1 className="title-lg">Checkout</h1></div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-umber">{[[Banknote, "Pay in cash when it arrives"], [Phone, "Confirmed by phone first"], [UserRound, "No account needed"]].map(([Icon, text]) => { const I = Icon as typeof Phone; return <li key={text as string} className="flex items-center gap-2"><I className="size-4.5 text-brass" strokeWidth={1.6} aria-hidden />{text as string}</li>; })}</ul>
      </div>
      {showMockProducts && artwork.isDemo && <p role="note" className="mb-6 rounded-xl border border-gold/60 bg-glow/20 px-5 py-3.5 text-[0.9375rem]"><strong className="font-semibold">Sample artwork.</strong> You can try the form, but the order will not be placed and nothing is saved.</p>}
      <CheckoutForm
        artwork={{ id: artwork.id, title: artwork.title, details: `${formatMedium(artwork.medium, artwork.surface)}, ${formatSize(artwork.widthCm, artwork.heightCm)}`, imageUrl: artwork.images[0]?.url ?? null, maxQuantity: artwork.maxQuantity }}
        initial={quote} cities={cities} pickup={{ enabled: delivery.pickup_enabled, address: delivery.pickup_address }}
        defaults={{ name: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "", city: user?.city ?? "" }} addresses={addresses} emailUpdates={emailChannel.enabled}
      />
    </>,
  );
}
