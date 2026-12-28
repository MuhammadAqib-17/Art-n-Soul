import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { brand, logos } from "@/config/brand";

/** `main` has the easel. `compact` is the name and leaves, for bars. `mark` is the leafy A alone, for very small places. */
type Kind = "main" | "compact" | "mark";
const shown: Record<Kind, { height: number; css: string }> = { main: { height: 112, css: "h-24 lg:h-28" }, compact: { height: 48, css: "h-10 sm:h-11 lg:h-12" }, mark: { height: 40, css: "h-10" } };
type PictureProps = { kind?: Kind; on?: "light" | "dark"; alt?: string; eager?: boolean; className?: string };

/** The logo as a picture. `on` is the background behind it: `light` for ivory and white, `dark` for forest green. */
export function LogoPicture({ kind = "compact", on = "light", alt = brand.name, eager = false, className }: PictureProps) {
  const { src, width, height } = logos[on][kind], show = shown[kind];
  return <Image src={src} alt={alt} width={Math.round((show.height * width) / height)} height={show.height} quality={85} loading={eager ? "eager" : "lazy"} unoptimized={src.endsWith(".svg")} className={clsx("w-auto max-w-full object-contain", className ?? show.css)} />;
}

/** The logo as a link home. */
export function Logo({ href = "/", className, ...picture }: Omit<PictureProps, "alt"> & { href?: string }) {
  return <Link href={href} aria-label={`${brand.name}, home`} className="inline-flex min-h-11 min-w-0 items-center"><LogoPicture alt="" className={className} {...picture} /></Link>;
}
