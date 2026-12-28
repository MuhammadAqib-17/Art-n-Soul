"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** A heading with arrows, over a row that swipes on touch screens. */
export function Shelf({ heading, action, label, children, className }: { heading: ReactNode; action?: ReactNode; label: string; children: ReactNode; className?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const read = () => setEnds({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    const watch = new ResizeObserver(read);
    watch.observe(el);
    el.addEventListener("scroll", read, { passive: true });
    return () => { watch.disconnect(); el.removeEventListener("scroll", read); };
  }, []);
  const move = (by: 1 | -1) => track.current?.scrollBy({ left: by * track.current.clientWidth * 0.8, behavior: "smooth" });
  const round = "hm-round";
  return (
    <>
      <div className="hm-head">
        {heading}
        <div className="flex items-center gap-2.5">
          {!(ends.start && ends.end) && (
            <div className="flex gap-2 max-sm:hidden">
              <button type="button" onClick={() => move(-1)} disabled={ends.start} aria-label={`Previous, ${label}`} className={round}><ChevronLeft className="size-4.5" strokeWidth={1.8} /></button>
              <button type="button" onClick={() => move(1)} disabled={ends.end} aria-label={`Next, ${label}`} className={round}><ChevronRight className="size-4.5" strokeWidth={1.8} /></button>
            </div>
          )}
          {action}
        </div>
      </div>
      <div ref={track} role="region" aria-label={label} tabIndex={0} className={clsx("hm-track no-scrollbar", className)}>{children}</div>
    </>
  );
}
