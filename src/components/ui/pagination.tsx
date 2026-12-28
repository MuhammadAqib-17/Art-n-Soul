import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const cell = "grid size-11 place-items-center rounded-full border transition-colors duration-300";
  const quiet = "border-gilt bg-white/40 hover:border-wall hover:bg-wall hover:text-white";
  return (
    <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-1.5 sm:gap-2">
      {page > 1 && <Link href={href(page - 1)} aria-label="Previous page" className={clsx(cell, quiet)}><ChevronLeft className="size-5" /></Link>}
      {numbers.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5 sm:gap-2">
          {i > 0 && n - numbers[i - 1]! > 1 && <span className="text-umber">…</span>}
          <Link href={href(n)} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} className={clsx(cell, "text-[0.9375rem] font-medium tabular-nums", n === page ? "border-wall bg-wall text-white" : quiet)}>{n}</Link>
        </span>
      ))}
      {page < pages && <Link href={href(page + 1)} aria-label="Next page" className={clsx(cell, quiet)}><ChevronRight className="size-5" /></Link>}
    </nav>
  );
}
