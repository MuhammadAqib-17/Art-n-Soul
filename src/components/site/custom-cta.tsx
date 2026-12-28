import Image from "next/image";
import { Brush } from "lucide-react";
import type { ArtImage } from "@/services/catalogue";
import { ArtFrame } from "../shop/art-frame";
import { ButtonLink } from "../ui/button";
import { Cta } from "../ui/cta";
import { Drift, Rise, Stroke, Title } from "../ui/motion";

export const customHref = (slug?: string) => `/custom-art${slug ? `?artwork=${slug}` : ""}#request`;

type Props = {
  /**
   * line: a green strip across the page. note: a small card beside a page's own actions.
   * picture: a framed example beside the words. photo: words beside a studio photograph.
   */
  look: "line" | "note" | "picture" | "photo";
  heading: string; text: string; label?: string;
  /** The artwork that prompted the request; its name travels into the form. */
  slug?: string; image?: ArtImage; className?: string;
};

/** Invitations to commission something. Each page picks the treatment that suits it. */
export function CustomCta({ look, heading, text, label = "Request custom artwork", slug, image, className = "" }: Props) {
  const href = customHref(slug);
  if (look === "note") {
    return (
      <aside className={`flex gap-4 rounded-2xl border border-gilt/70 bg-linen/60 p-4 sm:p-5 ${className}`}>
        <span className="hm-coin max-sm:!hidden"><Brush className="size-5.5" strokeWidth={1.5} aria-hidden /></span>
        <div><h2 className="text-lg leading-snug">{heading}</h2><p className="mt-1 text-[0.9375rem] text-umber">{text}</p><ButtonLink href={href} variant="outline" size="sm" className="mt-3">{label}</ButtonLink></div>
      </aside>
    );
  }
  if (look === "line") {
    return (
      <Rise className={className}>
        <div className="on-wall relative flex flex-wrap items-center justify-between gap-x-12 gap-y-5 overflow-hidden rounded-2xl bg-linear-120 from-[#144a36] to-wall-deep px-6 py-7 text-white shadow-lift sm:px-10 sm:py-9">
          <Stroke rotate={-16} className="-right-10 -top-6 w-80 opacity-[0.16]" />
          <div className="relative max-w-[54ch]"><h2 className="title-md">{heading}</h2><p className="mt-1.5 text-white/85">{text}</p></div>
          <Cta href={href} tone="cream">{label}</Cta>
        </div>
      </Rise>
    );
  }
  const photo = look === "photo";
  return (
    <section className={`hm-sec hm-panel overflow-hidden ${className}`}>
      <Stroke rotate={-20} className="-left-24 bottom-0 w-96 opacity-35" />
      <div className={`hm-shell relative grid items-center gap-x-[5vw] gap-y-7 ${image ? "md:grid-cols-[1.1fr_1fr]" : ""}`}>
        {image && (photo ? <Drift by={18} className="h-56 rounded-2xl shadow-lift sm:h-72 lg:h-80"><Image src={image.url} alt="" fill sizes="(min-width: 768px) 48vw, 92vw" className="object-cover" /></Drift>
          : <Rise className="h-60 sm:h-72 lg:h-84"><ArtFrame image={image} sizes="(min-width: 768px) 46vw, 92vw" /></Rise>)}
        <div><Title text={heading} className="max-w-[16em]" /><Rise delay={0.1}><p className="lede mt-3 max-w-[46ch] text-umber">{text}</p><Cta href={href} className="mt-5">{label}</Cta></Rise></div>
      </div>
    </section>
  );
}
