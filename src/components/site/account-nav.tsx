"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Brush, Heart, LayoutDashboard, MapPin, Package } from "lucide-react";

const links = [["/account", "Overview", LayoutDashboard], ["/account/orders", "Orders", Package], ["/account/requests", "Custom requests", Brush], ["/wishlist", "Wishlist", Heart], ["/account/notifications", "Updates", Bell], ["/account/addresses", "Addresses", MapPin]] as const;

/** A side menu on large screens, a row that scrolls sideways on phones. */
export function AccountNav({ unread }: { unread: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="no-scrollbar min-w-0 overflow-x-auto max-lg:-mx-[clamp(1.125rem,5.2vw,5rem)] max-lg:px-[clamp(1.125rem,5.2vw,5rem)] lg:panel lg:overflow-visible lg:p-2.5">
      <ul className="flex gap-2 max-lg:pb-1 lg:grid lg:gap-0.5">
        {links.map(([href, label, Icon]) => (
          <li key={href}>
            <Link href={href} aria-current={pathname === href ? "page" : undefined} className="flex min-h-11 items-center gap-3 whitespace-nowrap rounded-xl px-4 text-[0.9375rem] font-medium transition-colors aria-[current=page]:bg-wall aria-[current=page]:text-white max-lg:border max-lg:border-line max-lg:bg-card max-lg:aria-[current=page]:border-wall lg:px-3.5 lg:not-aria-[current=page]:hover:bg-linen">
              <Icon className="size-4.5" strokeWidth={1.7} aria-hidden />{label}
              {href === "/account/notifications" && unread > 0 && <span className="ml-auto rounded-full bg-glow px-2 text-xs font-bold leading-5 text-wall-deep">{unread}<span className="sr-only"> new</span></span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
