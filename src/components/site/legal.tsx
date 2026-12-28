import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { PageHeader } from "./page-header";

type Section = { title: string; body: string[] };
const Draft = ({ children }: { children: ReactNode }) => (
  <p className="mb-8 flex gap-3 rounded-xl border border-madder/30 bg-madder/5 px-4 py-3.5 text-[0.9375rem]"><FileText className="mt-0.5 size-5 shrink-0 text-madder" strokeWidth={1.6} aria-hidden /><span><strong className="font-semibold">Draft for approval.</strong> {children}</span></p>
);

function Contents({ items }: { items: string[] }) {
  return (
    <nav aria-label="On this page" className="panel self-start p-4 lg:sticky lg:top-28">
      <p className="px-2 pb-1 text-sm font-semibold">On this page</p>
      <ol className="text-[0.9375rem] text-umber max-lg:grid max-lg:sm:grid-cols-2">{items.map((title, i) => <li key={title}><a href={`#s${i + 1}`} className="flex min-h-10 items-center rounded-lg px-2 leading-snug transition-colors hover:bg-linen hover:text-ink">{title}</a></li>)}</ol>
    </nav>
  );
}

export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: Section[] }) {
  return (
    <article>
      <PageHeader title={title}>{intro}</PageHeader>
      <div className="hm-shell section grid gap-x-[5vw] gap-y-8 lg:grid-cols-[17rem_1fr]">
        <Contents items={sections.map((s) => s.title)} />
        <div className="max-w-[70ch]">
          <Draft>This text describes how the website works today. The business owner should review it, ideally with a legal adviser, before the store opens.</Draft>
          {sections.map((s, i) => <section key={s.title} id={`s${i + 1}`} className="scroll-mt-28 border-b border-line py-7 first:pt-0 last:border-0"><h2 className="title-md">{s.title}</h2>{s.body.map((p) => <p key={p} className="mt-3 text-umber">{p}</p>)}</section>)}
        </div>
      </div>
    </article>
  );
}

/** Owner-written policy text. A line starting with "## " is a heading; a blank line starts a new paragraph. */
export function PolicyText({ title, intro, text, draft, children }: { title: string; intro?: string; text: string; draft: boolean; children?: ReactNode }) {
  const blocks = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const headings = blocks.filter((b) => b.startsWith("## ")).map((b) => b.slice(3));
  return (
    <article>
      <PageHeader title={title}>{intro}</PageHeader>
      <div className={`hm-shell section grid gap-x-[5vw] gap-y-8 ${headings.length > 1 ? "lg:grid-cols-[17rem_1fr]" : ""}`}>
        {headings.length > 1 && <Contents items={headings} />}
        <div className="max-w-[70ch]">
          {draft && <Draft>The business owner can replace this text in the dashboard, under Settings.</Draft>}
          {children}
          {blocks.map((block, i) => (block.startsWith("## ") ? <h2 key={i} id={`s${headings.indexOf(block.slice(3)) + 1}`} className="title-md mt-9 scroll-mt-28 first:mt-0">{block.slice(3)}</h2> : <p key={i} className="mt-3 text-umber">{block}</p>))}
        </div>
      </div>
    </article>
  );
}
