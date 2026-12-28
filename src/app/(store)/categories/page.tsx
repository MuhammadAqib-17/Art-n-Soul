import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CustomCta } from "@/components/site/custom-cta";
import { CatalogueNotice, EmptyState } from "@/components/site/notice";
import { PageHeader } from "@/components/site/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/ui/reveal";
import { getCategories, getCounts } from "@/services/catalogue";
import { load } from "@/services/public-client";

export const metadata: Metadata = { title: "Categories", description: "Paintings and drawings by medium and subject: oils, acrylics, portraits, sketches and more.", alternates: { canonical: "/categories" } };

export default async function CategoriesPage() {
  const result = await load(() => Promise.all([getCategories(), getCounts()]));
  return (
    <>
      <PageHeader title="Shop by *category*" current="Categories">Start with the way it is made, or with what is in the picture.</PageHeader>
      <div className="shell section">
        {!result.ok ? <CatalogueNotice failure={result} /> : !result.data[0].length ? (
          <EmptyState title="No categories yet" text="Everything is in the shop for now."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>
        ) : (
          <Stagger as="ul" className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {result.data[0].map((c, index) => {
              const count = result.data[1][c.id] ?? 0;
              return (
                <StaggerItem as="li" key={c.id}>
                  <Link href={`/categories/${c.slug}`} className="panel group flex h-full flex-col p-2.5 transition-[translate,box-shadow,border-color] duration-500 ease-soft hover:-translate-y-1.5 hover:border-gold hover:shadow-panel sm:p-3.5">
                    <span className="hm-arch relative block aspect-[4/4.4] overflow-hidden bg-linen shadow-[0_0_0_1px_var(--color-gilt)]">
                      {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="(min-width: 1024px) 21vw, 44vw" preload={index < 2} className="object-cover object-[50%_30%] transition-transform duration-1000 ease-soft group-hover:scale-[1.06]" />}
                    </span>
                    <span className="flex flex-1 flex-col px-1 pb-1 pt-3.5">
                      <span className="flex items-start justify-between gap-2"><h2 className="text-lg leading-tight transition-colors group-hover:text-brass sm:text-xl">{c.name}</h2><ArrowRight className="mt-0.5 size-4.5 shrink-0 text-brass transition-transform duration-500 group-hover:translate-x-1 max-sm:hidden" aria-hidden /></span>
                      <span className="mt-1 block text-sm text-umber max-sm:hidden">{c.description}</span>
                      <span className="mt-auto pt-2 text-[0.8125rem] font-medium text-brass">{count} {count === 1 ? "work" : "works"}</span>
                    </span>
                  </Link>
                </StaggerItem>
              );
            })}
          </Stagger>
        )}
        <CustomCta look="line" className="mt-12" heading="Get a personalized painting" text="Any medium here can be made to order, from a pencil portrait to a canvas for a whole wall." />
      </div>
    </>
  );
}
