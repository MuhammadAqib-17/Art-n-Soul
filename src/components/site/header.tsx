"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Brush, ChevronDown, ChevronLeft, ChevronRight, Heart, LayoutDashboard, LogOut, Menu, Package, Search, Sparkles, Tag, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { SiteSettings } from "@/services/settings";
import { logout } from "@/services/actions/auth";
import { WishlistCount } from "../shop/wishlist";
import { btn } from "../ui/cta";
import { Sheet } from "../ui/sheet";
import { Logo } from "./logo";
import { SearchSheet } from "./search";
import { socialLinks } from "./social-icons";

export type Shelf = { slug: string; name: string; imageUrl: string | null; count: number };
export type Notice = { text: string; href: string };
export type Visitor = { name: string; isStaff: boolean } | null;
type Props = { notices: Notice[]; contact: SiteSettings["contact"]; categories: Shelf[]; collections: Shelf[]; visitor: Visitor };

const icon = "relative grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-300 hover:bg-linen hover:text-brass";
const links = [{ href: "/about", label: "About" }, { href: "/contact", label: "Contact" }];
const quick = [{ href: "/shop", label: "All artwork" }, { href: "/shop?sort=newest", label: "New arrivals" }, { href: "/shop?sort=featured", label: "Featured" }, { href: "/offers", label: "Offers" }, { href: "/categories", label: "All categories" }];
const more = [{ href: "/offers", label: "Offers" }, { href: "/categories", label: "Categories" }, { href: "/gallery", label: "Studio gallery" }, { href: "/services", label: "Services" }, { href: "/faq", label: "Questions" }, { href: "/track", label: "Track an order" }];
const accountLinks = [{ href: "/account", label: "My account" }, { href: "/account/orders", label: "Orders" }, { href: "/account/requests", label: "Custom requests" }, { href: "/account/notifications", label: "Updates" }, { href: "/wishlist", label: "Wishlist" }];
const within = (pathname: string, ...bases: string[]) => bases.some((base) => pathname === base || pathname.startsWith(`${base}/`));

function NoticeBar({ notices }: { notices: Notice[] }) {
  const [at, setAt] = useState(0);
  const notice = notices[at];
  if (!notice) return null;
  const many = notices.length > 1, go = (by: number) => setAt((at + by + notices.length) % notices.length);
  const arrow = "grid size-10 shrink-0 place-items-center opacity-80 transition-opacity hover:opacity-100";
  const words = <span key={at} className="hm-notice inline-flex items-center gap-2"><Sparkles className="size-3.5 shrink-0 text-glow max-sm:hidden" aria-hidden />{notice.text}{notice.href && <ArrowRight className="hm-arrow size-3.5 shrink-0" aria-hidden />}</span>;
  return (
    <div className="on-wall relative z-41 bg-wall-deep text-paper print:hidden">
      <div className="hm-shell flex min-h-10 items-center justify-between text-xs leading-snug sm:text-[0.8125rem]">
        {many && <button type="button" onClick={() => go(-1)} aria-label="Previous announcement" className={clsx(arrow, "-ml-3")}><ChevronLeft className="size-4" /></button>}
        <div className="flex-1 text-center" aria-live="polite">{notice.href ? <Link href={notice.href} className="group inline-flex min-h-10 items-center py-1.5">{words}</Link> : <p className="py-1.5">{words}</p>}</div>
        {many && <button type="button" onClick={() => go(1)} aria-label="Next announcement" className={clsx(arrow, "-mr-3")}><ChevronRight className="size-4" /></button>}
      </div>
    </div>
  );
}

export function Header({ notices, contact, categories, collections, visitor }: Props) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false), [drawer, setDrawer] = useState(false), [search, setSearch] = useState(false);
  useEffect(() => {
    const read = () => setScrolled(window.scrollY > 40);
    // The usual shortcut for search, unless somebody is typing.
    const key = (e: KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input, textarea, select, dialog")) { e.preventDefault(); setSearch(true); } };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("scroll", read); window.removeEventListener("keydown", key); };
  }, []);
  const social = socialLinks(contact);
  const groups = [{ label: "Shop", href: "/shop", base: "/categories", all: "All artwork", items: categories }, { label: "Collections", href: "/collections", base: "/collections", all: "All collections", items: collections }];

  return (
    <>
      <NoticeBar notices={notices} />
      <header className={clsx("hm-bar sticky top-0 z-40 print:hidden", scrolled && "hm-bar-on")}>
        <div className="hm-shell flex h-16 items-center justify-between gap-3 lg:h-[4.5rem]">
          <Logo eager />
          <nav aria-label="Main" className="hidden items-center gap-5 lg:flex xl:gap-7">
            <Menubox id="shop-menu" label="Shop" href="/shop" active={within(pathname, "/shop", "/categories", "/artwork", "/offers")} wide={categories.length > 0}>
              {categories.length > 0 && <Tiles base="/categories" items={categories} />}
              <ul className={clsx("grid content-start", categories.length > 0 && "border-l border-line pl-4")}>
                {quick.map((q) => <li key={q.href}><Link href={q.href} className="flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-[0.9375rem] font-medium transition-colors hover:bg-linen hover:text-brass">{q.label === "Offers" && <Tag className="size-3.5 text-brass" aria-hidden />}{q.label}</Link></li>)}
              </ul>
            </Menubox>
            {collections.length > 0 ? (
              <Menubox id="collections-menu" label="Collections" href="/collections" active={within(pathname, "/collections")}>
                <Tiles base="/collections" items={collections} />
                <Link href="/collections" className="mt-1 flex min-h-11 items-center gap-2 border-t border-line px-2 pt-1 text-sm font-semibold text-brass underline-offset-4 hover:underline">All collections<ArrowRight className="size-3.5" aria-hidden /></Link>
              </Menubox>
            ) : <Link href="/collections" className="hm-nav">Collections</Link>}
            {links.map((l) => <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined} className="hm-nav">{l.label}</Link>)}
            <Link href="/custom-art" aria-current={pathname === "/custom-art" ? "page" : undefined} className={btn("pill", "!min-h-10 aria-[current=page]:!border-wall")}><Brush className="size-4 text-brass" strokeWidth={1.7} aria-hidden />Custom Artwork</Link>
          </nav>
          <div className="flex shrink-0 items-center">
            <button type="button" onClick={() => setSearch(true)} aria-label="Search" aria-haspopup="dialog" className={icon}><Search className="size-5" strokeWidth={1.7} /></button>
            <Link href="/wishlist" aria-label="Wishlist" className={icon}><Heart className="size-5" strokeWidth={1.7} /><WishlistCount /></Link>
            <Link href="/track" aria-label="Track an order" className={clsx(icon, "max-xl:!hidden")}><Package className="size-5" strokeWidth={1.7} /></Link>
            {visitor ? (
              <div className="max-lg:hidden">
                <Menubox id="account-menu" label={visitor.name.split(" ")[0] || "Account"} align="right" trigger>
                  <p className="border-b border-line px-2.5 pb-2.5 pt-1 text-sm text-umber">Signed in as <span className="block truncate font-semibold text-ink">{visitor.name || "customer"}</span></p>
                  <ul className="py-1.5">
                    {visitor.isStaff && <li><Link href="/admin" className="flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-[0.9375rem] font-semibold text-brass hover:bg-linen"><LayoutDashboard className="size-4" aria-hidden />Dashboard</Link></li>}
                    {accountLinks.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-10 items-center rounded-lg px-2.5 text-[0.9375rem] transition-colors hover:bg-linen">{l.label}</Link></li>)}
                  </ul>
                  <form action={logout} className="border-t border-line pt-1.5"><button type="submit" className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-[0.9375rem] transition-colors hover:bg-linen"><LogOut className="size-4" aria-hidden />Sign out</button></form>
                </Menubox>
              </div>
            ) : <Link href="/login" className={btn("green", "ml-2 !min-h-11 !px-5 max-lg:!hidden")}>Sign In</Link>}
            <button type="button" onClick={() => setDrawer(true)} aria-label="Open menu" aria-haspopup="dialog" className={clsx(icon, "-mr-2.5 lg:hidden")}><Menu className="size-6" strokeWidth={1.7} /></button>
          </div>
        </div>
      </header>

      <SearchSheet open={search} onClose={() => setSearch(false)} categories={categories} />
      <Sheet open={drawer} onClose={() => setDrawer(false)} side="right" label="Menu" className="hm-drawer flex flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line px-5">
          <span className="min-w-0" onClick={() => setDrawer(false)}><Logo /></span>
          <button type="button" onClick={() => setDrawer(false)} aria-label="Close menu" className={clsx(icon, "-mr-2.5")}><X className="size-5.5" strokeWidth={1.7} /></button>
        </div>
        <nav aria-label="Mobile" className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-5 pb-6 pt-3" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setDrawer(false); }}>
          <button type="button" onClick={() => { setDrawer(false); setSearch(true); }} className="field hm-in flex shrink-0 items-center gap-3 text-left text-umber"><Search className="size-4.5" aria-hidden />Search artwork</button>
          <ul className="mt-2">
            {groups.map((g, i) => (
              <li key={g.label} className="hm-in border-b border-line" style={{ "--i": i + 1 } as CSSProperties}>
                <details className="group" name="drawer">
                  <summary className="hm-drawer-link list-none justify-between [&::-webkit-details-marker]:hidden">{g.label}<ChevronDown className="size-5 text-brass transition-transform duration-300 group-open:rotate-180" aria-hidden /></summary>
                  <ul className="grid gap-0.5 pb-3">
                    <li><Link href={g.href} className="flex min-h-11 items-center justify-between rounded-lg px-2 font-semibold text-brass">{g.all}<ArrowRight className="size-4" aria-hidden /></Link></li>
                    {g.items.map((c) => <li key={c.slug}><Link href={`${g.base}/${c.slug}`} className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-linen"><span className="relative size-9 shrink-0 overflow-hidden rounded-md bg-linen">{drawer && c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="36px" className="object-cover" />}</span>{c.name}</Link></li>)}
                  </ul>
                </details>
              </li>
            ))}
            {[{ href: "/custom-art", label: "Custom Artwork" }, ...links].map((l, i) => <li key={l.href} className="hm-in border-b border-line" style={{ "--i": i + 3 } as CSSProperties}><Link href={l.href} aria-current={pathname === l.href ? "page" : undefined} className="hm-drawer-link aria-[current=page]:text-brass">{l.label}</Link></li>)}
          </ul>
          <ul className="mt-3 grid grid-cols-2 gap-x-4">{more.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-11 items-center text-[0.9375rem] text-umber">{l.label}</Link></li>)}</ul>
          {contact.whatsapp || social.length ? <ul className="mt-5 flex justify-center gap-3">{social.map(({ href, label, Icon }) => <li key={label}><a href={href} target="_blank" rel="noreferrer" aria-label={label} className="hm-round"><Icon className="size-5" /></a></li>)}</ul> : null}
        </nav>
        <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-line bg-linen/60 p-4" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setDrawer(false); }}>
          <Link href="/wishlist" className={btn("line", "!px-3")}><Heart className="size-4" aria-hidden />Wishlist</Link>
          <Link href={visitor ? "/account" : "/login"} className={btn("green", "!px-3")}><UserRound className="size-4" aria-hidden />{visitor ? "My Account" : "Sign In"}</Link>
        </div>
      </Sheet>
    </>
  );
}

function Tiles({ base, items }: { base: string; items: Shelf[] }) {
  return (
    <ul className="grid grid-cols-2 content-start gap-1">
      {items.slice(0, 8).map((c) => (
        <li key={c.slug}>
          <Link href={`${base}/${c.slug}`} className="group flex min-h-14 items-center gap-3 rounded-lg p-1.5 pr-3 leading-tight transition-colors hover:bg-linen">
            <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-linen">{c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="44px" className="object-cover transition-transform duration-500 group-hover:scale-110" />}</span>
            <span className="text-[0.9375rem] font-medium">{c.name}<span className="mt-0.5 block text-xs font-normal text-umber">{c.count} {c.count === 1 ? "work" : "works"}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A panel under a menu word. Opens on hover for a mouse, and with the button for touch and keyboard. */
function Menubox({ id, label, href, active, wide = false, align = "left", trigger = false, children }: { id: string; label: string; href?: string; active?: boolean; wide?: boolean; align?: "left" | "right"; trigger?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false), [seen, setSeen] = useState(false);
  const ref = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (value: boolean) => { if (value) setSeen(true); setOpen(value); };
  const hover = (value: boolean) => { clearTimeout(timer.current); timer.current = setTimeout(() => show(value), value ? 60 : 180); };
  const press = () => { clearTimeout(timer.current); show(!open); };
  const chevron = <ChevronDown className={clsx("size-3.5 transition-transform duration-300", open && "rotate-180")} strokeWidth={2} aria-hidden />;
  return (
    <div ref={ref} className="relative flex items-center"
      onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)} onPointerLeave={(e) => e.pointerType === "mouse" && hover(false)}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); ref.current?.querySelector("button")?.focus(); } }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      {trigger ? (
        <button type="button" aria-expanded={open} aria-controls={id} aria-label={`Account menu, ${label}`} onClick={press} className={btn("pill", "ml-2 !min-h-11 !px-3.5")}><UserRound className="size-4" aria-hidden /><span className="max-w-24 truncate">{label}</span>{chevron}</button>
      ) : (
        <>
          <Link href={href!} aria-current={active ? "page" : undefined} className="hm-nav">{label}</Link>
          <button type="button" aria-expanded={open} aria-controls={id} aria-label={`${label} menu`} onClick={press} className="grid h-11 w-6 place-items-center">{chevron}</button>
        </>
      )}
      <div id={id} inert={!open} data-open={open} className={clsx("hm-menu", wide && "hm-menu-wide", align === "right" && "hm-menu-right")} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>{(open || seen) && children}</div>
    </div>
  );
}
