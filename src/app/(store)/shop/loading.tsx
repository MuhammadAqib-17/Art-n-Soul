import { ArtworkGridSkeleton } from "@/components/shop/artwork-card";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading artwork">
      <div className="hm-top"><div className="shell pb-10 pt-5"><div className="skeleton h-4 w-28" /><div className="skeleton mt-8 h-11 w-64 max-w-full" /><div className="skeleton mt-4 h-5 w-96 max-w-full" /></div></div>
      <div className="shell flex gap-7 pb-16 pt-9 xl:gap-9"><div className="skeleton hidden h-[36rem] w-66 shrink-0 lg:block" /><div className="flex-1"><div className="skeleton mb-6 h-16" /><ArtworkGridSkeleton className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3" /></div></div>
    </div>
  );
}
