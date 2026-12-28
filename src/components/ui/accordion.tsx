import { Plus } from "lucide-react";
import type { Faq } from "@/content/commissions";

/** Native disclosure widgets: keyboard and find-in-page work without JavaScript. */
export function Accordion({ items, name }: { items: Faq[]; name: string }) {
  return (
    <div className="grid gap-2.5">
      {items.map((item) => (
        <details key={item.q} name={name} className="group rounded-2xl border border-[#ead3b1] bg-card/80 px-4 transition-colors duration-300 open:bg-[#fffdf9] open:shadow-lift hover:border-gilt sm:px-5">
          <summary className="flex min-h-14 list-none items-center justify-between gap-5 py-3 font-semibold leading-snug transition-colors hover:text-brass [&::-webkit-details-marker]:hidden">
            {item.q}<span className="grid size-8 shrink-0 place-items-center rounded-full border border-gilt text-brass transition-[transform,background-color,color] duration-500 ease-soft group-open:rotate-45 group-open:border-wall group-open:bg-wall group-open:text-white"><Plus className="size-4" strokeWidth={1.8} aria-hidden /></span>
          </summary>
          <p className="max-w-[70ch] animate-page pb-5 text-[0.9375rem] text-umber">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
