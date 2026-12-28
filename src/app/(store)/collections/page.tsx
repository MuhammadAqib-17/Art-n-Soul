import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { PageHeader } from "@/components/site/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Rise } from "@/components/ui/motion";
import { getCollections, getCounts } from "@/services/catalogue";
import { load } from "@/services/public-client";

export const metadata: Metadata = { title: "Collections", description: "Original paintings and drawings grouped by mood, subject and season.", alternates: { canonical: "/collections" } };

export default async function CollectionsPage() {
  const result = await load(() => Promise.all([getCollections(), getCounts()]));
  return (
    <>
      <PageHeader title="The *collections*" current="Collections">Pieces that belong together, whether they share a season, a subject or simply a mood.</PageHeader>
      <div className="shell section">
        {!result.ok ? <CatalogueNotice failure={result} /> : !result.data[0].length ? (
          <EmptyState title="No collections yet" text="The artist has not grouped any work yet. Everything is in the shop."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2 lg:gap-7">
            {result.data[0].map((c, index) => {
              const count = result.data[1][c.id] ?? 0;
              return (
                <Rise key={c.id} delay={(index % 2) * 0.08} className={index === 0 ? "lg:col-span-2" : ""}>
                  <Link href={`/collections/${c.slug}`} className={`panel group grid h-full overflow-hidden transition-[translate,box-shadow,border-color] duration-500 ease-soft hover:-translate-y-1.5 hover:border-gold hover:shadow-panel ${index === 0 ? "lg:grid-cols-[1.5fr_1fr]" : ""}`}>
                    <span className={`relative block overflow-hidden bg-linen ${index === 0 ? "aspect-[16/10] lg:aspect-auto lg:min-h-[25rem]" : "aspect-[16/9]"}`}>
                      {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes={index === 0 ? "(min-width: 1024px) 54vw, 92vw" : "(min-width: 1024px) 44vw, 92vw"} preload={index === 0} className="object-cover object-[50%_35%] transition-transform duration-1000 ease-soft group-hover:scale-[1.05]" />}
                    </span>
                    <span className={`flex flex-col items-start p-5 sm:p-7 ${index === 0 ? "justify-center lg:p-10" : ""}`}>
                      <span className="hm-eyebrow">{count} {count === 1 ? "work" : "works"}</span>
                      <h2 className={index === 0 ? "title-lg mt-1.5" : "title-md mt-1"}>{c.name}</h2>
                      <span className="mt-2 block max-w-[52ch] text-[0.9375rem] text-umber">{c.description || c.subtitle}</span>
                      <span className="mt-4 inline-flex items-center gap-2 font-semibold text-brass">View collection<ArrowRight className="size-4 transition-transform duration-500 group-hover:translate-x-1" aria-hidden /></span>
                    </span>
                  </Link>
                </Rise>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
