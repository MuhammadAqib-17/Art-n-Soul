import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { brand } from "@/config/brand";
import { Stroke } from "../ui/motion";
import { splitTitle } from "../ui/title";
import { JsonLd } from "./json-ld";

export type Crumb = { href: string; label: string };
export function Breadcrumbs({ items, current }: { items: Crumb[]; current: string }) {
  const all = [{ href: "/", label: "Home" }, ...items];
  return (
    <nav aria-label="Breadcrumb" className="hm-crumbs text-[0.8125rem] text-umber">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        {all.map((item) => <li key={item.href} className="flex items-center gap-1.5"><Link href={item.href} className="inline-flex min-h-9 items-center transition-colors">{item.label}</Link><ChevronRight className="size-3.5 text-gold" aria-hidden /></li>)}
        <li aria-current="page" className="font-medium text-ink">{current}</li>
      </ol>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [...all.map((c) => ({ name: c.label, item: `${brand.siteUrl}${c.href === "/" ? "" : c.href}` })), { name: current }].map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })) }} />
    </nav>
  );
}

type Props = {
  /** Put *stars* around the words to write by hand. */
  title: string;
  eyebrow?: string; children?: ReactNode; actions?: ReactNode;
  crumbs?: Crumb[]; current?: string;
  image?: { url: string; alt?: string } | null;
};
const step = (i: number) => ({ "--i": i }) as CSSProperties;

/** The band at the top of an inner page: where you are, what it is, and a picture when there is one. */
export function PageHeader({ title, eyebrow, children, actions, crumbs = [], current, image }: Props) {
  const parts = splitTitle(title, false);
  return (
    <header className="hm-top">
      <Stroke rotate={-14} className="-right-28 -top-4 w-[30rem] opacity-40" />
      <div className={clsx("hm-shell relative", image && "md:grid md:grid-cols-[1.25fr_1fr] md:items-end md:gap-[4vw]")}>
        <div className="pb-8 pt-3 sm:pb-10 sm:pt-4 lg:pb-12">
          <Breadcrumbs items={crumbs} current={current ?? title.replaceAll("*", "")} />
          {eyebrow && <p className="hm-eyebrow hm-in mt-5" style={step(0)}>{eyebrow}</p>}
          <h1 className={clsx("title-xl max-w-[20ch]", eyebrow ? "mt-1.5" : "mt-4 sm:mt-6")}>
            {parts.map(({ text, accent }, i) => <span key={i}>{i > 0 && " "}<span className={clsx("hm-in inline-block", accent && "hm-script hm-write")} style={step(i + 1)}>{text}</span></span>)}
          </h1>
          {children && <div className="lede hm-in mt-3.5 max-w-[58ch] text-umber" style={step(5)}>{children}</div>}
          {actions && <div className="hm-in mt-6 flex flex-wrap gap-3" style={step(7)}>{actions}</div>}
        </div>
        {image && (
          <div className="hm-in relative h-52 self-end overflow-hidden rounded-t-[8rem] border-[5px] border-b-0 border-card shadow-[0_0_0_1px_var(--color-gilt)] max-md:hidden lg:h-64 lg:rounded-t-[10rem]" style={step(4)}>
            <Image src={image.url} alt={image.alt ?? ""} fill preload sizes="42vw" quality={85} className="object-cover object-[50%_35%]" />
          </div>
        )}
      </div>
    </header>
  );
}
