import type { ReactNode } from "react";
import { Eye } from "lucide-react";
import { WishlistProvider } from "@/components/shop/wishlist";
import { MotionProvider } from "@/components/ui/reveal";
import { ToastProvider } from "@/components/ui/toast";
import { absolute, brand, logos } from "@/config/brand";
import { showMockProducts } from "@/config/data-source";
import { getUser } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { getSavedIds } from "@/services/account";
import { getCategories, getCollections, getCounts } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { getSiteSettings, type SiteSettings } from "@/services/settings";
import { Footer } from "./footer";
import { Header, type Notice } from "./header";
import { JsonLd } from "./json-ld";
import { WhatsAppFloat } from "./whatsapp-float";
import "./store.css";

/** The announcement from the dashboard, then the free delivery limit if the store has one. */
const noticesFrom = ({ announcement, delivery }: SiteSettings): Notice[] => [
  ...(announcement.enabled && announcement.text ? [{ text: announcement.text, href: announcement.href }] : []),
  ...(delivery.free_from ? [{ text: `Free delivery on orders above ${formatPrice(delivery.free_from)}`, href: "/shipping" }] : []),
];

/** Header, footer and customer state around every public page, including sign-in. */
export async function StoreFrame({ children }: { children: ReactNode }) {
  const [shelves, settings, user] = await Promise.all([load(() => Promise.all([getCategories(), getCollections(), getCounts()])), getSiteSettings(), getUser()]);
  // Sample pieces are not in the database, so while they are shown the wishlist stays on the device.
  const account = user && !showMockProducts ? user : null;
  const savedIds = account ? await getSavedIds(account.id) : [];
  const [categories, collections, counts] = shelves.ok ? shelves.data : [[], [], {} as Record<string, number>];
  const link = (c: { id: string; slug: string; name: string; imageUrl: string | null }) => ({ slug: c.slug, name: c.name, imageUrl: c.imageUrl, count: counts[c.id] ?? 0 });
  const { contact } = settings;
  const sameAs = [contact.instagram, contact.tiktok, contact.facebook].filter(Boolean);

  return (
    <div className="hm">
      <MotionProvider>
        <ToastProvider>
          <WishlistProvider savedIds={savedIds} signedIn={account !== null} storageKey={showMockProducts ? "saved-sample-artwork" : "saved-artwork"}>
            <a href="#main" className="fixed left-4 top-3 z-50 -translate-y-20 rounded-lg bg-wall px-5 py-3 text-white focus:translate-y-0">Skip to content</a>
            <Header notices={noticesFrom(settings)} contact={contact} visitor={user && { name: user.name, isStaff: user.isStaff }} categories={categories.map(link)} collections={collections.map(link)} />
            <main id="main" tabIndex={-1} className="min-h-[60vh] !outline-none">{children}</main>
            {contact.whatsapp && <WhatsAppFloat number={contact.whatsapp} />}
            <Footer categories={categories} collections={collections} settings={settings} />
            {showMockProducts && (
              <p title="Set SHOW_MOCK_PRODUCTS=false in .env and restart to show artwork from Supabase." className="fixed bottom-4 left-16 z-30 flex items-center gap-2 rounded-full border border-glow/60 bg-wall-deep/95 px-3.5 py-2 text-xs font-medium text-white shadow-panel print:hidden">
                <Eye className="size-3.5 text-glow" aria-hidden />Sample artwork<span className="max-sm:sr-only"> preview, not for sale</span>
              </p>
            )}
            <JsonLd data={{
              "@context": "https://schema.org", "@type": "ArtGallery", name: brand.name, url: brand.siteUrl, logo: absolute(logos.light.full.src), image: absolute(logos.share.src),
              ...(brand.tagline && { slogan: brand.tagline }), ...(sameAs.length && { sameAs }),
              ...(contact.email && { email: contact.email }), ...(contact.whatsapp && { telephone: `+${contact.whatsapp}` }), ...(contact.location && { address: contact.location }),
            }} />
          </WishlistProvider>
        </ToastProvider>
      </MotionProvider>
    </div>
  );
}
