import { readdirSync, readFileSync } from "node:fs";
import { loadModule, parsePlPgSQLSync, parseSync } from "@libpg-query/parser";
import { beforeAll, describe, expect, it } from "vitest";
import { bundle } from "../../scripts/bundle-sql";

/* PostgreSQL's own parser, without a server. This proves the SQL is well formed and
   guards key rules; `npm run test:live` proves the behaviour. */
const dir = "supabase/migrations/";
const files = readdirSync(dir).sort();
const all = files.map((f) => readFileSync(dir + f, "utf8").replaceAll("\r\n", "\n")).join("\n");
const functions = [...all.matchAll(/create or replace function ([\w.]+)\([\s\S]*?\$\$[\s\S]*?\$\$[^;]*;/g)].map((m) => ({ name: m[1]!, sql: m[0], head: m[0].split("$$")[0]! }));
const policies = [...all.matchAll(/create policy "[^"]+" on public\.(\w+)\s+for (\w+)/g)].map((m) => `${m[1]}:${m[2]}`);

/** Null when PostgreSQL accepts the body. For trigger functions the library then prints malformed JSON, which is its own fault and not the SQL's. */
function bodyError(sql: string) {
  try { parsePlPgSQLSync(sql); } catch (error) { if (!(error instanceof SyntaxError && /^Expected .+ in JSON at position/.test(error.message))) return String(error); }
  return null;
}

describe("migrations", () => {
  beforeAll(() => loadModule());

  it.each([...files.map((f) => dir + f), "supabase/seed.sql", "supabase/setup.sql"])("%s parses", (file) => {
    expect(parseSync(readFileSync(file, "utf8")).stmts!.length).toBeGreaterThan(0);
  });

  it("every PL/pgSQL body parses, and the check notices a broken one", () => {
    const bodies = functions.filter((f) => /language plpgsql/.test(f.sql));
    expect(functions.length).toBe(all.match(/create or replace function/g)!.length);
    expect(bodies.length).toBeGreaterThan(15);
    for (const f of bodies) expect(bodyError(f.sql), f.name).toBeNull();
    // Both kinds must be caught when a statement loses its ending.
    for (const name of ["private.set_updated_at", "public.create_order"]) expect(bodyError(bodies.find((f) => f.name === name)!.sql.replace(/\breturn\b/, "retrun")), name).not.toBeNull();
  });

  it("setup.sql matches the migrations", async () => {
    expect(readFileSync("supabase/setup.sql", "utf8").replaceAll("\r\n", "\n")).toBe(await bundle());
  });

  it("Row Level Security is switched on for every table that exists", () => {
    const schema = readFileSync(`${dir}${files[0]}`, "utf8");
    expect([...schema.matchAll(/create table if not exists public\.\w+/g)].length).toBe(38);
    // The loop runs over all public tables, so it only covers those made before it.
    const loop = all.indexOf("alter table public.%I enable row level security");
    expect(loop).toBeGreaterThan(all.lastIndexOf("create table"));
    expect(all).not.toMatch(/disable row level security/);
  });

  it("roles, orders, requests and enquiries cannot be written directly", () => {
    expect(policies.length).toBeGreaterThan(30);
    expect(policies.filter((p) => p.startsWith("user_roles:"))).toEqual(["user_roles:select"]);
    for (const table of ["orders", "order_items", "custom_requests", "contact_enquiries", "customers", "notifications", "email_logs", "activity_logs"]) {
      expect(policies).not.toContain(`${table}:insert`);
      expect(policies).not.toContain(`${table}:all`);
    }
    expect(all).toContain("grant update (full_name, phone, city) on public.profiles to authenticated");
    const orders = all.match(/grant update \(([^)]+)\)\s+on public\.orders/)![1]!;
    for (const column of ["status", "total", "subtotal", "payment_status", "user_id"]) expect(orders.split(/,\s*/)).not.toContain(column);
  });

  it("visitors are never granted private tables", () => {
    const granted = [...all.matchAll(/grant (?:select|insert|update|delete)[^;]*?\bon([^;]*?)\bto ([^;]*);/g)].filter((m) => /\banon\b/.test(m[2]!)).flatMap((m) => m[1]!.match(/public\.\w+/g) ?? []);
    expect(granted.length).toBeGreaterThan(10);
    for (const table of ["orders", "customers", "custom_requests", "profiles", "user_roles", "coupons", "email_logs", "push_subscriptions"]) expect(granted).not.toContain(`public.${table}`);
  });

  it("every SECURITY DEFINER function pins its search_path and is closed to the public", () => {
    const powerful = functions.filter((f) => /security definer/.test(f.head));
    expect(powerful.length).toBeGreaterThan(15);
    for (const f of powerful) {
      expect(f.head, f.name).toContain("set search_path = ''");
      expect(all, f.name).toContain(`revoke all on function ${f.name}(`);
    }
    for (const name of ["create_order", "create_custom_request", "check_rate_limit", "run_maintenance"]) {
      expect(all).toMatch(new RegExp(`revoke all on function public\\.${name}\\([^)]*\\) from public, anon, authenticated;`));
      expect(all).toMatch(new RegExp(`grant execute on function public\\.${name}\\([^)]*\\) to service_role;`));
    }
  });
});
