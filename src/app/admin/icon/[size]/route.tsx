import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

const sizes: Record<string, { px: number; letter: number }> = { "180": { px: 180, letter: 0.72 }, "192": { px: 192, letter: 0.74 }, "512": { px: 512, letter: 0.74 }, "512-maskable": { px: 512, letter: 0.54 } };

/** App icons drawn from the brand name, so a new name needs no new files. The maskable one keeps clear of the edges. */
export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = sizes[(await params).size];
  if (!size) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#2a3833", color: "#d3b47a", fontSize: size.px * size.letter }}>{brand.name.charAt(0)}</div>,
    { width: size.px, height: size.px, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
