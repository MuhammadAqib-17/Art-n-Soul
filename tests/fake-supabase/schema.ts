/** Reads table definitions out of the real migration, so the fake cannot drift from it. */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

export type Row = Record<string, unknown>;
type Column = { required: boolean; fallback: (() => unknown) | null; values: string[] | null };
type Foreign = { column: string; table: string; onDelete: "cascade" | "set null" | "restrict" };
export type Table = { columns: Record<string, Column>; key: string[]; unique: string[][]; foreign: Foreign[] };

const sql = readFileSync("supabase/migrations/20260101000001_schema.sql", "utf8");
const enums = Object.fromEntries([...sql.matchAll(/create type public\.(\w+) as enum \(([\s\S]*?)\)/g)].map((m) => [m[1]!, [...m[2]!.matchAll(/'([^']+)'/g)].map((v) => v[1]!)]));

let last = 0;
/** Always increasing, like now() in separate transactions. Microseconds keep the order. */
export function now() {
  last = Math.max(last + 1, Date.now() * 1000);
  return `${new Date(Math.floor(last / 1000)).toISOString().slice(0, -1)}${String(last % 1000).padStart(3, "0")}+00:00`;
}

function fallback(text: string): (() => unknown) | null {
  const m = /default ('(?:[^']*)'|array\[[^\]]*\]|[\w-]+(?:\(\))?)/.exec(text)?.[1];
  if (!m) return null;
  if (m === "gen_random_uuid()") return randomUUID;
  if (m === "now()") return now;
  if (m.startsWith("array[")) return () => [...m.matchAll(/'([^']*)'/g)].map((v) => v[1]);
  if (m.startsWith("'")) return () => m.slice(1, -1);
  return () => JSON.parse(m) as unknown;
}

export const tables: Record<string, Table> = {};
for (const [, name, body] of sql.matchAll(/create table if not exists public\.(\w+) \(\n([\s\S]*?)\n\);/g)) {
  const table: Table = { columns: {}, key: [], unique: [], foreign: [] };
  for (const line of body!.replace(/--.*$/gm, "").split("\n")) {
    const composite = /^ {2}(primary key|unique) \(([^)]+)\)/.exec(line);
    if (composite) { const cols = composite[2]!.split(",").map((c) => c.trim()); table.unique.push(cols); if (composite[1] === "primary key") table.key = cols; continue; }
    const m = /^ {2}(\w+) (public\.)?(\w+)(.*)$/.exec(line);
    if (!m || ["constraint", "check"].includes(m[1]!)) continue;
    const [, column, , type, rest] = m as unknown as [string, string, string, string, string];
    if (rest.includes("primary key")) table.key = [column];
    if (rest.includes("primary key") || /\bunique\b/.test(rest)) table.unique.push([column]);
    const ref = /references (?:public|auth)\.(\w+) \(id\) on delete (cascade|set null|restrict)/.exec(rest);
    if (ref) table.foreign.push({ column, table: ref[1]!, onDelete: ref[2] as Foreign["onDelete"] });
    const listed = new RegExp(`check \\(${column} in \\(([^)]*)\\)\\)`).exec(rest)?.[1];
    table.columns[column] = { required: /not null|primary key/.test(rest), fallback: fallback(rest), values: enums[type] ?? (listed ? [...listed.matchAll(/'([^']+)'/g)].map((v) => v[1]!) : null) };
  }
  tables[name!] = table;
}
tables.artworks!.columns.search_text = tables.orders!.columns.total = tables.order_items!.columns.line_total = { required: false, fallback: null, values: null };

const security = readFileSync("supabase/migrations/20260101000004_rls.sql", "utf8");
/** Columns signed-in people may update, where the grant names them. */
export const updatable = Object.fromEntries([...security.matchAll(/grant update \(([^)]+)\)[^;]*?on public\.(\w+) to authenticated/g)].map((m) => [m[2]!, new Set(m[1]!.split(",").map((c) => c.trim()))]));

/** How `parent` embeds `child`: [column on parent, column on child, many?]. */
export function relation(parent: string, child: string): [string, string, boolean] {
  const down = tables[parent]!.foreign.find((f) => f.table === child);
  if (down) return [down.column, "id", false];
  const up = tables[child]!.foreign.find((f) => f.table === parent);
  if (up) return ["id", up.column, !tables[child]!.unique.some((u) => u.length === 1 && u[0] === up.column)];
  throw new Error(`No relationship between ${parent} and ${child}`);
}

/** The rows supabase/seed.sql starts a project with. */
export function startingRows(): [string, Row][] {
  const seed = readFileSync("supabase/seed.sql", "utf8");
  const text = (raw: string) => raw.replace(/^E?'|'$/g, "").replaceAll("''", "'").replaceAll("\\n", "\n");
  const block = (table: string) => new RegExp(`insert into public\\.${table} \\(([^)]+)\\) values\\s([\\s\\S]*?)(?:on conflict|returning)`).exec(seed)!;
  const parse = (table: string): [string, Row][] => {
    const [, columns, values] = block(table);
    return [...values!.matchAll(/\(((?:E?'(?:[^']|'')*'|\d+)(?:, (?:E?'(?:[^']|'')*'|\d+))*)\)/g)].map((m) => {
      const cells = [...m[1]!.matchAll(/E?'(?:[^']|'')*'|\d+/g)].map(([c]) => (/^\d/.test(c) ? Number(c) : table === "website_settings" && c.startsWith("'{") ? (JSON.parse(text(c)) as unknown) : text(c)));
      return [table, Object.fromEntries(columns!.split(",").map((name, i) => [name.trim(), cells[i]]))];
    });
  };
  const zone = { id: randomUUID(), ...parse("delivery_zones")[0]![1] };
  const cities = [.../unnest\(array\[([^\]]+)\]/.exec(seed)![1]!.matchAll(/'([^']+)'/g)].map((m): [string, Row] => ["delivery_rates", { zone_id: zone.id, city: m[1] }]);
  return [...parse("website_settings"), ...parse("homepage_sections"), ...parse("message_templates"), ["delivery_zones", zone], ...cities];
}
