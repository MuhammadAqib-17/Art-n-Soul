import type { Viewport } from "next";
import { StoreFrame } from "@/components/site/store-frame";

export const viewport: Viewport = { themeColor: "#0c3325" };

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return <StoreFrame>{children}</StoreFrame>;
}
