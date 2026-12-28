"use client";

import Image from "next/image";
import clsx from "clsx";
import { m, useScroll, useTransform, type Variants } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { splitTitle } from "./title";

const ease = [0.22, 0.8, 0.24, 1] as const;
// Everything replays when it comes back into view. The unmoving parent is watched, never the
// moving part, so a hidden element cannot stop its own reveal.
const view = { once: false, margin: "0px 0px -8% 0px" } as const;

const group: Variants = { hidden: {}, shown: (delay: number) => ({ transition: { staggerChildren: 0.07, delayChildren: delay } }) };
const lift: Variants = { hidden: { opacity: 0, y: 26 }, shown: { opacity: 1, y: 0, transition: { duration: 0.75, ease } } };
const word: Variants = { hidden: { opacity: 0, y: 18 }, shown: { opacity: 1, y: 0, transition: { duration: 0.65, ease } } };
const written: Variants = { hidden: { clipPath: "inset(-40% 100% -40% -10%)" }, shown: { clipPath: "inset(-40% -20% -40% -10%)", transition: { duration: 1.1, ease: [0.5, 0, 0.2, 1] } } };

/** A serif heading that ends in handwriting. The written word is wiped on from the left. */
export function Title({ text, as = "h2", accent = "script", className, underline = false, auto = true }: { text: string; as?: "h2" | "h3"; accent?: "script" | "gold"; className?: string; underline?: boolean; auto?: boolean }) {
  const Tag = m[as];
  const parts = splitTitle(text, auto);
  return (
    <Tag className={clsx("hm-title", className)} variants={group} custom={0} initial="hidden" whileInView="shown" viewport={view}>
      {parts.map(({ text: t, accent: on }, i) => (
        <span key={i}>
          {i > 0 && " "}
          {on ? <m.span data-reveal variants={accent === "script" ? written : word} className={clsx("inline-block", accent === "script" ? "hm-script" : "text-gold")}>{t}{underline && <Swash />}</m.span>
            : <m.span data-reveal variants={word} className="inline-block">{t}</m.span>}
        </span>
      ))}
    </Tag>
  );
}

/** Two quick strokes of gold under or beside a word. */
export function Swash({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 40" className={clsx("ml-1 inline-block h-[0.62em] w-auto align-baseline text-[#d9a441]", className)} fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden>
      <m.path d="M4 30C36 18 70 9 104 5C80 14 58 22 40 33" strokeWidth="3" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: false }} transition={{ duration: 0.9, delay: 0.55, ease }} />
      <m.path d="M46 35C70 26 92 21 116 18" strokeWidth="2.4" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: false }} transition={{ duration: 0.6, delay: 1.2, ease }} />
    </svg>
  );
}

/** Lifts a block into place. */
export function Rise({ children, className, delay = 0, as = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const Tag = m[as];
  return <Tag className={className} variants={group} custom={delay} initial="hidden" whileInView="shown" viewport={view}><m.div data-reveal variants={lift} className="h-full">{children}</m.div></Tag>;
}

/** A list whose items arrive one after another. Items must be <Item>. */
export function Group({ children, className, as = "ul", label }: { children: ReactNode; className?: string; as?: "ul" | "ol" | "div"; label?: string }) {
  const Tag = m[as];
  return <Tag aria-label={label} className={className} variants={group} custom={0} initial="hidden" whileInView="shown" viewport={{ once: false, margin: "0px 0px -6% 0px" }}>{children}</Tag>;
}
export function Item({ children, className, as = "li" }: { children: ReactNode; className?: string; as?: "li" | "div" | "figure" }) {
  const Tag = m[as];
  return <Tag data-reveal className={className} variants={lift}>{children}</Tag>;
}

/** Uncovers a picture while it settles back to size. */
export function Unveil({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <m.div className={clsx("overflow-hidden", className)} initial="hidden" whileInView="shown" viewport={{ once: false, amount: 0.1 }}>
      <m.div data-reveal className="relative size-full" variants={{ hidden: { opacity: 0, scale: 1.1 }, shown: { opacity: 1, scale: 1, transition: { duration: 1.2, ease, delay } } }}>{children}</m.div>
    </m.div>
  );
}

/** Drifts a little slower than the page, inside a cropped box. */
export function Drift({ children, className, by = 24 }: { children: ReactNode; className?: string; by?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [-by, by]);
  return <div ref={ref} className={clsx("relative overflow-hidden", className)}><m.div style={{ y, top: -by, bottom: -by }} className="absolute inset-x-0">{children}</m.div></div>;
}

/** A dry brush stroke behind the page, painted on as it appears. Position it with the class. */
export function Stroke({ tone = "gold", className, rotate = -24 }: { tone?: "gold" | "green"; className?: string; rotate?: number }) {
  return (
    <span aria-hidden className={clsx("pointer-events-none absolute block", className)} style={{ rotate: `${rotate}deg` }}>
      <m.span data-reveal className="block" initial={{ clipPath: "inset(0% 100% 0% 0%)" }} whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }} viewport={{ once: false }} transition={{ duration: 1.5, ease: [0.5, 0, 0.2, 1] }}>
        <Image src={`/home/stroke-${tone}.webp`} alt="" width={1000} height={tone === "gold" ? 300 : 380} sizes="50vw" className="h-auto w-full" />
      </m.span>
    </span>
  );
}
