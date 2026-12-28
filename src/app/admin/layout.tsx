import type { Metadata, Viewport } from "next";
import "@/components/admin/admin.css";
import { MotionProvider } from "@/components/ui/reveal";
import { ToastProvider } from "@/components/ui/toast";
import { brand } from "@/config/brand";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: `%s | ${brand.name} dashboard` }, robots: { index: false, follow: false }, manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "black" }, icons: { apple: "/admin/icon/180" },
};
export const viewport: Viewport = { themeColor: "#0c3325", viewportFit: "cover" };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <MotionProvider><ToastProvider>{children}</ToastProvider></MotionProvider>;
}
