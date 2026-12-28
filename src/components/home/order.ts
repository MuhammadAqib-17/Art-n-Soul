import { sectionLabels, type Section, type SectionKey } from "@/services/content";

/** The dashboard's sections, and three the homepage adds beside the section they belong to. */
export type HomeKey = SectionKey | "popular" | "steps" | "faq";
export type HomeSection = { key: HomeKey; heading: string; body: string };

const designed: SectionKey[] = ["collections", "featured", "categories", "new_arrivals", "promo", "offers", "custom", "artist", "gallery", "closeup", "services", "social", "contact"];
/** Finished sections that the homepage leaves out for now. Take a key off this list to bring its section back. */
export const leftOut: HomeKey[] = ["offers", "popular"];
/** [added section, the section it follows] */
const added: [HomeKey, SectionKey][] = [["popular", "offers"], ["steps", "custom"], ["faq", "services"]];

/**
 * Things to buy come first, then custom work, then the studio. Until somebody moves a section in the dashboard, the page uses the order of the approved
 * design. After that, the dashboard's order wins. Hidden sections stay hidden either way.
 */
export function arrange(sections: Section[]): HomeSection[] {
  const original = Object.keys(sectionLabels) as SectionKey[];
  const untouched = sections.every((s, i) => i === 0 || original.indexOf(sections[i - 1]!.key) < original.indexOf(s.key));
  const list: HomeSection[] = untouched ? designed.flatMap((key) => sections.find((s) => s.key === key) ?? []) : [...sections];
  for (const [key, after] of added) {
    const at = list.findIndex((s) => s.key === after);
    if (key === "steps" && !sections.some((s) => s.key === "custom")) continue;
    if (at >= 0) list.splice(at + 1, 0, { key, heading: "", body: "" });
    else if (key !== "popular") list.push({ key, heading: "", body: "" });
  }
  return list.filter((s) => !leftOut.includes(s.key));
}
