import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import clsx from "clsx";

type Tone = "green" | "line" | "cream" | "pill";
export const btn = (tone: Tone = "green", className?: string) => clsx("hm-btn", `hm-btn-${tone}`, className);
export const Arrow = () => <ArrowRight className="hm-arrow size-4 shrink-0" strokeWidth={1.8} aria-hidden />;

export function Cta({ tone, className, children, icon, ...props }: ComponentProps<typeof Link> & { tone?: Tone; icon?: ReactNode }) {
  return <Link className={btn(tone, className)} {...props}>{icon}{children}{!icon && <Arrow />}</Link>;
}
export function CtaOut({ tone, className, children, icon, ...props }: ComponentProps<"a"> & { tone?: Tone; icon?: ReactNode }) {
  return <a target="_blank" rel="noreferrer" className={btn(tone, className)} {...props}>{icon}{children}</a>;
}
