/**
 * Where the storefront's artworks, categories, collections, offers, banners and studio photographs
 * come from. This is the only file that reads SHOW_MOCK_PRODUCTS.
 *
 *   true   the sample catalogue in /seed, on your computer and on the published site. Nothing is written
 *          to Supabase, and sample pieces can be neither ordered nor reserved.
 *   false  Supabase only. An empty store shows empty states, never sample pieces.
 *
 * Missing or misspelt means false.
 */
type Env = Record<string, string | undefined>;

export const readMockSwitch = (env: Env) => env.SHOW_MOCK_PRODUCTS?.trim().toLowerCase() === "true";

export const showMockProducts = readMockSwitch({ SHOW_MOCK_PRODUCTS: process.env.SHOW_MOCK_PRODUCTS });
export const MOCK_ORDER_MESSAGE = "This is a sample artwork, shown while the store is being designed. It cannot be ordered.";
