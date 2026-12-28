/**
 * Where the storefront's artworks, categories, collections, offers, banners and studio photographs
 * come from. This is the only file that reads SHOW_MOCK_PRODUCTS.
 *
 *   true   the sample catalogue in /seed, for designing and reviewing pages. Nothing is written
 *          to Supabase, and sample pieces can be neither ordered nor reserved.
 *   false  Supabase only. An empty store shows empty states, never sample pieces.
 *
 * Missing or misspelt means false, and a production build ignores the switch altogether.
 */
type Env = Record<string, string | undefined>;

export function readMockSwitch(env: Env) {
  const asked = env.SHOW_MOCK_PRODUCTS?.trim().toLowerCase() === "true";
  const production = env.NODE_ENV === "production";
  return { enabled: asked && !production, ignored: asked && production };
}

const mock = readMockSwitch({ SHOW_MOCK_PRODUCTS: process.env.SHOW_MOCK_PRODUCTS, NODE_ENV: process.env.NODE_ENV });
if (mock.ignored) console.warn("[catalogue] SHOW_MOCK_PRODUCTS is ignored in production. The store shows Supabase artwork only.");

export const showMockProducts = mock.enabled;
export const MOCK_ORDER_MESSAGE = "This is a sample artwork, shown while the store is being designed. It cannot be ordered.";
