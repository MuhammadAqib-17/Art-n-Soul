import Link from "next/link";
import clsx from "clsx";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

type Variant = "ink" | "brass" | "outline" | "outline-light" | "paper" | "danger";
type Size = "md" | "sm";
const variants: Record<Variant, string> = {
  ink: "bg-wall text-white shadow-[0_10px_20px_-12px_rgb(12_51_37/0.7),inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-moss",
  brass: "bg-brass text-white hover:bg-[#6f4710]",
  outline: "border border-wall/45 bg-white/40 text-ink hover:border-wall hover:bg-wall hover:text-white",
  "outline-light": "border border-white/45 text-white hover:border-white hover:bg-white hover:text-ink",
  paper: "bg-[#fbf0df] text-wall-deep hover:bg-glow",
  danger: "bg-madder text-white hover:bg-[#7d2719]",
};
export const buttonClass = (variant: Variant = "ink", size: Size = "md") =>
  clsx(
    "inline-flex items-center justify-center gap-2.5 text-center font-semibold leading-tight transition-[background-color,border-color,color,transform] duration-300 ease-soft active:scale-[0.98] disabled:opacity-55",
    size === "md" ? "min-h-12 rounded-xl px-6 py-3 text-[0.9375rem]" : "min-h-11 rounded-[0.65rem] px-4 py-2 text-sm",
    variants[variant],
  );

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={clsx(buttonClass(variant, size), className)} {...props} />;
}

export function Button({ variant, size, pending, className, children, disabled, type = "button", ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size; pending?: boolean }) {
  return (
    <button type={type} className={clsx(buttonClass(variant, size), className)} disabled={disabled || pending} aria-busy={pending || undefined} {...props}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
