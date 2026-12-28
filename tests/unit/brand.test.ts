import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { arrange } from "@/components/home/order";
import { brand, logos, type Picture } from "@/config/brand";
import type { Section, SectionKey } from "@/services/content";

const pictures: Picture[] = [...Object.values(logos.light), ...Object.values(logos.dark), logos.email, logos.share, ...Object.values(logos.app)];

describe("brand files", () => {
  it.skipIf(Boolean(brand.logoUrl)).each(pictures.map((p) => [p.src, p] as const))("%s exists at the size the website expects", (_, { src, width, height }) => {
    const png = readFileSync(`public${src}`);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
  });
  it("the pictures named by the service worker exist", () => {
    const named = [...readFileSync("public/sw.js", "utf8").matchAll(/"(\/brand\/[^"]+)"/g)].map((m) => m[1]!);
    expect(named).toHaveLength(2);
    for (const path of named) expect(existsSync(`public${path}`), path).toBe(true);
  });
});

describe("homepage sections", () => {
  const section = (key: SectionKey): Section => ({ key, heading: "", body: "" });
  it.each([["the approved order", ["new_arrivals", "featured", "offers", "custom"]], ["an order chosen in the dashboard", ["offers", "custom", "new_arrivals", "featured"]]] as [string, SectionKey[]][])("leaves out offers and popular pieces with %s", (_, keys) => {
    const shown = arrange(keys.map(section)).map((s) => s.key);
    expect(shown).not.toContain("offers");
    expect(shown).not.toContain("popular");
    expect(shown).toEqual(expect.arrayContaining(["new_arrivals", "featured", "custom", "steps", "faq"]));
  });
});
