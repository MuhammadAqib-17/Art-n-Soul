import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { ContactForm } from "@/components/forms/contact-form";
import { socialLinks, WhatsAppIcon } from "@/components/site/social-icons";
import { PageHeader } from "@/components/site/page-header";
import { CustomCta } from "@/components/site/custom-cta";
import { getArtwork } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";
import { artworkEnquiryMessage, generalEnquiryMessage, formatPrice, formatSize, whatsappLink } from "@/lib/format";

export const metadata: Metadata = { title: "Contact", description: "Ask about an artwork, a commission or a delivery. Your message goes straight to the artist.", alternates: { canonical: "/contact" } };

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const params = await searchParams;
  const slug = typeof params.artwork === "string" && /^[a-z0-9-]{1,80}$/.test(params.artwork) ? params.artwork : null;
  const subject = typeof params.subject === "string" ? params.subject.slice(0, 160) : "";
  const [{ contact }, result] = await Promise.all([getSiteSettings(), slug ? load(() => getArtwork(slug)) : null]);
  const artwork = result?.ok ? result.data : null;
  const ways = [
    ...(contact.whatsapp ? [{ label: "WhatsApp", value: `+${contact.whatsapp}`, href: whatsappLink(contact.whatsapp, artwork ? artworkEnquiryMessage(artwork) : generalEnquiryMessage), Icon: WhatsAppIcon }] : []),
    ...(contact.email ? [{ label: "Email", value: contact.email, href: `mailto:${contact.email}`, Icon: Mail }] : []),
    ...socialLinks(contact).map((s) => ({ ...s, value: decodeURIComponent(new URL(s.href).pathname).replace(/^\/|\/$/g, "") || s.label })),
  ];
  return (
    <>
      <PageHeader title="Talk to *the artist*" eyebrow="Contact" current="Contact">Ask about a piece, a commission, framing or delivery. Your message goes straight to her, not to a call centre.</PageHeader>
      <div className="shell section grid gap-x-[4vw] gap-y-8 lg:grid-cols-[1fr_1.5fr]">
        <div className="grid content-start gap-4 max-lg:order-2">
          {ways.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {ways.map(({ label, value, href, Icon }) => (
                <li key={label}><a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="panel group flex min-h-18 items-center gap-4 p-4 transition-[translate,border-color] duration-500 ease-soft hover:-translate-y-1 hover:border-gold"><span className="hm-coin !size-11 group-hover:!bg-wall group-hover:!text-white"><Icon className="size-5" strokeWidth={1.6} /></span><span className="min-w-0"><span className="block text-[0.8125rem] text-umber">{label}</span><span className="block break-words font-semibold">{value}</span></span></a></li>
              ))}
            </ul>
          )}
          {contact.location && <p className="panel flex items-center gap-4 p-4"><span className="hm-coin !size-11"><MapPin className="size-5" strokeWidth={1.6} aria-hidden /></span><span><span className="block text-[0.8125rem] text-umber">Studio</span><span className="font-semibold">{contact.location}</span></span></p>}
          <div className="rounded-2xl bg-linen/70 p-5">
            <h2 className="text-lg">Quick question?</h2>
            <p className="mt-1 text-[0.9375rem] text-umber">It may already be answered in <Link href="/faq" className="hm-link text-ink">Questions &amp; answers</Link>. To see where an order is, use <Link href="/track" className="hm-link text-ink">Track an order</Link>.</p>
          </div>
          {!artwork && <CustomCta look="note" heading="Have an idea for a painting?" text="The request form asks the right questions and gives you a number to follow it with." label="Request a custom portrait or painting" />}
        </div>
        <section className="panel p-5 sm:p-8" aria-labelledby="write">
          <h2 id="write" className="title-md mb-5">Write a message</h2>
          {artwork && (
            <div className="mb-6 flex items-center gap-4 rounded-xl bg-linen/80 p-3">
              {artwork.images[0] && <span className="relative size-18 shrink-0 overflow-hidden rounded-lg"><Image src={artwork.images[0].url} alt="" fill sizes="72px" className="object-cover" /></span>}
              <p className="leading-snug"><span className="block text-[0.8125rem] text-umber">You are asking about</span><Link href={`/artwork/${artwork.slug}`} className="font-semibold hover:text-brass">{artwork.title}</Link><span className="block text-sm text-umber">{formatSize(artwork.widthCm, artwork.heightCm)}, {formatPrice(artwork.finalPrice)}</span></p>
            </div>
          )}
          <ContactForm artwork={artwork ? { id: artwork.id, title: artwork.title } : undefined} subject={subject} />
        </section>
      </div>
    </>
  );
}
