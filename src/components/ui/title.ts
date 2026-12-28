/**
 * Splits a heading into plain words and one accent. Write *stars* around the words that should
 * be accented; without them, the last word is, unless `auto` is off.
 */
export function splitTitle(text: string, auto = true): { text: string; accent: boolean }[] {
  const marked = /^(.*?)\*([^*]+)\*(.*)$/.exec(text.trim());
  const words = (value: string) => value.split(/\s+/).filter(Boolean).map((t) => ({ text: t, accent: false }));
  if (marked) return [...words(marked[1]!), { text: marked[2]!.trim(), accent: true }, ...words(marked[3]!)];
  const all = words(text);
  if (auto && all.length > 1) all[all.length - 1]!.accent = true;
  return all;
}
