"use client";

import { Share2 } from "lucide-react";
import { useToast } from "../ui/toast";

export function ShareButton({ title, url }: { title: string; url: string }) {
  const toast = useToast();
  async function share() {
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast("The link could not be shared. Copy it from the address bar.", "error");
    }
  }
  return <button type="button" onClick={() => void share()} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border border-gilt bg-white/50 px-5 text-[0.9375rem] font-semibold transition-colors hover:border-wall"><Share2 className="size-4.5" strokeWidth={1.6} aria-hidden />Share</button>;
}
