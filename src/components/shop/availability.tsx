import clsx from "clsx";
import type { Availability } from "@/types/database";

const labels: Record<Availability, string> = { available: "Available", reserved: "Reserved", sold: "Sold out" };
const dots: Record<Availability, string> = { available: "bg-leaf", reserved: "bg-[#c98a2b]", sold: "bg-madder" };

/** Galleries mark a sold work with a red dot; the shop does the same. */
export function AvailabilityBadge({ value, className }: { value: Availability; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 text-[0.8125rem] font-medium leading-none", className)}>
      <span className={clsx("size-2 rounded-full", dots[value])} aria-hidden />{labels[value]}
    </span>
  );
}
