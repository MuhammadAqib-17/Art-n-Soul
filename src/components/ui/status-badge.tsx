import type { ReactNode } from "react";

const tones: Record<string, string> = {
  pending_confirmation: "border-[#d9b36b] bg-[#fbeccb] text-[#6e4609]", new: "border-[#d9b36b] bg-[#fbeccb] text-[#6e4609]",
  delivered: "border-[#a9c6a8] bg-[#e3eeda] text-[#1f5236]", completed: "border-[#a9c6a8] bg-[#e3eeda] text-[#1f5236]",
  closed: "border-line bg-linen/70 text-umber",
  cancelled: "border-[#dfb3a6] bg-[#f9e5de] text-[#862b1d]", returned: "border-[#dfb3a6] bg-[#f9e5de] text-[#862b1d]", failed_delivery: "border-[#dfb3a6] bg-[#f9e5de] text-[#862b1d]", rejected: "border-[#dfb3a6] bg-[#f9e5de] text-[#862b1d]",
};
/** A status in words. The colour is only a hint, and the same in the store and the dashboard. */
export function StatusBadge({ status, children }: { status: string; children: ReactNode }) {
  return <span className={`inline-flex min-h-6.5 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[0.8125rem] font-semibold leading-none ${tones[status] ?? "border-[#a8c1b4] bg-[#e6eee4] text-wall"}`}><span className="size-1.5 rounded-full bg-current" aria-hidden />{children}</span>;
}
