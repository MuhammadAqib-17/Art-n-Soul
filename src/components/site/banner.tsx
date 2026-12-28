import type { Banner } from "@/services/promotions";
import { Cta } from "../ui/cta";
import { Drift, Rise, Stroke, Title } from "../ui/motion";

/** Desktop and phone versions of a banner image; the browser downloads only one. */
export function BannerImage({ banner, priority, className }: { banner: Banner; priority?: boolean; className?: string }) {
  const src = banner.image ?? banner.mobileImage;
  if (!src) return null;
  const optimised = (url: string, width: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=85`;
  const set = (url: string) => [640, 828, 1200, 1920].map((w) => `${optimised(url, w)} ${w}w`).join(", ");
  return (
    <picture>
      {banner.mobileImage && <source media="(max-width: 639px)" srcSet={set(banner.mobileImage)} sizes="100vw" />}
      { }
      <img src={optimised(src, 1920)} srcSet={set(src)} sizes="100vw" alt={banner.alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} className={className} />
    </picture>
  );
}

/** A banner from the dashboard, as a card within the page. */
export function PromoBanner({ banner, flip = false }: { banner: Banner; flip?: boolean }) {
  const picture = Boolean(banner.image ?? banner.mobileImage);
  return (
    <section className="hm-shell py-5 lg:py-7">
      <div className="on-wall relative overflow-hidden rounded-2xl bg-wall-deep text-white shadow-lift">
        <div className={`grid ${picture ? "lg:grid-cols-2" : ""}`}>
          {picture && <Drift by={22} className={`min-h-[15rem] sm:min-h-[20rem] lg:min-h-[23rem] ${flip ? "lg:order-2" : ""}`}><BannerImage banner={banner} className="size-full object-cover" /></Drift>}
          <div className="relative flex flex-col items-start justify-center p-6 sm:p-10 lg:p-14">
            <Stroke rotate={-16} className="-right-16 bottom-4 w-80 opacity-15" />
            <Title text={banner.heading} auto={false} className="max-w-[15em] [&_.hm-script]:!text-[#ecc987]" />
            {banner.body && <Rise delay={0.15}><p className="mt-3.5 max-w-[46ch] text-white/85">{banner.body}</p></Rise>}
            {banner.ctaLabel && <Rise delay={0.25}><Cta href={banner.ctaHref} tone="cream" className="mt-6">{banner.ctaLabel}</Cta></Rise>}
          </div>
        </div>
      </div>
    </section>
  );
}
