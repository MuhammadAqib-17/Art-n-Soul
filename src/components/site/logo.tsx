import Image from "next/image";
import Link from "next/link";
import { useId } from "react";
import clsx from "clsx";
import { brand } from "@/config/brand";

/** The configured brand beside a small gilded leaf. Set NEXT_PUBLIC_LOGO_URL to use an image. `light` is for dark backgrounds. */
export function Logo({ href = "/", light = false, small = false, className }: { href?: string; light?: boolean; small?: boolean; className?: string }) {
  // A page can hold two logos, and a gradient inside a hidden one paints nothing.
  const gilt = `leaf${useId().replace(/\W/g, "")}`;
  return (
    <Link href={href} aria-label={brand.logoUrl ? `${brand.name}, home` : undefined} className={clsx("inline-flex min-h-11 min-w-0 items-center gap-2.5", className)}>
      {brand.logoUrl ? <Image src={brand.logoUrl} alt="" width={180} height={48} className="h-9 w-auto object-contain" unoptimized={brand.logoUrl.endsWith(".svg")} /> : (
        <>
          <svg viewBox="0 0 40 36" className={clsx("shrink-0", small ? "w-7" : "w-8 sm:w-9")} aria-hidden>
            <defs><linearGradient id={gilt} x1="0" y1="1" x2="1" y2="0"><stop stopColor="#a56a17" /><stop offset=".6" stopColor="#dda544" /><stop offset="1" stopColor="#efc777" /></linearGradient></defs>
            <path fill={`url(#${gilt})`} d="M12 21C13 10 24 3 38 1c-1 12-9 20-21 22 5-5 10-10 15-16C25 12 18 17 12 21ZM1 34c0-8 5-13 13-14 1 8-3 13-9 13 3-3 5-5 7-9-4 3-7 6-11 10ZM15 27c5-4 11-4 16 0-5 5-11 5-16 0Z" />
          </svg>
          <span className="min-w-0 leading-none">
            <span className={clsx("block truncate font-display font-semibold tracking-[-0.03em]", small ? "text-[1.1875rem]" : "text-[1.3rem] sm:text-[1.5rem]")}>{brand.name}</span>
            {brand.tagline && !small && <span className={clsx("mt-1 block truncate text-[0.5625rem] uppercase tracking-[0.16em] max-sm:hidden", light ? "text-[#e6c88f]" : "text-brass")}>{brand.tagline}</span>}
            <span className="sr-only">, home</span>
          </span>
        </>
      )}
    </Link>
  );
}
