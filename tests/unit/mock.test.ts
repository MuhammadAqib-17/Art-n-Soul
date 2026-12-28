import { beforeAll, describe, expect, it, vi } from "vitest";
import { readMockSwitch } from "@/config/data-source";

describe("SHOW_MOCK_PRODUCTS", () => {
  it("is off unless it says true", () => {
    for (const value of [undefined, "", "false", "1", "yes", "ture"]) expect(readMockSwitch({ SHOW_MOCK_PRODUCTS: value, NODE_ENV: "development" })).toEqual({ enabled: false, ignored: false });
    expect(readMockSwitch({ SHOW_MOCK_PRODUCTS: " TRUE ", NODE_ENV: "development" }).enabled).toBe(true);
  });
  it("never works in production, and says so", () => {
    expect(readMockSwitch({ SHOW_MOCK_PRODUCTS: "true", NODE_ENV: "production" })).toEqual({ enabled: false, ignored: true });
  });
});

describe("the sample catalogue", () => {
  let mock: typeof import("@/services/mock-catalogue"), orders: typeof import("@/services/orders");
  beforeAll(async () => {
    vi.resetModules();
    vi.stubEnv("SHOW_MOCK_PRODUCTS", "true");
    vi.stubEnv("NODE_ENV", "development");
    mock = await import("@/services/mock-catalogue");
    orders = await import("@/services/orders");
  }, 60_000);
  it("has unique ids and links, and every piece has a category and a picture", () => {
    const { artworks, categories } = mock.mockCatalogue();
    expect(artworks.length).toBeGreaterThan(20);
    expect(new Set(artworks.map((a) => a.id)).size).toBe(artworks.length);
    expect(new Set(artworks.map((a) => a.slug)).size).toBe(artworks.length);
    const known = new Set(categories.map((c) => c.id));
    for (const a of artworks) { expect(known.has(a.category_id)).toBe(true); expect(a.images.length).toBeGreaterThan(0); expect(a.price).toBeGreaterThan(0); }
  });
  it("cannot be ordered", async () => {
    const answer = await orders.placeOrder({ artwork_id: mock.mockCatalogue().artworks[0]!.id } as Parameters<typeof orders.placeOrder>[0], { userId: null });
    expect(answer).toMatchObject({ ok: false, status: 409 });
  });
});
