import type { Metadata } from "next";
import { JsonLd } from "@/components/site/json-ld";
import { PageHeader } from "@/components/site/page-header";
import { Accordion } from "@/components/ui/accordion";
import { ButtonLink } from "@/components/ui/button";
import { getFaqs } from "@/services/content";

export const metadata: Metadata = { title: "Questions and answers", description: "How buying, delivery, commissions and looking after your artwork work.", alternates: { canonical: "/faq" } };

export default async function FaqPage() {
  const faqGroups = await getFaqs();
  return (
    <>
      <PageHeader title="Questions *and answers*" eyebrow="Help" current="Questions">If yours is not here, send a message and the artist will answer it herself.</PageHeader>
      <div className="shell section grid gap-x-[4vw] gap-y-7 lg:grid-cols-[16rem_1fr]">
        <aside className="grid content-start gap-4 lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="Topics" className="panel p-3"><ul className="grid max-lg:sm:grid-cols-2">{faqGroups.map((g, i) => <li key={g.title}><a href={`#topic-${i + 1}`} className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-[0.9375rem] font-medium transition-colors hover:bg-linen">{g.title}<span className="text-xs text-umber">{g.items.length}</span></a></li>)}</ul></nav>
          <div className="rounded-2xl bg-wall-deep p-5 text-white max-lg:hidden"><h2 className="text-lg">Still wondering?</h2><p className="mt-1 text-sm text-white/85">Ask about a piece, a size or a delivery.</p><ButtonLink href="/contact" variant="paper" size="sm" className="mt-4">Ask the artist</ButtonLink></div>
        </aside>
        <div className="grid min-w-0 gap-9">
          {faqGroups.map((group, i) => <section key={group.title} id={`topic-${i + 1}`} className="scroll-mt-28"><h2 className="title-md mb-3.5">{group.title}</h2><Accordion items={group.items} name={group.title} /></section>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-linen px-6 py-7 lg:hidden"><h2 className="title-md">Still wondering about something?</h2><ButtonLink href="/contact">Ask the artist</ButtonLink></div>
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqGroups.flatMap((g) => g.items).filter((item, i, all) => all.findIndex((o) => o.q === item.q) === i).map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) }} />
    </>
  );
}
