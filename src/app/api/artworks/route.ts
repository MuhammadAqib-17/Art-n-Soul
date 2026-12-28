import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/api";
import { getArtworksBy, listArtworks } from "@/services/catalogue";
import { load } from "@/services/public-client";
import { parseFilters } from "@/lib/shop-filters";

const ids = z.array(z.uuid()).max(100);
const slugs = z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(24);

/** Public catalogue. ?ids= or ?slugs= return specific works; otherwise the shop filters apply. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const byId = params.get("ids"), bySlug = params.get("slugs");
  const result = await load(async () => {
    if (byId !== null) {
      const parsed = ids.safeParse(byId.split(",").filter(Boolean));
      return { items: parsed.success ? await getArtworksBy("id", parsed.data) : [] };
    }
    if (bySlug !== null) {
      const parsed = slugs.safeParse(bySlug.split(",").filter(Boolean));
      return { items: parsed.success ? await getArtworksBy("slug", parsed.data) : [] };
    }
    return listArtworks(parseFilters(Object.fromEntries(params)));
  });
  return result.ok ? NextResponse.json(result.data) : fail(503, "The catalogue is unavailable right now.");
}
