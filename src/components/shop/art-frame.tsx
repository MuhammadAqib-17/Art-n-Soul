import Image from "next/image";
import clsx from "clsx";
import type { ArtImage } from "@/services/catalogue";

/** Shows a whole artwork, never cropped, as large as its box allows. The parent sets the box size. */
export function ArtFrame({ image, sizes, priority, className }: { image: ArtImage; sizes: string; priority?: boolean; className?: string }) {
  const ratio = image.width / image.height;
  return (
    <div className={clsx("grid size-full place-items-center [container-type:size]", className)}>
      <div className="relative bg-linen shadow-hung ring-[5px] ring-[#9a6431] ring-offset-0" style={{ width: `min(100cqw, calc(100cqh * ${ratio.toFixed(4)}))`, aspectRatio: `${image.width} / ${image.height}` }}>
        <Image src={image.url} alt={image.alt} fill sizes={sizes} preload={priority} className="object-cover" />
      </div>
    </div>
  );
}
