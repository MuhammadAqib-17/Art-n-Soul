import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, ImageOff } from "lucide-react";
import { formatMedium, formatSize } from "@/lib/format";
import type { ArtworkCard as Artwork } from "@/services/catalogue";
import { Stagger, StaggerItem } from "../ui/reveal";
import { AvailabilityBadge } from "./availability";
import { Price } from "./price";
import { WishlistButton } from "./wishlist";

type Shape = "tall" | "wide";
const SIZES = "(min-width: 1280px) 21vw, (min-width: 1024px) 28vw, (min-width: 640px) 44vw, 46vw";

/**
 * The one artwork card, used on every page: a framed picture on a soft mat, then the facts. The
 * whole card opens the piece. The button goes straight to checkout, or to the piece when it is not for sale.
 */
export function ArtworkCard({ artwork: a, shape = "tall", sizes = SIZES, priority }: { artwork: Artwork; shape?: Shape; sizes?: string; priority?: boolean }) {
  const [main, detail] = a.images;
  const badge = a.canBuy ? (a.offerLabel || (a.finalPrice < a.price ? "On offer" : a.isNew ? "New" : "")) : "";
  return (
    <article className="hm-card group">
      <div className="hm-mat">
        <div className={clsx("hm-frame", shape === "wide" ? "aspect-[5/4]" : "aspect-[4/5]")}>
          <div className="relative size-full overflow-hidden bg-linen">
            {main ? <Image src={main.url} alt={main.alt} fill sizes={sizes} preload={priority} className="object-cover object-[50%_35%] transition-transform duration-[1.1s] ease-soft group-hover:scale-[1.07]" />
              : <span className="grid size-full place-content-center justify-items-center gap-2 text-sm text-umber"><ImageOff className="size-6" strokeWidth={1.4} aria-hidden />No image yet</span>}
            {/* Hovering steps closer: a detail of the surface fills the frame. */}
            {detail && shape === "tall" && <Image src={detail.url} alt="" fill sizes={sizes} className="hidden object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100 [@media(hover:hover)]:block" />}
          </div>
        </div>
        {badge && <span className={clsx("hm-badge text-white", a.finalPrice < a.price ? "bg-madder" : "bg-wall")}>{badge}</span>}
        <WishlistButton id={a.id} title={a.title} className="!absolute right-2 top-2 z-10 bg-card/92 shadow-lift hover:!bg-white" />
      </div>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3">
        <p className="truncate text-xs font-medium text-brass">{a.category?.name ?? (a.kind === "original" ? "Original" : "Reproduction")}</p>
        <h3 className="hm-card-name mt-0.5"><Link href={`/artwork/${a.slug}`} className="after:absolute after:inset-0 after:rounded-[inherit]">{a.title}</Link></h3>
        <p className="mt-0.5 text-[0.8125rem] leading-snug text-umber max-sm:hidden">{formatMedium(a.medium, a.surface)}, {formatSize(a.widthCm, a.heightCm)}</p>
        <Price artwork={a} className="mt-1.5 text-[0.9375rem] !font-semibold sm:text-base" />
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <AvailabilityBadge value={a.availability} className="!text-xs text-umber" />
          {a.canBuy ? <Link href={`/checkout?artwork=${a.slug}`} prefetch={false} aria-label={`Buy now, ${a.title}`} className="hm-card-act">Buy now</Link>
            : <span aria-hidden className="hm-card-act hm-card-act-quiet">View<ArrowRight className="size-3.5" /></span>}
        </div>
      </div>
    </article>
  );
}

export const gridClass = "grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4";

export function ArtworkGrid({ artworks, className = gridClass, priorityCount = 0 }: { artworks: Artwork[]; className?: string; priorityCount?: number }) {
  return (
    <Stagger as="ul" className={className}>
      {artworks.map((artwork, index) => <StaggerItem as="li" key={artwork.id}><ArtworkCard artwork={artwork} priority={index < priorityCount} /></StaggerItem>)}
    </Stagger>
  );
}

export function ArtworkGridSkeleton({ count = 8, className = gridClass }: { count?: number; className?: string }) {
  return (
    <div className={className} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="hm-card pointer-events-none"><div className="hm-mat"><div className="skeleton aspect-[4/5] !rounded-none" /></div><div className="p-3 sm:p-4"><div className="skeleton h-3 w-1/3" /><div className="skeleton mt-2.5 h-4 w-3/4" /><div className="skeleton mt-3 h-4 w-2/5" /><div className="skeleton mt-4 h-9 w-full" /></div></div>
      ))}
    </div>
  );
}
