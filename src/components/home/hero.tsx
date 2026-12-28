"use client";

import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { Pause, PencilLine, Play } from "lucide-react";
import { m, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, useSyncExternalStore } from "react";
import { formatPrice } from "@/lib/format";
import type { ArtworkCard } from "@/services/catalogue";
import { Swash } from "@/components/ui/motion";
import { splitTitle } from "@/components/ui/title";
import { Cta } from "@/components/ui/cta";

// The server cannot know this preference, so the first render assumes motion and corrects itself.
const quiet = "(prefers-reduced-motion: reduce)";
const watchMotion = (changed: () => void) => { const query = matchMedia(quiet); query.addEventListener("change", changed); return () => query.removeEventListener("change", changed); };

const RUN = 6500;
type Props = { artworks: ArtworkCard[]; heading: string; text: string; action: { label: string; href: string }; proof?: ReactNode; picture?: ReactNode };

/** The studio scene. Real paintings from the catalogue take turns on the easel. */
export function Hero({ artworks, heading, text, action, proof, picture }: Props) {
  const works = artworks.filter((a) => a.images[0]);
  const [index, setIndex] = useState(0), [playing, setPlaying] = useState(true), [held, setHeld] = useState(false), [visible, setVisible] = useState(true);
  const section = useRef<HTMLElement>(null);
  const still = useSyncExternalStore(watchMotion, () => matchMedia(quiet).matches, () => false);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const running = playing && !held && !still && visible && works.length > 1 && !picture;
  const current = works[index];

  useEffect(() => {
    if (!section.current) return;
    const watch = new IntersectionObserver(([entry]) => setVisible(entry!.isIntersecting), { threshold: 0.3 });
    watch.observe(section.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % works.length), RUN);
    return () => clearTimeout(timer);
  }, [running, index, works.length]);

  // A new line in the heading breaks it on large screens only.
  const lines = heading.split("\n").map((line) => splitTitle(line, false));
  const step = (i: number) => ({ "--i": i }) as CSSProperties;
  return (
    <section ref={section} aria-label="Welcome" className="hm-hero">
      <div className="hm-shell pointer-events-none relative z-10 lg:flex lg:min-h-[inherit] lg:items-center">
        <div className="pointer-events-auto pt-7 sm:pt-10 lg:w-[43%] lg:pb-16 lg:pt-10">
          <p className="hm-eyebrow hm-in" style={step(0)}>Original artworks</p>
          <h1 className={clsx("hm-h1 mt-2 sm:mt-3", heading.length > 44 && "hm-h1-long")}>
            {lines.flatMap((line, l) => line.map((part, w) => ({ ...part, breaks: l > 0 && w === 0 }))).map(({ text: t, accent, breaks }, i) => (
              <span key={i}>{i > 0 && " "}{breaks && <br className="max-lg:hidden" />}<span className={clsx("hm-in inline-block", accent && "hm-script hm-write relative")} style={step(i + 1)}>{t}{accent && <Swash className="!absolute -bottom-[0.17em] right-[0.1em] !ml-0 !h-[0.15em]" />}</span></span>
            ))}
          </h1>
          <p className="hm-in mt-4 max-w-[36ch] text-[1.0625rem] leading-relaxed text-umber lg:mt-5" style={step(8)}>{text}</p>
          <div className="mt-6 grid grid-cols-1 gap-3 min-[23rem]:max-sm:grid-cols-[auto_1fr] sm:flex sm:flex-wrap lg:mt-7">
            <span className="hm-in grid" style={step(10)}><Cta href={action.href}>{action.label}</Cta></span>
            <span className="hm-in grid" style={step(11)}><Cta href="/custom-art" tone="line" icon={<PencilLine className="size-4 shrink-0" strokeWidth={1.7} aria-hidden />}><span><span className="max-sm:sr-only">Request </span>Custom Artwork</span></Cta></span>
          </div>
          {proof && <div className="hm-in mt-6 max-lg:hidden" style={step(13)}>{proof}</div>}
        </div>
      </div>

      <div className="hm-scene-box" onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
        <m.div className="size-full" style={{ y }}>
          {picture ?? (
            <div className="hm-scene">
              <Image src="/home/hero-easel.webp" alt="" fill preload sizes="(min-width: 1024px) 70vw, 130vw" quality={85} className="object-cover" />
              <ul aria-label="Paintings on the easel" className="hm-easel">
                {works.length === 0 && <li className="hm-slide" data-on="true"><Image src="/home/easel-default.webp" alt="" fill sizes="45vw" className="object-cover" /></li>}
                {works.map((a, i) => (
                  <li key={a.id} className="hm-slide" data-on={i === index} inert={i !== index}>
                    <Link href={`/artwork/${a.slug}`} aria-label={`${a.title}, ${formatPrice(a.finalPrice)}`} className="absolute inset-0">
                      <Image src={a.images[0]!.url} alt={a.images[0]!.alt} fill preload={i === 0} loading={i === 0 ? undefined : "lazy"} quality={85} sizes="(min-width: 1024px) 32vw, 60vw" className="object-cover" />
                    </Link>
                  </li>
                ))}
              </ul>
              <span aria-hidden className="hm-glow" />
            </div>
          )}
        </m.div>
      </div>

      {current && !picture && (
        <div className="hm-shell pointer-events-none absolute inset-x-0 bottom-8 z-20 max-lg:bottom-4">
          <div className="hm-plate pointer-events-auto lg:ml-[44%]">
            {works.length > 1 && (
              <ul className="flex">
                {works.map((a, i) => <li key={a.id}><button type="button" onClick={() => setIndex(i)} aria-label={`Show ${a.title}`} aria-current={i === index} className="hm-dot" /></li>)}
              </ul>
            )}
            <p className="min-w-0 flex-1 truncate text-[0.8125rem]" aria-live={running ? "off" : "polite"}><span className="font-semibold">{current.title}</span> <span className="tabular-nums opacity-80">{formatPrice(current.finalPrice)}</span></p>
            {works.length > 1 && !still && <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause the slideshow" : "Play the slideshow"} className="grid size-9 shrink-0 place-items-center">{playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}</button>}
          </div>
        </div>
      )}
    </section>
  );
}
