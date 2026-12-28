"use client";

import Image from "next/image";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ArtImage } from "@/services/catalogue";
import { Sheet } from "../ui/sheet";

export function GalleryViewer({ images, title }: { images: ArtImage[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const swipe = useRef<number | null>(null);
  const image = images[index];
  const count = images.length;
  const go = useCallback((step: number) => { setIndex((i) => (i + step + count) % count); setZoomed(false); }, [count]);

  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "ArrowRight") go(1); if (event.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, go]);

  if (!image) return <div className="panel grid aspect-[4/3] place-items-center text-umber">No photographs yet</div>;

  const swipeHandlers = count > 1 ? {
    onTouchStart: (e: React.TouchEvent) => { swipe.current = e.touches.length === 1 ? e.touches[0]!.clientX : null; },
    onTouchEnd: (e: React.TouchEvent) => { const d = swipe.current === null ? 0 : e.changedTouches[0]!.clientX - swipe.current; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); swipe.current = null; },
  } : {};
  const arrow = "grid size-12 place-items-center rounded-full transition-colors hover:bg-white/12";

  return (
    <div className="grid gap-3.5 lg:grid-cols-[5rem_1fr]">
      <div className="relative lg:order-2" {...swipeHandlers}>
        {/* Moving the pointer over the picture magnifies the part underneath it. */}
        <button type="button" onClick={() => setFull(true)} aria-label={`Open ${title} full screen`}
          onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const box = e.currentTarget.getBoundingClientRect(); setOrigin(`${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`); }}
          className="group relative block h-[clamp(20rem,84vw,34rem)] w-full cursor-zoom-in overflow-hidden rounded-2xl border border-[#ead3b1] bg-[radial-gradient(ellipse_at_50%_30%,#fbf1e4,#ecdac5)] shadow-lift lg:h-[min(42rem,calc(100svh-9rem))]">
          <span key={image.url} className="absolute inset-[7%] animate-[lamp-on_0.6s_var(--ease-soft)]">
            <Image src={image.url} alt={image.alt} fill sizes="(min-width: 1024px) 55vw, 100vw" quality={85} preload={index === 0} className="object-contain drop-shadow-[0_14px_18px_rgb(30_24_14/0.35)] transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.9]" style={{ transformOrigin: origin }} />
          </span>
          <span aria-hidden className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full border border-gilt bg-card/95 shadow-lift transition-colors duration-300 group-hover:bg-wall group-hover:text-white"><Maximize2 className="size-4.5" strokeWidth={1.6} /></span>
        </button>
        {count > 1 && (
          <div className="pointer-events-none absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between max-lg:hidden">
            {([[-1, "Previous picture", ChevronLeft], [1, "Next picture", ChevronRight]] as const).map(([by, label, Icon]) => <button key={by} type="button" onClick={() => go(by)} aria-label={label} className="pointer-events-auto grid size-11 place-items-center rounded-full border border-gilt bg-card/95 shadow-lift transition-colors duration-300 hover:bg-wall hover:text-white"><Icon className="size-5" /></button>)}
          </div>
        )}
        <p className="sr-only" aria-live="polite">Photograph {index + 1} of {count}</p>
      </div>
      {count > 1 && (
        <ul className="no-scrollbar flex gap-2.5 overflow-x-auto p-1 lg:flex-col">
          {images.map((item, i) => (
            <li key={item.url} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={`Show photograph ${i + 1} of ${count}`} aria-current={i === index} className={clsx("relative block size-18 overflow-hidden rounded-xl bg-linen transition-opacity", i === index ? "outline-2 outline-offset-2 outline-brass" : "opacity-65 hover:opacity-100")}>
                <Image src={item.url} alt="" fill sizes="72px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={full} onClose={() => { setFull(false); setZoomed(false); }} side="full" label={`${title}, full screen`} className="flex flex-col bg-[#0a1a13] text-paper">
        <div className="on-wall flex items-center justify-between px-3 py-2 sm:px-5">
          <p className="pl-2 text-sm tabular-nums text-paper/75">{index + 1} / {count}</p>
          <div className="flex">
            <button type="button" onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? "Zoom out" : "Zoom in"} className={arrow}>{zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}</button>
            <button type="button" onClick={() => setFull(false)} aria-label="Close" className={arrow}><X className="size-5.5" /></button>
          </div>
        </div>
        <div className={clsx("min-h-0 flex-1", zoomed ? "overflow-auto" : "overflow-hidden")} {...(zoomed ? {} : swipeHandlers)}>
          <div className={clsx("relative", zoomed ? "h-[220%] w-[220%] sm:h-[190%] sm:w-[190%]" : "size-full")}>
            {full && <Image key={image.url} src={image.url} alt={image.alt} fill sizes={zoomed ? "200vw" : "100vw"} quality={85} onClick={() => setZoomed((z) => !z)} className={clsx("animate-[lamp-on_0.5s_var(--ease-soft)] object-contain p-2 sm:p-6", zoomed ? "cursor-zoom-out" : "cursor-zoom-in")} />}
          </div>
        </div>
        {count > 1 && (
          <div className="on-wall flex justify-center gap-4 py-2">
            <button type="button" onClick={() => go(-1)} aria-label="Previous photograph" className={arrow}><ChevronLeft className="size-6" /></button>
            <button type="button" onClick={() => go(1)} aria-label="Next photograph" className={arrow}><ChevronRight className="size-6" /></button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
