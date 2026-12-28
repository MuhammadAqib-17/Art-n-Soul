import { NextResponse } from "next/server";
import { brand, logos, type Picture } from "@/config/brand";

const icon = ({ src, width, height }: Picture, purpose: "any" | "maskable") => ({ src, sizes: `${width}x${height}`, type: "image/png", purpose });

/** Linked only from the dashboard, so the shop itself never offers to be installed. */
export function GET() {
  return NextResponse.json({
    id: "/admin", name: `${brand.name} dashboard`, short_name: brand.name.slice(0, 12), description: `Orders, requests and artwork for ${brand.name}.`,
    start_url: "/admin", scope: "/admin", display: "standalone", background_color: "#0c3325", theme_color: "#0c3325", lang: "en",
    icons: [icon(logos.app.small, "any"), icon(logos.app.large, "any"), icon(logos.app.maskable, "maskable")],
    shortcuts: [{ name: "Orders", url: "/admin/orders" }, { name: "Custom requests", url: "/admin/requests" }, { name: "Add artwork", url: "/admin/artworks/new" }],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
