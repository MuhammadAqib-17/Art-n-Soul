import { brand } from "@/config/brand";
import { getFeaturedArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { ArtFrame } from "../shop/art-frame";
import { Stroke } from "../ui/motion";
import { LogoPicture } from "./logo";

/** Two halves: the form, and one painting under a picture light. */
export async function AuthShell({ title, intro, art = 0, children }: { title: string; intro: React.ReactNode; art?: number; children: React.ReactNode }) {
  const result = await load(() => getFeaturedArtworks(8));
  const artwork = result.ok ? result.data.filter((a) => a.images[0])[art] : undefined;
  return (
    <div className="shell py-8 sm:py-12 lg:py-16">
      <div className="panel mx-auto grid max-w-[68rem] overflow-hidden lg:min-h-[38rem] lg:grid-cols-[1.05fr_1fr]">
        <div className="flex items-center justify-center px-5 py-9 sm:px-10 sm:py-12">
          <div className="w-full max-w-md"><h1 className="title-lg hm-in">{title}</h1><div className="mb-6 mt-2 text-umber">{intro}</div>{children}</div>
        </div>
        <div className="on-wall relative hidden flex-col items-center justify-center gap-8 overflow-hidden bg-linear-150 from-[#17553d] to-wall-deep p-[9%] text-white lg:flex">
          <Stroke rotate={-22} className="-bottom-4 -right-24 w-96 opacity-20" />
          <span aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgb(226_183_101/0.3),transparent_60%)]" />
          {artwork?.images[0] ? (
            <><div className="relative h-[21rem] w-full animate-[picture-lit_1.6s_var(--ease-soft)_both]"><ArtFrame image={artwork.images[0]} sizes="34vw" priority /></div><p className="relative font-display text-lg font-semibold">{artwork.title}</p></>
          ) : <><LogoPicture kind="main" on="dark" className="relative h-44" />{brand.tagline && <p className="hm-script relative text-[3rem] !leading-none !text-[#ecc987]">{brand.tagline}</p>}</>}
        </div>
      </div>
    </div>
  );
}
