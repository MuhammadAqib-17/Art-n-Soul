import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { brand, logos } from "@/config/brand";
import "./globals.css";

const display = localFont({ variable: "--font-source-serif", display: "swap", src: "../fonts/source-serif-4-latin-opsz-wght.woff2", weight: "200 900" });
/** Handwriting, for an accent word in a storefront heading. Never for information or the dashboard. */
const script = localFont({ variable: "--font-allison", display: "swap", preload: false, src: "../fonts/allison-latin.woff2", weight: "400" });
const sans = localFont({ variable: "--font-hanken", display: "swap", src: "../fonts/hanken-grotesk-latin-wght-normal.woff2", weight: "100 900" });

const description = "Original oil and acrylic paintings, drawings, portraits and custom commissions, made by hand and sold directly by the artist in Pakistan.";

const { share } = logos;

export const metadata: Metadata = {
  metadataBase: new URL(brand.siteUrl),
  title: { default: `${brand.name} | Original paintings and commissions`, template: `%s | ${brand.name}` },
  description,
  applicationName: brand.name,
  openGraph: { type: "website", siteName: brand.name, locale: "en_PK", title: brand.name, description, images: [{ ...share, url: share.src, alt: brand.name }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#0c3325" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${script.variable} ${sans.variable}`}>
      <head>
        <noscript><style>{"[data-reveal]{clip-path:none!important;opacity:1!important;transform:none!important}"}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
