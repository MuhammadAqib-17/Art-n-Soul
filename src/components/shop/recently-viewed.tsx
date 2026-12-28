"use client";

import { useEffect, useState } from "react";
import type { ArtworkCard as Artwork } from "@/services/catalogue";
import { ArtworkGrid } from "./artwork-card";

const KEY = "recently-viewed";

export function RecentlyViewed({ slug }: { slug: string }) {
  const [items, setItems] = useState<Artwork[]>([]);
  useEffect(() => {
    const abort = new AbortController();
    let previous: string[] = [];
    try {
      const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(value)) previous = value.filter((v): v is string => typeof v === "string" && v !== slug);
      localStorage.setItem(KEY, JSON.stringify([slug, ...previous].slice(0, 9)));
    } catch { /* storage may be blocked; the section simply stays hidden */ }
    if (previous.length) {
      fetch(`/api/artworks?slugs=${previous.slice(0, 4).join(",")}`, { signal: abort.signal })
        .then((res) => (res.ok ? res.json() : { items: [] }))
        .then((data: { items: Artwork[] }) => setItems(data.items))
        .catch(() => {});
    }
    return () => abort.abort();
  }, [slug]);
  if (!items.length) return null;
  return (
    <section className="shell pb-14 lg:pb-20">
      <h2 className="title-lg mb-6">Recently viewed</h2>
      <ArtworkGrid artworks={items} className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4" />
    </section>
  );
}
