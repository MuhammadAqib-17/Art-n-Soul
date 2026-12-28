import clsx from "clsx";
import type { ArtworkCard } from "@/services/catalogue";
import { formatPrice } from "@/lib/format";

/** The price to pay, with the original one struck through while an offer runs. */
export function Price({ artwork: { price, finalPrice }, className }: { artwork: Pick<ArtworkCard, "price" | "finalPrice">; className?: string }) {
  if (finalPrice >= price) return <p className={clsx("font-medium tabular-nums", className)}>{formatPrice(price)}</p>;
  return (
    <p className={clsx("flex flex-wrap items-baseline gap-x-2.5 tabular-nums", className)}>
      <ins className="font-medium text-madder no-underline"><span className="sr-only">Now </span>{formatPrice(finalPrice)}</ins>
      <del className="text-[0.85em] text-umber"><span className="sr-only">Before </span>{formatPrice(price)}</del>
    </p>
  );
}
