import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { CommissionForm } from "@/components/forms/commission-form";
import { ArtFrame } from "@/components/shop/art-frame";
import { WhatsAppIcon } from "@/components/site/social-icons";
import { Accordion } from "@/components/ui/accordion";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Cta } from "@/components/ui/cta";
import { Group, Item, Stroke, Title } from "@/components/ui/motion";
import { commissionFaqs, commissionSteps } from "@/content/commissions";
import { getUser } from "@/lib/auth";
import { getArtwork, getGalleryImages, listArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";
import { parseFilters } from "@/lib/shop-filters";
import { customArtMessage, formatMedium, whatsappLink } from "@/lib/format";

export const metadata: Metadata = { title: "Custom art and commissions", description: "Commission a portrait, a painting or a personal gift. See how it works, what to send and how to start a request.", alternates: { canonical: "/custom-art" } };

export default async function CustomArtPage({ searchParams }: PageProps<"/custom-art">) {
  const { artwork: slug } = await searchParams;
  const [settings, user, inspired, result] = await Promise.all([
    getSiteSettings(), getUser(), typeof slug === "string" && /^[a-z0-9-]{1,80}$/.test(slug) ? load(() => getArtwork(slug)) : null,
    load(() => Promise.all([listArtworks(parseFilters({ category: "portraits" })), listArtworks(parseFilters({ category: "pencil-sketches,handmade-drawings" })), listArtworks(parseFilters({ category: "canvas-florals", sort: "featured" })), getGalleryImages()])),
  ]);
  const [portraits, drawings, florals, photos] = result.ok ? [result.data[0].items, result.data[1].items, result.data[2].items, result.data[3]] : [[], [], [], []];
  const pick = (list: typeof portraits, index: number) => list.filter((a) => a.images[0])[index];
  const hero = [pick(portraits, 0), pick(drawings, 0)].filter((a) => a !== undefined);
  const examples = [
    { title: "Portraits", text: "One person, a couple, children or grandparents. Drawn in pencil or charcoal, or painted in oil. Good for anniversaries, and for people who are missed.", art: pick(portraits, 1) },
    { title: "Personalised paintings", text: "Your family home, a valley you keep going back to, or an abstract mixed to suit the colours of a room you already love.", art: pick(florals, 0) },
    { title: "Gifts", text: "Smaller pieces for weddings, new homes and birthdays, with a name or date worked in quietly if you like.", art: pick(drawings, 1) },
  ];
  const artwork = inspired?.ok ? inspired.data : null;
  const { whatsapp } = settings.contact;
  const process = photos.filter((p) => p.section === "process");

  return (
    <>
      <section className="on-wall relative overflow-hidden bg-linear-120 from-[#154b37] via-wall to-wall-deep text-white">
        <Stroke rotate={-18} className="-left-24 bottom-0 w-[34rem] opacity-[0.12]" />
        <div className="shell relative grid items-center gap-x-[5vw] gap-y-9 py-10 sm:py-14 lg:min-h-[34rem] lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="hm-eyebrow hm-in !text-[#ecc987]">Custom artwork</p>
            <h1 className="title-xl hm-in mt-2 max-w-[14ch]">A painting that could only be <span className="hm-script hm-write inline-block !text-[#ecc987]">yours</span></h1>
            <p className="lede hm-in mt-4 max-w-[48ch] text-white/90">Bring a photograph, a memory or half an idea. The artist turns it into a portrait, a painting or a drawing made for one person and one place.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Cta href="#request" tone="cream">Start a request</Cta>
              {whatsapp && <a href={whatsappLink(whatsapp, customArtMessage(artwork?.title))} target="_blank" rel="noreferrer" className={buttonClass("outline-light")}><WhatsAppIcon className="size-5" />Ask on WhatsApp</a>}
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">{["Any size or subject", "Price agreed first", "Pay when it is delivered"].map((line) => <li key={line} className="flex items-center gap-2"><Check className="size-4 text-glow" strokeWidth={2.4} aria-hidden />{line}</li>)}</ul>
          </div>
          {hero.length > 0 && (
            <div className="relative h-[clamp(17rem,62vw,27rem)]" aria-hidden>
              <span className="absolute inset-[-20%] bg-[radial-gradient(ellipse_at_50%_42%,rgb(226_183_101/0.28),transparent_62%)]" />
              {hero[0] && <div className="absolute left-0 top-0 h-[78%] w-[68%] animate-[picture-lit_1.5s_var(--ease-soft)_0.2s_both]"><ArtFrame image={hero[0].images[0]!} sizes="(min-width: 1024px) 32vw, 64vw" priority /></div>}
              {hero[1] && <div className="absolute bottom-0 right-0 h-[56%] w-[42%] animate-[picture-lit_1.5s_var(--ease-soft)_0.6s_both]"><ArtFrame image={hero[1].images[0]!} sizes="(min-width: 1024px) 18vw, 36vw" /></div>}
            </div>
          )}
        </div>
      </section>

      <section className="shell section">
        <div className="hm-head"><Title text="What people *usually ask for*" /></div>
        <Group className="grid gap-4 sm:gap-5 md:grid-cols-3">
          {examples.map(({ title, text, art }) => (
            <Item key={title} className="panel group flex flex-col overflow-hidden">
              {art && <Link href={`/artwork/${art.slug}`} aria-label={`Example of the style: ${art.title}`} className="relative block aspect-[4/3] overflow-hidden bg-linen"><Image src={art.images[0]!.url} alt={art.images[0]!.alt} fill sizes="(min-width: 768px) 30vw, 92vw" className="object-cover object-[50%_30%] transition-transform duration-1000 ease-soft group-hover:scale-[1.05]" /></Link>}
              <div className="flex flex-1 flex-col p-5 sm:p-6"><h3 className="text-xl">{title}</h3><p className="mt-1.5 text-[0.9375rem] text-umber">{text}</p>{art && <p className="mt-auto pt-4 text-[0.8125rem] text-umber">Shown: {art.title}, {formatMedium(art.medium, art.surface).toLowerCase()}</p>}</div>
            </Item>
          ))}
        </Group>
      </section>

      <section className="hm-panel">
        <div className="shell section">
          <div className="hm-head"><Title text="From first message to *finished piece*" /></div>
          <Group as="ol" className="grid gap-3 sm:gap-5 md:grid-cols-2">
            {commissionSteps.map((step, i) => (
              <Item key={step.title} className="hm-box flex gap-5 p-5 sm:p-6">
                <span className="hm-script pt-2 text-[2.6rem]" aria-hidden>{i + 1}</span>
                <div><h3 className="text-xl">{step.title}</h3><p className="mt-1.5 text-[0.9375rem] text-umber">{step.long}</p></div>
              </Item>
            ))}
          </Group>
        </div>
      </section>

      <section id="request" className="shell section grid scroll-mt-20 gap-x-[4vw] gap-y-7 lg:grid-cols-[1fr_1.9fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Title text="Start your *request*" />
          <p className="mt-3 max-w-[42ch] text-umber">It takes about three minutes. Nothing is agreed until you have talked to the artist and seen a price.</p>
          {whatsapp && <p className="mt-4 text-umber">Prefer to talk? <a href={whatsappLink(whatsapp, customArtMessage(artwork?.title))} target="_blank" rel="noreferrer" className="hm-link text-ink">Message on WhatsApp</a>.</p>}
          {process[1] && <div className="relative mt-6 aspect-[4/3] overflow-hidden rounded-2xl shadow-lift max-lg:hidden"><Image src={process[1].url} alt={process[1].alt} fill sizes="30vw" className="object-cover" /></div>}
        </div>
        {settings.content.commissions_open ? <div className="panel p-5 sm:p-8"><CommissionForm key={artwork?.id} whatsapp={whatsapp} artwork={artwork ? { id: artwork.id, title: artwork.title } : undefined} defaults={user ? { name: user.name, email: user.email, phone: user.phone ?? "" } : undefined} /></div> : (
          <div className="panel self-start px-6 py-8 sm:px-9"><h3 className="title-md">Commissions are closed for now</h3><p className="mt-2 text-umber">The easel is full. Send a message and the artist will let you know when she can take on new work.</p><ButtonLink href="/contact" className="mt-6">Send a message</ButtonLink></div>
        )}
      </section>

      <section className="hm-panel">
        <div className="shell section grid gap-x-[4vw] gap-y-6 lg:grid-cols-[1fr_1.9fr]">
          <Title text="Before *you ask*" />
          <Accordion items={commissionFaqs} name="commission-faq" />
        </div>
      </section>
    </>
  );
}
