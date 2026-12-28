import Image from "next/image";
import Link from "next/link";
import { ArrowUp, Banknote, Brush, ChevronDown, Mail, MapPin, RotateCcw, Truck, type LucideIcon } from "lucide-react";
import { brand } from "@/config/brand";
import { formatPrice, generalEnquiryMessage, whatsappLink } from "@/lib/format";
import type { SiteSettings } from "@/services/settings";
import { Cta } from "../ui/cta";
import { Rise, Stroke, Title } from "../ui/motion";
import { Logo } from "./logo";
import { socialLinks, WhatsAppIcon } from "./social-icons";

type Shelf = { slug: string; name: string };
type LinkPair = readonly [href: string, label: string];
const care: LinkPair[] = [["/track", "Track an order"], ["/shipping", "Delivery"], ["/returns", "Returns"], ["/faq", "Questions and answers"], ["/account", "My account"], ["/contact", "Contact"]];
const studio: LinkPair[] = [["/about", "About the artist"], ["/custom-art", "Custom artwork"], ["/gallery", "Studio gallery"], ["/services", "Services"], ["/collections", "All collections"], ["/offers", "Offers"]];

/** A list of links: open on large screens, folded on phones so the footer stays short. */
function Column({ title, links }: { title: string; links: LinkPair[] }) {
  if (!links.length) return null;
  const list = <ul className="pb-3 md:mt-3 md:pb-0">{links.map(([href, label]) => <li key={href}><Link href={href} className="hm-foot-link">{label}</Link></li>)}</ul>;
  return (
    <nav aria-label={title} className="max-md:border-b max-md:border-white/15">
      <details className="group md:hidden"><summary className="flex min-h-14 list-none items-center justify-between font-display text-lg font-semibold text-[#ecc987] [&::-webkit-details-marker]:hidden">{title}<ChevronDown className="size-5 transition-transform duration-300 group-open:rotate-180" aria-hidden /></summary>{list}</details>
      <div className="max-md:hidden"><h2 className="hm-foot-title">{title}</h2>{list}</div>
    </nav>
  );
}

export function Footer({ categories, collections, settings: { contact, delivery } }: { categories: Shelf[]; collections: Shelf[]; settings: SiteSettings }) {
  const social = socialLinks(contact);
  const chat = contact.whatsapp && whatsappLink(contact.whatsapp, generalEnquiryMessage);
  const facts: [LucideIcon, string, string, string][] = [
    [Banknote, "Cash on delivery", "Pay when your piece arrives", "/faq"],
    [Truck, "Home delivery", delivery.free_from ? `Free above ${formatPrice(delivery.free_from)}` : delivery.estimate || "The charge is shown before you order", "/shipping"],
    [RotateCcw, "Returns", "Read how a return works", "/returns"],
  ];
  return (
    <footer className="hm-footer on-wall print:hidden">
      <Stroke rotate={-12} className="-right-24 -top-6 w-[34rem] opacity-[0.13]" />
      <Stroke rotate={14} className="-left-40 bottom-24 w-[30rem] opacity-[0.08]" />
      <div className="hm-shell relative pt-10 lg:pt-14">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-b border-glow/25 pb-8 lg:pb-10">
          <div><Title text="Have a Picture *in Mind?*" className="[&_.hm-script]:!text-[#ecc987]" /><p className="mt-2 max-w-[48ch] text-white/80">Tell the artist what you would like. You agree the size and the price before any work begins.</p></div>
          <Cta href="/custom-art#request" tone="cream" icon={<Brush className="size-4" strokeWidth={1.8} aria-hidden />}>Request Custom Artwork</Cta>
        </div>

        <Rise>
          <div className="grid gap-x-8 pt-8 md:grid-cols-3 md:gap-y-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr] lg:pt-11">
            <div className="max-md:pb-6 md:col-span-3 lg:col-span-1 lg:pr-6">
              <Logo kind="main" on="dark" />
              {brand.tagline && <p className="mt-3 text-xs uppercase tracking-[0.16em] text-[#e6c88f]">{brand.tagline}</p>}
              <p className="mt-4 max-w-[38ch] text-[0.9375rem] text-white/80">Original paintings, drawings and commissions from one artist’s studio in Pakistan.</p>
              <ul className="mt-3 text-[0.9375rem]">
                {chat && <li><a href={chat} target="_blank" rel="noreferrer" className="hm-foot-link gap-2.5"><WhatsAppIcon className="size-4.5 text-glow" />+{contact.whatsapp}</a></li>}
                {contact.email && <li><a href={`mailto:${contact.email}`} className="hm-foot-link gap-2.5 break-all"><Mail className="size-4.5 shrink-0 text-glow" strokeWidth={1.6} aria-hidden />{contact.email}</a></li>}
                {contact.location && <li className="hm-foot-link gap-2.5"><MapPin className="size-4.5 shrink-0 text-glow" strokeWidth={1.6} aria-hidden />{contact.location}</li>}
              </ul>
              {social.length > 0 && <ul className="mt-4 flex gap-2.5">{social.map(({ href, label, Icon }) => <li key={label}><a href={href} target="_blank" rel="noreferrer" aria-label={label} className="grid size-11 place-items-center rounded-full border border-glow/50 transition-colors duration-300 hover:bg-glow hover:text-wall-deep"><Icon className="size-5" /></a></li>)}</ul>}
            </div>
            <Column title="Shop" links={categories.length ? categories.slice(0, 8).map((c) => [`/categories/${c.slug}`, c.name] as const) : [["/shop", "All artwork"], ["/categories", "Categories"], ["/offers", "Offers"]]} />
            <Column title="Collections" links={collections.slice(0, 7).map((c) => [`/collections/${c.slug}`, c.name] as const)} />
            <Column title="The studio" links={studio} />
            <Column title="Customer care" links={care} />
          </div>
        </Rise>

        <ul className="mt-9 grid gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/15 sm:grid-cols-3">
          {facts.map(([Icon, title, text, href]) => (
            <li key={title} className="bg-[#0f3a2a]"><Link href={href} className="flex h-full items-center gap-3.5 px-5 py-4 transition-colors hover:bg-[#16503a]"><Icon className="size-6 shrink-0 text-glow" strokeWidth={1.4} aria-hidden /><span className="leading-snug"><span className="block text-[0.9375rem] font-semibold">{title}</span><span className="block text-[0.8125rem] text-white/80">{text}</span></span></Link></li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-1 border-t border-glow/25 pb-20 pt-4 text-sm text-white/75 sm:pb-6 sm:pr-20">
          <p className="py-2">© {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-6 sm:ml-auto"><li><Link href="/privacy" className="hm-foot-link">Privacy Policy</Link></li><li><Link href="/terms" className="hm-foot-link">Terms and Conditions</Link></li></ul>
          <a href="#top" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-glow/50 px-4 font-medium text-white transition-colors duration-300 hover:bg-glow hover:text-wall-deep">Back to top<ArrowUp className="size-4" aria-hidden /></a>
        </div>
      </div>
      <Image src="/home/stroke-gold.webp" alt="" width={1000} height={300} className="pointer-events-none absolute -bottom-16 left-1/3 w-[26rem] rotate-3 opacity-[0.07]" />
    </footer>
  );
}
