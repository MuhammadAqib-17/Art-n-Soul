"use client";

import { domAnimation, LazyMotion, m, MotionConfig, type Variants } from "framer-motion";
import type { ReactNode } from "react";

const ease = [0.22, 0.7, 0.2, 1] as const;
// Replays when a section comes back into view; the margin keeps it from
// flickering when a section edge sits right on the fold.
const viewport = { once: false, margin: "80px 0px -60px 0px" } as const;

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

type Tag = "div" | "li" | "figure" | "section";
type Props = { children: ReactNode; className?: string; as?: Tag; delay?: number; y?: number };

/** Fades and lifts its content as it scrolls into view. */
export function Reveal({ children, className, as = "div", delay = 0, y = 26 }: Props) {
  const Component = m[as];
  return (
    <Component data-reveal className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={viewport} transition={{ duration: 0.85, ease, delay }}>
      {children}
    </Component>
  );
}

const group: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.09 } } };
const item: Variants = { hidden: { opacity: 0, y: 24 }, shown: { opacity: 1, y: 0, transition: { duration: 0.75, ease } } };

export function Stagger({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "ul" | "ol" }) {
  const Component = m[as];
  return <Component className={className} variants={group} initial="hidden" whileInView="shown" viewport={viewport}>{children}</Component>;
}
export function StaggerItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: Tag }) {
  const Component = m[as];
  return <Component data-reveal className={className} variants={item}>{children}</Component>;
}
