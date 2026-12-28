"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ChevronDown, CircleUserRound, ExternalLink, Eye, LogOut, Menu, MonitorSmartphone, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { logout } from "@/services/actions/auth";
import type { AdminNotification } from "@/services/admin";
import { Sheet } from "../ui/sheet";
import { isCurrent, navGroups, type BadgeKey } from "./nav";
import { NotificationBell, useLiveUpdates } from "./notifications";
import { AppRuntime, forgetDevice, OfflineNotice } from "./pwa";
import { DashboardSearch } from "./search";

type Props = { logo: ReactNode; mark: string; name: string; email: string; isAdmin: boolean; narrow: boolean; samples: boolean; badges: Record<BadgeKey, number>; notifications: AdminNotification[]; unread: number; sound: boolean; children: ReactNode };
const Count = ({ n }: { n: number }) => (n > 0 ? <span className="rounded-full bg-glow px-2 text-xs font-bold leading-5 text-wall-deep">{n}<span className="sr-only"> waiting</span></span> : null);
/** This device stops receiving alerts before the session ends. */
const signOut = async () => { await forgetDevice(); await logout(); };

export function AdminShell({ logo, mark, name, email, isAdmin, narrow, samples, badges, notifications, unread, sound, children }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [rail, setRail] = useState(narrow);
  const [folded, setFolded] = useState<string[]>([]);
  const live = useLiveUpdates(sound);
  const groups = navGroups.map((g) => ({ ...g, items: g.items.filter((i) => isAdmin || !i.admin) })).filter((g) => g.items.length);
  const phoneBar = groups[0]!.items.slice(0, 3);
  const pages = groups.flatMap((g) => g.items);
  const here = groups.find((g) => g.items.some((i) => isCurrent(pathname, i.href)));
  const page = here?.items.find((i) => isCurrent(pathname, i.href));
  const side = useRef<HTMLElement>(null);
  useEffect(() => { side.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" }); }, [pathname]);
  // Remembered in a cookie, so the server draws the right width straight away.
  const toggleRail = () => setRail((was) => { document.cookie = `dashboard-rail=${was ? "0" : "1"}; path=/admin; max-age=31536000; samesite=lax`; return !was; });

  const menu = (small: boolean) => (
    <div className="on-wall flex h-full flex-col bg-linear-180 from-[#114230] to-wall-deep text-white">
      <div className={clsx("flex h-16 shrink-0 items-center border-b border-white/12", small ? "justify-center" : "px-4")}>
        {small ? <Link href="/admin" aria-label="Dashboard home" className="grid size-11 place-items-center rounded-xl bg-glow font-display text-xl font-semibold text-wall-deep">{mark}</Link> : <div className="min-w-0 pr-10 lg:pr-0">{logo}</div>}
      </div>
      <nav aria-label="Dashboard" className="no-scrollbar flex-1 overflow-y-auto px-2.5 py-3" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
        {groups.map((group) => {
          const shut = !small && folded.includes(group.title);
          return (
            <div key={group.title} className="mt-3 first:mt-0">
              {small ? <span className="mx-3 mb-2 block border-t border-white/12" aria-hidden /> : (
                <button type="button" aria-expanded={!shut} onClick={() => setFolded((f) => (shut ? f.filter((t) => t !== group.title) : [...f, group.title]))} className="flex min-h-8 w-full items-center justify-between rounded-lg px-3 text-xs font-semibold text-[#e6c88f] hover:text-white">{group.title}<ChevronDown className={clsx("size-3.5 transition-transform duration-300", shut && "-rotate-90")} aria-hidden /></button>
              )}
              {!shut && (
                <ul className="grid gap-0.5">
                  {group.items.map(({ href, label, Icon, badge }) => {
                    const active = isCurrent(pathname, href), n = badge ? badges[badge] : 0;
                    return (
                      <li key={href}>
                        <Link href={href} title={small ? label : undefined} aria-current={active ? "page" : undefined} className={clsx("relative flex min-h-10 items-center gap-3 rounded-xl text-[0.9375rem] transition-colors max-lg:min-h-11", small ? "justify-center" : "px-3", active ? "bg-[#fbf0df] font-semibold text-wall-deep" : "text-white/85 hover:bg-white/10 hover:text-white")}>
                          <Icon className={clsx("size-4.5 shrink-0", active && "text-brass")} strokeWidth={1.7} aria-hidden />
                          {small ? <><span className="sr-only">{label}</span>{n > 0 && <span className="absolute right-2 top-1.5 size-2 rounded-full bg-glow"><span className="sr-only">{n} waiting</span></span>}</> : <><span className="flex-1">{label}</span><Count n={n} /></>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-white/12 p-2.5 text-[0.9375rem]">
        <Link href="/" title={small ? "View website" : undefined} className={clsx("flex min-h-11 items-center gap-3 rounded-xl text-white/85 hover:bg-white/10 hover:text-white", small ? "justify-center" : "px-3")}><ExternalLink className="size-4.5" strokeWidth={1.7} aria-hidden /><span className={small ? "sr-only" : ""}>View website</span></Link>
        <button type="button" onClick={toggleRail} aria-pressed={small} className={clsx("flex min-h-11 w-full items-center gap-3 rounded-xl text-white/85 hover:bg-white/10 hover:text-white max-lg:hidden", small ? "justify-center" : "px-3")}>{small ? <PanelLeftOpen className="size-4.5" strokeWidth={1.7} aria-hidden /> : <PanelLeftClose className="size-4.5" strokeWidth={1.7} aria-hidden />}<span className={small ? "sr-only" : ""}>{small ? "Widen the menu" : "Narrow the menu"}</span></button>
      </div>
    </div>
  );
  return (
    <div className={clsx("min-h-dvh transition-[padding] duration-300 ease-soft", rail ? "lg:pl-18" : "lg:pl-62")}>
      <AppRuntime />
      <a href="#main" className="fixed left-4 top-3 z-50 -translate-y-20 rounded-xl bg-ink px-5 py-3 text-paper focus:translate-y-0">Skip to content</a>
      <aside ref={side} className={clsx("fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-300 ease-soft lg:block", rail ? "w-18" : "w-62")}>{menu(rail)}</aside>
      <header className="on-wall sticky top-0 z-30 flex h-15 items-center gap-1 bg-wall-deep pl-4 pr-2 text-white lg:h-16 lg:gap-3 lg:border-b lg:border-line lg:bg-paper lg:px-8 lg:text-ink">
        <span className="mr-auto min-w-0 lg:hidden">{logo}</span>
        <p className="mr-auto min-w-0 truncate text-sm text-umber max-lg:hidden">{here ? <>{here.title}<span className="mx-2 text-gilt" aria-hidden>/</span><span className="font-semibold text-ink">{page?.label}</span></> : "Dashboard"}</p>
        <DashboardSearch pages={pages} />
        <NotificationBell items={notifications} unread={unread} live={live} />
        <Account name={name} email={email} isAdmin={isAdmin} />
      </header>
      <OfflineNotice />
      {samples && <p role="note" className="flex items-start gap-2.5 border-b border-gold/40 bg-glow/20 px-4 py-2.5 text-sm sm:px-8"><Eye className="mt-0.5 size-4 shrink-0 text-brass" aria-hidden /><span>The website is showing <strong className="font-semibold">sample artwork</strong>. This dashboard always works with the real store.<span className="max-sm:hidden"> Set SHOW_MOCK_PRODUCTS=false to show the real store on the website.</span></span></p>}
      <Sheet open={open} onClose={() => setOpen(false)} side="left" label="Dashboard menu" className="relative">{menu(false)}<button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="on-wall absolute right-2 top-2.5 grid size-11 place-items-center rounded-lg text-white hover:bg-white/10"><X className="size-5" /></button></Sheet>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[96rem] px-4 pb-28 pt-5 !outline-none sm:px-6 lg:px-8 lg:pb-16 lg:pt-7">{children}</main>
      <nav aria-label="Quick links" className="on-wall fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-white/15 bg-wall-deep pb-[env(safe-area-inset-bottom)] text-white lg:hidden">
        {phoneBar.map(({ href, label, Icon, badge }) => {
          const n = badge ? badges[badge] : 0;
          return <Link key={href} href={href} aria-current={isCurrent(pathname, href) ? "page" : undefined} className="relative flex min-h-15 flex-col items-center justify-center gap-1 text-xs text-white/80 aria-[current=page]:font-semibold aria-[current=page]:text-glow"><Icon className="size-5" strokeWidth={1.6} aria-hidden />{label.replace("Custom r", "R")}{n > 0 && <span className="absolute left-1/2 top-1.5 ml-2 min-w-4.5 rounded-full bg-glow px-1 text-center text-[0.6875rem] font-semibold leading-4.5 text-ink">{n}<span className="sr-only"> waiting</span></span>}</Link>;
        })}
        <button type="button" onClick={() => setOpen(true)} aria-label="Open dashboard menu" className="flex min-h-15 flex-col items-center justify-center gap-1 text-xs text-white/80"><Menu className="size-5" strokeWidth={1.6} aria-hidden />Menu</button>
      </nav>
    </div>
  );
}

/** Who is signed in, and the few things that belong to them. */
function Account({ name, email, isAdmin }: { name: string; email: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("focusin", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("focusin", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const item = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[0.9375rem] transition-colors hover:bg-linen";
  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Your account" className="flex min-h-11 items-center gap-2 rounded-xl px-1.5 lg:hover:bg-linen">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-glow font-display text-base font-semibold text-wall-deep lg:bg-wall lg:text-white">{(name || email).charAt(0).toUpperCase()}</span><ChevronDown className={clsx("size-4 transition-transform max-sm:hidden", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="adm-menu absolute right-0 top-[calc(100%+0.5rem)] z-40 w-68 rounded-2xl border border-line bg-card p-2 text-ink shadow-panel" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
          <div className="mb-1.5 border-b border-line px-3 pb-3 pt-2"><p className="truncate font-semibold">{name || "Your account"}</p><p className="truncate text-sm text-umber" title={email}>{email}</p><p className="mt-1.5 inline-block rounded-full bg-sage px-2.5 text-xs font-semibold leading-6 text-wall">{isAdmin ? "Administrator" : "Staff"}</p></div>
          <Link href="/admin/profile" className={item}><CircleUserRound className="size-4.5 text-brass" strokeWidth={1.7} aria-hidden />My profile</Link>
          <Link href="/admin/app" className={item}><MonitorSmartphone className="size-4.5 text-brass" strokeWidth={1.7} aria-hidden />Install and alerts</Link>
          <form action={signOut} className="mt-1.5 border-t border-line pt-1.5"><button type="submit" className={`${item} text-madder`}><LogOut className="size-4.5" strokeWidth={1.7} aria-hidden />Sign out</button></form>
        </div>
      )}
    </div>
  );
}
