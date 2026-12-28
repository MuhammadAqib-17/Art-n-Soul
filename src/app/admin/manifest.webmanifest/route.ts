import { NextResponse } from "next/server";
import { brand } from "@/config/brand";

/** Linked only from the dashboard, so the shop itself never offers to be installed. */
export function GET() {
  return NextResponse.json({
    id: "/admin", name: `${brand.name} dashboard`, short_name: brand.name.slice(0, 12), description: `Orders, requests and artwork for ${brand.name}.`,
    start_url: "/admin", scope: "/admin", display: "standalone", background_color: "#0c3325", theme_color: "#0c3325", lang: "en",
    icons: [
      { src: "/admin/icon/192", sizes: "192x192", type: "image/png", purpose: "any" }, { src: "/admin/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/admin/icon/512-maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Orders", url: "/admin/orders" }, { name: "Custom requests", url: "/admin/requests" }, { name: "Add artwork", url: "/admin/artworks/new" }],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
