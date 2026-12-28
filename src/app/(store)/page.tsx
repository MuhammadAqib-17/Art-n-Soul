import { Fragment, type ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Banknote, Brush, Check, Flower2, Gift, HeartHandshake, Layers, Mail, MapPin, MessageCircle, Moon, MountainSnow, Paintbrush, PackageCheck, Palette, PenLine, Sparkle, Truck, UserRound, type LucideIcon } from "lucide-react";
import { ContactForm } from "@/components/forms/contact-form";
import { ArtworkCard as ArtCard } from "@/components/shop/artwork-card";
import { Hero } from "@/components/home/hero";
import { Drift, Group, Item, Rise, Stroke, Swash, Title, Unveil } from "@/components/ui/motion";
import { arrange, type HomeKey, type HomeSection } from "@/components/home/order";
import { Shelf } from "@/components/ui/shelf";
import { Cta, CtaOut } from "@/components/ui/cta";
import { BannerImage, PromoBanner } from "@/components/site/banner";
import { CatalogueNotice } from "@/components/site/notice";
import { socialLinks, WhatsAppIcon } from "@/components/site/social-icons";
import { Accordion } from "@/components/ui/accordion";
import { commissionSteps } from "@/content/commissions";
import { getCategories, getCollections, getCounts, getFeaturedArtworks, getGalleryImages, getNewArtworks, listArtworks, type ArtworkCard } from "@/services/catalogue";
import { getFaqs, getSections } from "@/services/content";
import { getBanners } from "@/services/promotions";
import { load } from "@/services/public-client";
import { getSiteSettings } from "@/services/settings";
import { brand, logos } from "@/config/brand";
import { generalEnquiryMessage, whatsappLink } from "@/lib/format";
import { parseFilters } from "@/lib/shop-filters";

export async function generateMetadata(): Promise<Metadata> {
  const [{ seo }, collections] = await Promise.all([getSiteSettings(), load(getCollections)]);
  const image = collections.ok ? collections.data.find((c) => c.imageUrl)?.imageUrl : null;
  return {
    alternates: { canonical: "/" }, ...(seo.title && { title: { absolute: seo.title } }), ...(seo.description && { description: seo.description }),
    openGraph: { type: "website", siteName: brand.name, url: "/", ...(seo.title && { title: seo.title }), ...(seo.description && { description: seo.description }), images: [logos.share.src, ...(image ? [image] : [])] },
  };
}

const promises: [LucideIcon, string, string][] = [
  [Sparkle, "Original Artworks", "Made by hand"], [Palette, "Custom Paintings", "Bring your idea to life"],
  [Banknote, "Cash on Delivery", "Pay when it arrives"], [Truck, "Home Delivery", "Charge shown first"],
];
const services: [LucideIcon, string, string, string][] = [
  [Brush, "/shop", "Original paintings", "Finished pieces, ready to hang."], [UserRound, "/custom-art", "Portraits", "Painted from your photograph."],
  [Gift, "/services", "Personalised gifts", "Small originals for people you love."], [MessageCircle, "/contact?subject=Help+choosing+a+piece", "Help choosing", "Send a photo of the wall and ask."],
];
const stepIcons: LucideIcon[] = [MessageCircle, HeartHandshake, Paintbrush, PackageCheck];

/** A small sign for a shelf, chosen by its name. */
const signs: [RegExp, LucideIcon][] = [
  [/land|valley|water|mountain|sea/i, MountainSnow], [/portrait|face|people/i, UserRound], [/dark|night|moon|dusk/i, Moon], [/flower|flora|nature|bloom/i, Flower2],
  [/calligraph|paper|sketch|draw|pencil/i, PenLine], [/abstract|colour|color/i, Layers],
];
function Sign({ name }: { name: string }) {
  const Icon = signs.find(([pattern]) => pattern.test(name))?.[1] ?? Palette;
  return <Icon className="size-6" strokeWidth={1.5} aria-hidden />;
}

const Eyebrow = ({ children }: { children: ReactNode }) => <p className="hm-eyebrow mb-1.5">{children}</p>;
const cell = "w-[min(74vw,18rem)] sm:w-[calc((100%-1.5vw)/2.2)] lg:w-[calc((100%-3*clamp(0.85rem,1.5vw,1.35rem))/4)]";

function Cards({ artworks, label }: { artworks: ArtworkCard[]; label: string }) {
  return (
    <Group label={label} className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {artworks.map((a) => <Item key={a.id}><ArtCard artwork={a} sizes="(min-width: 1024px) 22vw, 46vw" /></Item>)}
    </Group>
  );
}

function Trust() {
  return (
    <div className="hm-shell">
      <ul aria-label="How the store works" className="hm-trust">
        {promises.map(([Icon, title, text]) => (
          <li key={title}><Icon className="size-6 shrink-0 text-[#f0dcb4] lg:size-8" strokeWidth={1.3} aria-hidden /><span className="min-w-0 leading-tight"><span className="block text-[0.8125rem] font-semibold sm:text-[0.9375rem]">{title}</span><span className="mt-1 block text-xs text-white/80 sm:text-[0.8125rem]">{text}</span></span></li>
        ))}
      </ul>
    </div>
  );
}

export default async function HomePage() {
  const [settings, result, faqGroups] = await Promise.all([
    getSiteSettings(),
    load(() => Promise.all([
      getFeaturedArtworks(16), getNewArtworks(16), getCategories(), getCollections(), getCounts(), getGalleryImages(),
      getSections(), getBanners(), listArtworks({ ...parseFilters({}), offer: true }), listArtworks({ ...parseFilters({}), availability: ["reserved", "sold"] }),
    ])),
    getFaqs(),
  ]);
  const { content, contact, custom_cta: cta } = settings;
  const title = content.hero_heading || "Art that\nAdds *Soul*\nto Your Space";
  const intro = content.hero_text || "Original paintings, sketches and custom artwork, made by hand in one artist’s studio.";
  const shop = { label: "Shop Artworks", href: "/shop" };

  if (!result.ok) {
    return <><Hero artworks={[]} heading={title} text={intro} action={shop} /><Trust /><div className="hm-shell hm-sec"><CatalogueNotice failure={result} /></div></>;
  }

  const [allFeatured, allNew, categories, collections, counts, gallery, sections, banners, offers, chosen] = result.data;
  const pictured = (a: ArtworkCard) => Boolean(a.images[0]);
  const featured = allFeatured.filter(pictured), newest = allNew.filter(pictured);
  // The easel holds a wide canvas, so wide paintings go first.
  const wide = (a: ArtworkCard) => a.images[0]!.width >= a.images[0]!.height;
  const wall = [...featured, ...newest].filter((a, i, all) => all.findIndex((b) => b.id === a.id) === i).sort((a, b) => Number(wide(b)) - Number(wide(a))).slice(0, 3);
  const best = featured.length ? featured.slice(0, 8) : newest.slice(0, 8);
  const shown = new Set(best.map((a) => a.id));
  const fresh = newest.filter((a) => !shown.has(a.id));
  // A small catalogue still gets its new arrivals, even if they are featured too.
  const arrivals = (fresh.length >= 4 ? fresh : newest).slice(0, 8);
  const reduced = offers.items.filter((a) => a.canBuy && pictured(a)), seen = new Set(arrivals.map((a) => a.id));
  const onOffer = [...reduced.filter((a) => !seen.has(a.id)), ...reduced.filter((a) => seen.has(a.id))].slice(0, 4);
  const taken = chosen.items.filter(pictured).slice(0, 4);
  const shelves = collections.filter((c) => c.imageUrl).sort((a, b) => Number(b.is_featured) - Number(a.is_featured)).slice(0, 5);
  const total = categories.reduce((sum, c) => sum + (counts[c.id] ?? 0), 0);
  const artist = gallery.find((g) => g.section === "artist");
  const studio = [...gallery.filter((g) => g.section === "process"), ...gallery.filter((g) => g.section === "studio")].slice(0, 5);
  const closeUp = [...newest, ...featured].find((a) => a.images[2]);
  const tiles = [...newest, ...featured].filter((a, i, all) => a.images[1] && a.id !== closeUp?.id && all.findIndex((b) => b.id === a.id) === i).slice(0, 6);
  const questions = faqGroups.flatMap((g) => g.items.slice(0, 2)).slice(0, 6);
  const social = socialLinks(contact);
  const hero = banners.find((b) => b.placement === "hero");
  const promos = banners.filter((b) => b.placement === "promo");

  /** Every section by key. The dashboard decides which appear, in what order, and their words. */
  const render: Record<HomeKey, (words: HomeSection) => ReactNode> = {
    collections: ({ heading, body }) => shelves.length > 0 && (
      <section className="hm-sec">
        <Stroke className="-left-40 top-6 w-80 opacity-35" />
        <div className="hm-shell relative">
          <Shelf label="Collections" heading={<div><Title text={heading || "Explore by Collection"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div>} action={<Cta href="/collections" tone="pill">View All Collections</Cta>}>
            {shelves.map((c, i) => (
              <Rise key={c.id} delay={i * 0.07} className="w-[min(42vw,13rem)] sm:w-[30%] lg:w-auto lg:flex-[1_1_0]">
                <Link href={`/collections/${c.slug}`} className="hm-tile aspect-[4/5] sm:aspect-square">
                  <Image src={c.imageUrl!} alt="" fill sizes="(min-width: 1024px) 19vw, (min-width: 640px) 30vw, 42vw" className="object-cover object-[50%_30%]" />
                  <span className="hm-tile-label"><Sign name={c.name} />{c.name}</span>
                </Link>
              </Rise>
            ))}
          </Shelf>
        </div>
      </section>
    ),

    custom: ({ heading, body }) => (
      <section className="relative py-8 lg:py-12">
        <div className="mx-auto max-w-[92rem] lg:grid lg:grid-cols-[56%_1fr] lg:items-center">
          <div className="hm-panel p-[var(--gutter)] max-lg:py-6 lg:rounded-r-3xl lg:py-7 lg:pr-7 min-[92rem]:rounded-3xl">
            <Link href="/gallery" className="hm-tile group after:!hidden aspect-[4/3] ring-1 ring-white/70 sm:aspect-[2.05]">
              <Drift by={16} className="size-full"><Image src="/home/studio.webp" alt="" fill sizes="(min-width: 1024px) 52vw, 100vw" quality={85} className="object-cover object-[78%_50%] sm:object-center" /></Drift>
              <span className="absolute inset-0 z-1 grid place-content-center justify-items-center gap-3 bg-[#1b1208]/25 text-center">
                <span className="grid size-14 place-items-center rounded-full border-2 border-white bg-white/10 transition-transform duration-500 ease-soft group-hover:scale-110"><ArrowRight className="size-6" strokeWidth={1.7} aria-hidden /></span>
                <span className="font-semibold [text-shadow:0_1px_8px_rgb(0_0_0/0.6)]">Our Studio &amp; Process</span>
              </span>
            </Link>
          </div>
          <div className="relative px-[var(--gutter)] py-8 lg:py-4 lg:pl-12 lg:pr-[max(var(--gutter),27%)]">
            <Eyebrow>Custom artwork</Eyebrow>
            <Title text={heading || cta.heading || "A Painting, *Your Way*"} accent="gold" underline className="max-w-[9.5em]" />
            <Rise delay={0.1}>
              <p className="mt-3 max-w-[40ch] text-umber">{body || cta.text || "Have a picture in mind? Get a piece made just for you."}</p>
              <ul className="mt-4 grid gap-2 text-[0.9375rem]">
                {["Any size, style or subject", "For your home, your office or a gift", "Agree the price before work begins"].map((line) => <li key={line} className="flex items-center gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-wall text-white"><Check className="size-3" strokeWidth={3} aria-hidden /></span>{line}</li>)}
              </ul>
              <Cta href="/custom-art" className="mt-6">{cta.button || "Request Custom Artwork"}</Cta>
            </Rise>
          </div>
        </div>
        <div aria-hidden className="pointer-events-none absolute -top-16 right-0 bottom-0 w-[20%] overflow-hidden max-xl:w-[17%] max-lg:top-[46%] max-lg:w-[34%] max-sm:hidden">
          <Stroke tone="green" rotate={-42} className="-right-[45%] top-[6%] w-[150%]" />
          <Stroke rotate={-32} className="-right-[35%] bottom-[2%] w-[130%] opacity-45" />
          <Drift by={14} className="!absolute inset-0 !overflow-visible"><Image src="/home/brush.webp" alt="" width={737} height={1000} sizes="20vw" className="absolute -right-[22%] top-[17%] w-full" /></Drift>
        </div>
      </section>
    ),

    featured: ({ heading, body }) => best.length > 0 && (
      <section className="hm-sec">
        <Stroke className="-right-40 bottom-10 w-96 opacity-35" />
        <div className="hm-shell relative">
          <Shelf label="Featured artwork" heading={<div><Title text={heading || "Featured Artworks"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div>} action={<Cta href="/shop?sort=featured" tone="pill">View All Artworks</Cta>}>
            {best.map((a, i) => <Rise key={a.id} delay={Math.min(i, 3) * 0.08} className={cell}><ArtCard artwork={a} shape="wide" sizes="(min-width: 1024px) 24vw, (min-width: 640px) 44vw, 72vw" /></Rise>)}
          </Shelf>
        </div>
      </section>
    ),

    promo: () => promos.map((banner, i) => <PromoBanner key={banner.id} banner={banner} flip={i % 2 === 1} />),

    new_arrivals: ({ heading, body }) => arrivals.length > 0 && (
      <section className="hm-sec">
        <div className="hm-shell">
          <div className="hm-head"><div><Eyebrow>Fresh from the easel</Eyebrow><Title text={heading || "New Arrivals"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div><Cta href="/shop?sort=newest" tone="pill">See Everything New</Cta></div>
          <Cards artworks={arrivals} label="New arrivals" />
          <Rise className="mt-8 text-center"><Cta href="/shop">Explore More Artworks</Cta></Rise>
        </div>
      </section>
    ),

    categories: ({ heading, body }) => categories.length > 0 && (
      <section className="hm-sec hm-panel">
        <div className="hm-shell">
          <Shelf label="Categories" heading={<div><Title text={heading || "Shop by Category"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div>} action={<Cta href="/categories" tone="pill">All Categories</Cta>}>
            {categories.slice(0, 8).map((c, i) => (
              <Rise key={c.id} delay={i * 0.05} className="w-[31vw] max-w-36 sm:w-36 xl:max-w-none xl:flex-[1_1_0]">
                <Link href={`/categories/${c.slug}`} className="group block text-center">
                  <span className="hm-arch relative block aspect-[4/5] overflow-hidden border-4 border-[#fdf8f1] bg-linen shadow-[0_0_0_1px_#dfb981,0_16px_26px_-18px_rgb(74_48_18/0.6)]">{c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="(min-width: 1280px) 11vw, 32vw" className="hm-zoom object-cover object-[50%_30%] transition-transform duration-1000 ease-soft" />}</span>
                  <span className="mt-3 block text-[0.9375rem] font-semibold leading-tight group-hover:text-brass">{c.name}</span>
                  <span className="mt-1 block text-[0.8125rem] text-umber">{counts[c.id] ?? 0} {counts[c.id] === 1 ? "work" : "works"}</span>
                </Link>
              </Rise>
            ))}
          </Shelf>
        </div>
      </section>
    ),

    steps: () => (
      <section className="hm-sec">
        <Stroke className="-left-32 bottom-0 w-80 opacity-30" />
        <div className="hm-shell relative">
          <div className="hm-head"><div><Eyebrow>Custom orders</Eyebrow><Title text="How Your Painting *Comes Alive*" /></div><Cta href="/custom-art" tone="pill">See How It Works</Cta></div>
          <Group as="ol" className="relative grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {commissionSteps.map((step, i) => {
              const Icon = stepIcons[i]!;
              return (
                <Item key={step.title} className="hm-box flex gap-4 p-4 sm:p-5 lg:flex-col lg:p-6">
                  <span className="flex items-center justify-between lg:w-full"><span className="hm-coin"><Icon className="size-6" strokeWidth={1.5} aria-hidden /></span><span aria-hidden className="hm-script text-[2.6rem] max-lg:hidden">{i + 1}</span></span>
                  <span><h3 className="text-xl">{step.title}</h3><span className="mt-1.5 block text-[0.9375rem] text-umber">{step.short}</span></span>
                </Item>
              );
            })}
          </Group>
        </div>
      </section>
    ),

    offers: ({ heading, body }) => onOffer.length > 0 && (
      <section className="hm-sec">
        <div className="hm-shell">
          <div className="hm-head"><div><Eyebrow>Lower prices for now</Eyebrow><Title text={heading || "Special Offers"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div><Cta href="/offers" tone="pill">View All Offers</Cta></div>
          <Cards artworks={onOffer} label="Special offers" />
        </div>
      </section>
    ),

    popular: () => taken.length > 0 && (
      <section className="hm-sec">
        <div className="hm-shell">
          <div className="hm-head"><div><Eyebrow>Popular pieces</Eyebrow><Title text="Already Taken *to Heart*" /><p className="mt-2.5 max-w-[56ch] text-umber">Other people have reserved or bought these. The artist can paint something in the same spirit for you.</p></div><Cta href="/custom-art" tone="pill">Ask for Something Similar</Cta></div>
          <Cards artworks={taken} label="Popular pieces" />
        </div>
      </section>
    ),

    artist: ({ heading, body }) => (
      <section className="hm-sec hm-panel overflow-hidden">
        <Stroke rotate={-18} className="-right-24 top-4 w-[30rem] opacity-40" />
        <div className="hm-shell relative grid items-center gap-8 md:grid-cols-2 lg:gap-16">
          <div className="relative">
            <Unveil className="hm-arch mx-auto aspect-[5/5.2] w-full max-w-md border-[6px] border-[#fdf8f1] shadow-[0_0_0_1px_#dfb981,0_30px_44px_-30px_rgb(74_48_18/0.8)] lg:max-w-lg">
              <Image src={artist?.url ?? "/home/studio.webp"} alt={artist?.alt ?? ""} fill sizes="(min-width: 768px) 45vw, 92vw" quality={85} className="object-cover object-[60%_50%]" />
            </Unveil>
          </div>
          <div>
            <Eyebrow>The person behind the paint</Eyebrow>
            <Title text={heading || "Meet the Artist"} />
            <Rise delay={0.1}>
              <p className="mt-4 max-w-[50ch] text-[1.0625rem] leading-relaxed text-umber">{body || "There is no production line here. One artist paints every picture, from the first pencil line to the last coat of varnish, and she is the person who answers your message."}</p>
              <div className="mt-6 flex flex-wrap gap-3"><Cta href="/about">Read Her Story</Cta><Cta href="/contact" tone="line" icon={<MessageCircle className="size-4" strokeWidth={1.7} aria-hidden />}>Ask a Question</Cta></div>
            </Rise>
          </div>
        </div>
      </section>
    ),

    gallery: ({ heading, body }) => studio.length > 0 && (
      <section className="hm-sec">
        <div className="hm-shell">
          <div className="hm-head"><div><Title text={heading || "Inside the Studio"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div><Cta href="/gallery" tone="pill">Visit the Gallery</Cta></div>
          <Group className="grid grid-cols-2 gap-3 sm:gap-4 lg:h-[32rem] lg:grid-cols-4 lg:grid-rows-2">
            {studio.map((g, i) => (
              <Item key={g.id} className={i === 0 ? "col-span-2 lg:row-span-2" : studio.length % 2 === 0 && i === studio.length - 1 ? "max-lg:col-span-2" : ""}>
                <Link href="/gallery" className={`hm-tile lg:!aspect-auto lg:h-full ${i === 0 ? "aspect-[3/2]" : "aspect-square"}`}>
                  <Image src={g.url} alt={g.alt} fill sizes={i === 0 ? "(min-width: 1024px) 48vw, 92vw" : "(min-width: 1024px) 24vw, 46vw"} className="object-cover" />
                  <span className="hm-tile-label !text-sm">{g.caption}</span>
                </Link>
              </Item>
            ))}
          </Group>
        </div>
      </section>
    ),

    closeup: ({ heading, body }) => closeUp && (
      <section className="hm-shell py-5 lg:py-7">
        <div className="hm-box grid overflow-hidden md:grid-cols-2">
          <Drift by={26} className="min-h-[17rem] md:min-h-[24rem]"><Image src={closeUp.images[2]!.url} alt={`Close-up of ${closeUp.title}`} fill quality={85} sizes="(min-width: 768px) 46vw, 92vw" className="object-cover" /></Drift>
          <div className="flex flex-col items-start justify-center p-6 sm:p-10 lg:p-14">
            <Eyebrow>Every brush mark</Eyebrow>
            <Title text={heading || "Come Closer"} />
            <Rise delay={0.1}><p className="mt-3.5 max-w-[46ch] text-umber">{body || `Artwork pages have close-up photographs, so you can see the paint before you ask about it. This is a detail from ${closeUp.title}.`}</p><Cta href={`/artwork/${closeUp.slug}`} className="mt-6">See the Whole Painting</Cta></Rise>
          </div>
        </div>
      </section>
    ),

    services: ({ heading, body }) => (
      <section className="hm-sec">
        <div className="hm-shell">
          <div className="hm-head"><div><Title text={heading || "What the Studio *Can Do*"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div></div>
          <Group className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {services.map(([Icon, href, name, text]) => (
              <Item key={href}>
                <Link href={href} className="hm-box group flex h-full flex-col items-start gap-4 p-4 transition-[transform,border-color] duration-500 ease-soft hover:-translate-y-1.5 hover:border-[#d3a55e] sm:p-6">
                  <span className="hm-coin transition-colors duration-500 group-hover:bg-wall group-hover:text-white"><Icon className="size-6" strokeWidth={1.5} aria-hidden /></span>
                  <span><h3 className="text-[1.125rem] leading-tight sm:text-xl">{name}</h3><span className="mt-1.5 block text-sm text-umber">{text}</span></span>
                </Link>
              </Item>
            ))}
          </Group>
        </div>
      </section>
    ),

    faq: () => questions.length > 0 && (
      <section className="hm-sec hm-panel">
        <div className="hm-shell grid gap-6 lg:grid-cols-[1fr_1.7fr] lg:gap-14">
          <div><Eyebrow>Good to know</Eyebrow><Title text="Questions *and Answers*" /><Rise delay={0.1}><p className="mt-3 max-w-[38ch] text-umber">How ordering, delivery and custom work go, in a few plain sentences.</p><Cta href="/faq" tone="pill" className="mt-5">All Questions</Cta></Rise></div>
          <Rise className="hm-faq"><Accordion items={questions} name="home-faq" /></Rise>
        </div>
      </section>
    ),

    social: ({ heading, body }) => tiles.length >= 3 && (
      <section className="hm-sec">
        <div className="hm-shell">
          <div className="hm-head">
            <div><Title text={heading || "Up Close *and Personal*"} />{body && <p className="mt-2 max-w-[56ch] text-umber">{body}</p>}</div>
            {social.length > 0 && <ul className="flex flex-wrap gap-2.5">{social.map(({ href, label, Icon }) => <li key={label}><CtaOut href={href} tone="pill" icon={<Icon className="size-4.5" />}>{label}</CtaOut></li>)}</ul>}
          </div>
          <Group className="grid grid-cols-3 gap-2 sm:gap-4 lg:grid-cols-6">
            {tiles.slice(0, tiles.length < 6 ? 3 : 6).map((a) => <Item key={a.id}><Link href={`/artwork/${a.slug}`} aria-label={a.title} className="hm-tile aspect-square after:!hidden"><Image src={a.images[1]!.url} alt="" fill sizes="(min-width: 1024px) 15vw, 31vw" className="object-cover" /></Link></Item>)}
          </Group>
        </div>
      </section>
    ),

    contact: ({ heading, body }) => (
      <section className="hm-sec overflow-hidden">
        <Stroke tone="green" rotate={-38} className="-left-44 bottom-0 w-96 opacity-90 max-lg:hidden" />
        <div className="hm-shell relative grid items-center gap-7 lg:grid-cols-[1fr_1.25fr] lg:gap-14">
          <div>
            <Eyebrow>Say hello</Eyebrow>
            <Title text={heading || "Let’s Talk *About Art*"} />
            <Rise delay={0.1}>
              <p className="mt-3.5 max-w-[42ch] text-[1.0625rem] text-umber">{body || "Ask about framing, delivery, how a colour looks in daylight, or whether a piece would suit your room."}</p>
              <ul className="mt-5 grid gap-3">
                {contact.email && <li><a href={`mailto:${contact.email}`} className="inline-flex min-h-11 items-center gap-3 break-all font-medium hover:text-brass"><span className="hm-coin !size-11"><Mail className="size-5" strokeWidth={1.5} aria-hidden /></span>{contact.email}</a></li>}
                {contact.location && <li className="flex items-center gap-3 font-medium"><span className="hm-coin !size-11"><MapPin className="size-5" strokeWidth={1.5} aria-hidden /></span>{contact.location}</li>}
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {contact.whatsapp && <CtaOut href={whatsappLink(contact.whatsapp, generalEnquiryMessage)} icon={<WhatsAppIcon className="size-5" />}>Message on WhatsApp</CtaOut>}
                {social.map(({ href, label, Icon }) => <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="hm-round"><Icon className="size-5" /></a>)}
              </div>
            </Rise>
          </div>
          <Rise delay={0.1}><div className="hm-box !bg-[#fffaf3] p-5 sm:p-8"><ContactForm /></div></Rise>
        </div>
      </section>
    ),
  };

  const proof = wall.length > 0 && total > 0 && (
    <Link href="/shop" className="group inline-flex items-center gap-4">
      <span className="flex -space-x-3">{wall.map((a) => <span key={a.id} className="relative size-10 overflow-hidden rounded-full border-2 border-[#fbf4ec] bg-linen"><Image src={a.images[0]!.url} alt="" fill sizes="40px" className="object-cover" /></span>)}</span>
      <span className="leading-tight"><span className="block text-sm font-semibold">{total} {total === 1 ? "artwork" : "artworks"} to explore</span><span className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem] text-brass">Straight from the studio<Swash className="!h-3" /></span></span>
    </Link>
  );

  return (
    <>
      <Hero artworks={wall} heading={hero?.heading || title} text={hero?.body || intro} action={hero?.ctaLabel ? { label: hero.ctaLabel, href: hero.ctaHref || "/shop" } : shop} proof={proof}
        picture={hero && (hero.image ?? hero.mobileImage) ? <BannerImage banner={hero} priority className="size-full object-cover" /> : undefined} />
      <Trust />
      {arrange(sections).map((section) => <Fragment key={section.key}>{render[section.key](section)}</Fragment>)}
    </>
  );
}
