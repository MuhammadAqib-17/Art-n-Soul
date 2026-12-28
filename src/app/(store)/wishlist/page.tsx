import type { Metadata } from "next";
import { PageHeader } from "@/components/site/page-header";
import { WishlistView } from "@/components/shop/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return <><PageHeader title="Your *wishlist*">The pieces you want to come back to.</PageHeader><div className="shell section"><WishlistView /></div></>;
}
