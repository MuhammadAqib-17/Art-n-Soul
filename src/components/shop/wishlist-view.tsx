"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useEffect, useState } from "react";
import type { ArtworkCard as Artwork } from "@/services/catalogue";
import { EmptyState } from "../site/notice";
import { Button, ButtonLink } from "../ui/button";
import { ArtworkGrid, ArtworkGridSkeleton } from "./artwork-card";
import { useWishlist } from "./wishlist";

type State = { key: string; items: Artwork[]; failed: boolean };

/** One view for guests and customers: the provider knows the ids, this fetches current details. */
export function WishlistView() {
  const { ids, signedIn } = useWishlist();
  const [state, setState] = useState<State | null>(null);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = ids.join(",");

  useEffect(() => {
    // Give the provider a moment to read a guest's saved list before calling it empty.
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!key) return;
    const abort = new AbortController();
    fetch(`/api/artworks?ids=${key}`, { signal: abort.signal })
      .then(async (res) => { if (!res.ok) throw new Error(); return ((await res.json()) as { items: Artwork[] }).items; })
      .then((items) => setState({ key, items, failed: false }))
      .catch(() => { if (!abort.signal.aborted) setState({ key, items: [], failed: true }); });
    return () => abort.abort();
  }, [key, attempt]);

  if (!key) {
    if (!ready) return <ArtworkGridSkeleton count={4} />;
    return <EmptyState icon={Heart} title="Nothing saved yet" text="Tap the heart on any artwork and it will wait for you here."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>;
  }
  // While a removal is loading, keep showing the remaining works rather than a skeleton.
  const items = state?.items.filter((item) => ids.includes(item.id));
  if (state?.failed) return <EmptyState title="Your wishlist did not load" text="Your saved pieces are safe. Please try again."><Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button></EmptyState>;
  if (!items) return <ArtworkGridSkeleton count={Math.min(ids.length, 8)} />;
  return (
    <>
      {!signedIn && <p className="mb-6 rounded-xl border border-gilt/70 bg-linen/60 px-5 py-3.5 text-[0.9375rem]">This list is saved on this device. <Link href="/login?next=/wishlist" className="font-medium underline underline-offset-4">Sign in</Link> to keep it on all of your devices.</p>}
      {items.length ? <ArtworkGrid artworks={items} /> : <EmptyState title="These pieces are no longer listed" text="What you saved has been taken down."><ButtonLink href="/shop">Shop all artwork</ButtonLink></EmptyState>}
    </>
  );
}
