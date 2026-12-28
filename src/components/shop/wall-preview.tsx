import type { ArtworkDetail } from "@/services/catalogue";
import { formatSize } from "@/lib/format";
import { ArtFrame } from "./art-frame";

/** The artwork at true scale on a wall, above a 160 cm console, to answer "how big is it really?" */
export function WallPreview({ artwork }: { artwork: ArtworkDetail }) {
  const image = artwork.images[0];
  if (!image) return null;
  const room = Math.max(300, artwork.widthCm * 1.5);
  const height = Math.max(230, artwork.heightCm + 120);
  const pct = (cm: number, of: number) => `${(cm / of) * 100}%`;
  return (
    <figure>
      <div role="img" aria-label={`${artwork.title} shown to scale above a console table 160 cm wide`} className="relative overflow-hidden rounded-2xl bg-[#dfd2bd] shadow-lift" style={{ aspectRatio: `${room} / ${height}` }}>
        <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_25%,rgb(255_250_236/0.75),transparent_62%)]" />
        <span className="absolute inset-x-0 bottom-0 bg-[#8f7657]" style={{ height: pct(16, height) }} />
        <span className="absolute left-1/2 -translate-x-1/2" style={{ width: pct(artwork.widthCm, room), height: pct(artwork.heightCm, height), bottom: pct(104, height) }}><ArtFrame image={image} sizes="40vw" /></span>
        <span className="absolute left-1/2 -translate-x-1/2" style={{ width: pct(160, room), height: pct(76, height), bottom: pct(9, height) }}>
          <span className="absolute inset-x-0 top-0 h-[9%] bg-[#3b2f25]" /><span className="absolute inset-x-[4%] top-[9%] h-[16%] bg-[#4a3b2e]" />
          <span className="absolute bottom-0 left-[5%] top-[9%] w-[2%] bg-[#3b2f25]" /><span className="absolute bottom-0 right-[5%] top-[9%] w-[2%] bg-[#3b2f25]" />
        </span>
      </div>
      <figcaption className="mt-3 text-sm text-umber">{formatSize(artwork.widthCm, artwork.heightCm)}, drawn to scale above a console table 160 cm wide and 76 cm high.</figcaption>
    </figure>
  );
}
