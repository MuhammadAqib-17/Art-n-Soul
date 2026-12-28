"use client";

import clsx from "clsx";
import { Heart } from "lucide-react";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useToast } from "../ui/toast";

type Wishlist = { ids: string[]; signedIn: boolean; has: (id: string) => boolean; toggle: (id: string, title: string) => Promise<void> };
const WishlistContext = createContext<Wishlist>({ ids: [], signedIn: false, has: () => false, toggle: async () => {} });
export const useWishlist = () => use(WishlistContext);

function readGuest(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string").slice(0, 100) : [];
  } catch {
    return [];
  }
}
const send = (method: "POST" | "DELETE", ids: string[]) =>
  fetch("/api/wishlist", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });

/**
 * Signed-in customers' choices live in Supabase. Guests' choices stay on their
 * device and move into the account the next time they sign in.
 */
export function WishlistProvider({ savedIds, signedIn, storageKey, children }: { savedIds: string[]; signedIn: boolean; storageKey: string; children: ReactNode }) {
  const [ids, setIds] = useState(savedIds);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    const guest = readGuest(storageKey);
    async function sync() {
      if (!signedIn) return guest;
      if (guest.length) {
        const res = await send("POST", guest).catch(() => null);
        if (!res?.ok) return null;
        localStorage.removeItem(storageKey);
        const { ids: merged } = (await res.json()) as { ids: string[] };
        return [...new Set([...savedIds, ...merged])];
      }
      return null;
    }
    void sync().then((next) => { if (next && !cancelled) setIds(next); });
    return () => { cancelled = true; };
  }, [signedIn, savedIds, storageKey]);

  const toggle = useCallback(async (id: string, title: string) => {
    const saved = ids.includes(id);
    const next = saved ? ids.filter((value) => value !== id) : [...ids, id];
    setIds(next);
    if (signedIn) {
      const res = await send(saved ? "DELETE" : "POST", [id]).catch(() => null);
      if (!res?.ok) {
        setIds(ids);
        toast("Your wishlist could not be updated. Please try again.", "error");
        return;
      }
    } else {
      localStorage.setItem(storageKey, JSON.stringify(next));
    }
    toast(saved ? `Removed ${title} from your wishlist` : `Saved ${title} to your wishlist`);
  }, [ids, signedIn, storageKey, toast]);

  const value = useMemo(() => ({ ids, signedIn, has: (id: string) => ids.includes(id), toggle }), [ids, signedIn, toggle]);
  return <WishlistContext value={value}>{children}</WishlistContext>;
}

export function WishlistButton({ id, title, variant = "icon", className }: { id: string; title: string; variant?: "icon" | "full"; className?: string }) {
  const { has, toggle } = useWishlist();
  const saved = has(id);
  return (
    <button type="button" aria-pressed={saved} aria-label={variant === "icon" ? `Save ${title} to wishlist` : undefined} onClick={() => void toggle(id, title)}
      className={clsx(variant === "icon" ? "grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-paper" : "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border border-gilt bg-white/50 px-5 text-[0.9375rem] font-semibold transition-colors hover:border-wall", className)}>
      <Heart className={clsx("size-4.5 transition-all duration-300", saved ? "scale-110 fill-madder text-madder" : "fill-transparent")} strokeWidth={1.6} aria-hidden />
      {variant === "full" && (saved ? "Saved" : "Save")}
    </button>
  );
}

export function WishlistCount() {
  const { ids } = useWishlist();
  if (!ids.length) return null;
  return <span key={ids.length} className="hm-pop absolute right-0 top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brass px-1 text-[0.625rem] font-semibold leading-none text-white">{ids.length}</span>;
}
