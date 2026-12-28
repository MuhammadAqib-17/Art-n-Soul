import { z } from "zod";
import { availabilityValues } from "@/validations";

export const PAGE_SIZE = 12;

export const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
] as const;

export const pricePresets = [
  { label: "Under 50,000", min: undefined, max: 50000 },
  { label: "50,000 to 100,000", min: 50000, max: 100000 },
  { label: "100,000 to 150,000", min: 100000, max: 150000 },
  { label: "Over 150,000", min: 150000, max: undefined },
] as const;

type Params = Record<string, string | string[] | undefined>;

const list = z.string().catch("").transform((value) => [...new Set(value.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 20));
const price = z.coerce.number().int().min(0).max(100_000_000).optional().catch(undefined);
const schema = z.object({
  q: z.string().trim().max(80).catch(""),
  category: list,
  collection: list,
  availability: list.transform((values) => availabilityValues.filter((value) => values.includes(value))),
  min: price,
  max: price,
  offer: z.enum(["1"]).transform(() => true).catch(false).default(false),
  sort: z.enum(["newest", "featured", "price-asc", "price-desc"]).catch("newest"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
export type ShopFilters = z.infer<typeof schema>;

/** Reads filters from a URL. Anything malformed falls back to "no filter". */
export function parseFilters(params: Params): ShopFilters {
  const one = (key: string) => {
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    return first === "" ? undefined : first;
  };
  return schema.parse(Object.fromEntries(Object.keys(schema.shape).map((key) => [key, one(key)])));
}

/** The canonical query string, omitting defaults. */
export function filtersToQuery(filters: ShopFilters) {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  for (const key of ["category", "collection", "availability"] as const) if (filters[key].length) query.set(key, filters[key].join(","));
  if (filters.min !== undefined) query.set("min", String(filters.min));
  if (filters.max !== undefined) query.set("max", String(filters.max));
  if (filters.offer) query.set("offer", "1");
  if (filters.sort !== "newest") query.set("sort", filters.sort);
  if (filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString().replaceAll("%2C", ",");
  return text ? `?${text}` : "";
}
