import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Browser tab icon drawn from the first letter of the configured brand name. */
export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#2a3833", color: "#d3b47a", fontSize: 46 }}>{brand.name.charAt(0)}</div>,
    size,
  );
}
