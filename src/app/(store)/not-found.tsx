import { ButtonLink } from "@/components/ui/button";
import { getFeaturedArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { ArtFrame } from "@/components/shop/art-frame";
import Link from "next/link";

export const metadata = { title: "Page not found" };

export default async function NotFound() {
  const result = await load(() => getFeaturedArtworks(3));
  const art = result.ok ? result.data.at(-1) : undefined;
  return (
    <section className="shell grid items-center gap-x-[6vw] gap-y-10 py-12 sm:py-16 lg:min-h-[36rem] lg:grid-cols-2">
      <div>
        <p className="hm-eyebrow">Page not found</p>
        <h1 className="title-xl mt-2 max-w-[14ch]">This space on the wall is empty</h1>
        <p className="lede mt-4 max-w-[44ch] text-umber">Error 404. The page you were looking for has moved, or the piece has been taken down.</p>
        <div className="mt-7 flex flex-wrap gap-3"><ButtonLink href="/shop">Shop all artwork</ButtonLink><ButtonLink href="/" variant="outline">Go to the homepage</ButtonLink></div>
        <ul className="mt-6 flex flex-wrap gap-2">{[["/collections", "Collections"], ["/offers", "Offers"], ["/custom-art", "Custom artwork"], ["/track", "Track an order"]].map(([href, label]) => <li key={href}><Link href={href!} className="hm-chip">{label}</Link></li>)}</ul>
      </div>
      {art?.images[0] && <Link href={`/artwork/${art.slug}`} className="panel group block p-[7%] transition-transform duration-500 ease-soft hover:-translate-y-1"><span className="block h-[clamp(15rem,38vw,24rem)]"><ArtFrame image={art.images[0]} sizes="(min-width: 1024px) 40vw, 84vw" /></span><span className="mt-6 block text-center text-sm text-umber">Here is one that is still hanging: <span className="font-semibold text-ink underline underline-offset-4">{art.title}</span></span></Link>}
    </section>
  );
}
