/**
 * TEST DOUBLE. Imitates the parts of Supabase (REST, Auth, Storage, Realtime), Resend
 * and a browser push service that this site uses, in memory, so browser tests can run
 * without live accounts. It is not a database, is never used by the website itself,
 * and forgets everything when it stops.
 *
 * Columns, defaults, keys and update privileges are read from the real migrations.
 * Triggers, functions and access rules are JavaScript copies (store.ts), so passing
 * here does NOT prove the SQL: `npm run test:live` does that on a real project.
 */
import { createDecipheriv, createECDH, createHmac, hkdfSync, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createSecureServer } from "node:https";
import { type WebSocket, WebSocketServer } from "ws";
import { relation, type Row, tables, updatable } from "./schema";
import { type Caller, createStore, DbError } from "./store";

export const PUBLISHABLE = "sb_publishable_test_0000000000000000";
export const SECRET = "sb_secret_test_00000000000000000000";
export const PUSH_PORT = Number(process.env.E2E_API_PORT ?? 54390) + 1;
type User = { id: string; email: string; password: string; confirmed: boolean; name: string };
const buckets = { "artwork-images": true, "website-media": true, "commission-references": false } as Record<string, boolean>;
/** Tables a visitor may read at all. */
const open = ["categories", "collections", "artworks", "artwork_images", "artwork_collections", "gallery_images", "website_settings", "discounts", "banners", "homepage_sections", "faqs", "delivery_zones", "delivery_rates"];

export function startFakeSupabase(port: number) {
  const users: User[] = [];
  const files = new Map<string, { body: Buffer; type: string }>();
  const authMail: { to: string; type: "signup" | "recovery"; token_hash: string; redirect_to: string }[] = [];
  const emails: Row[] = [], pushes: { endpoint: string; message: unknown }[] = [];
  const pushDevices = new Map<string, { privateKey: Buffer; auth: Buffer; gone: boolean }>();
  type Listener = { socket: WebSocket; topic: string; joinRef: string; who: Caller; changes: { id: number; event: string; table: string }[] };
  let listeners: Listener[] = [];

  const store = createStore(({ type, table, row }) => {
    for (const l of listeners) {
      const ids = l.changes.filter((c) => c.table === table && (c.event === "*" || c.event === type)).map((c) => c.id);
      if (!ids.length || !store.visible(table, row, l.who)) continue;
      l.socket.send(JSON.stringify([l.joinRef, null, l.topic, "postgres_changes", { ids, data: { type, schema: "public", table, commit_timestamp: new Date().toISOString(), columns: Object.keys(row).map((name) => ({ name, type: "text" })), record: type === "DELETE" ? undefined : row, old_record: type === "INSERT" ? undefined : { id: row.id }, errors: null } }]));
    }
  });

  function addUser(email: string, password: string, name: string, confirmed: boolean, role = "customer") {
    const user: User = { id: randomUUID(), email, password, confirmed, name };
    users.push(user);
    store.insert("profiles", { id: user.id, email, full_name: name });
    store.insert("user_roles", { user_id: user.id, role });
    return user;
  }

  // ---------------------------------------------------------------- Tokens
  const enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const sign = (body: string) => createHmac("sha256", "test").update(body).digest("base64url");
  function token(user: User) {
    const body = `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", session_id: randomUUID(), exp: Math.floor(Date.now() / 1000) + 3600 })}`;
    return `${body}.${sign(body)}`;
  }
  const publicUser = (u: User) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.confirmed ? new Date().toISOString() : null, user_metadata: { full_name: u.name }, app_metadata: {}, identities: [], created_at: new Date().toISOString() });
  const session = (u: User) => ({ access_token: token(u), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: randomUUID(), user: publicUser(u) });
  function bearer(text: string | undefined): Caller {
    const [head, payload, signature] = text?.replace(/^Bearer /, "").split(".") ?? [];
    if (!head || !payload || sign(`${head}.${payload}`) !== signature) return { kind: "anon" };
    const { sub } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { sub: string };
    return users.some((u) => u.id === sub) ? { kind: "user", id: sub } : { kind: "anon" };
  }
  const caller = (req: IncomingMessage): Caller => (req.headers.apikey === SECRET ? { kind: "service" } : bearer(req.headers.authorization));

  const send = (res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  };

  // ---------------------------------------------------------------- REST
  type Node = { name: string; table?: string; inner?: boolean; children?: Node[] };
  function split(text: string) {
    const parts: string[] = [];
    let depth = 0, start = 0, quoted = false;
    for (let i = 0; i <= text.length; i++) {
      if (text[i] === '"') quoted = !quoted;
      if (quoted) continue;
      if (text[i] === "(") depth++; else if (text[i] === ")") depth--;
      else if (i === text.length || (text[i] === "," && !depth)) { if (i > start) parts.push(text.slice(start, i)); start = i + 1; }
    }
    return parts;
  }
  const parseSelect = (text: string): Node[] => split(text).map((part) => {
    const m = /^(?:(\w+):)?(\w+)(!inner)?\((.*)\)$/.exec(part);
    return m ? { name: m[1] ?? m[2]!, table: m[2]!, inner: Boolean(m[3]), children: parseSelect(m[4]!) } : { name: part };
  });
  const like = (pattern: string) => new RegExp(`^${pattern.replace(/\\([\\%_])|([.*+?^${}()|[\]\\/-])|(%)|(_)/g, (_, esc: string, special: string, any: string) => (esc ? `\\u{${esc.charCodeAt(0).toString(16)}}` : special ? `\\u{${special.charCodeAt(0).toString(16)}}` : any ? "[\\s\\S]*" : "[\\s\\S]"))}$`, "iu");
  const comparable = (v: unknown) => (typeof v === "number" ? v : Number.isNaN(Number(v)) ? Date.parse(String(v)) : Number(v));
  function test(value: unknown, expression: string): boolean {
    const [, not, op, raw = ""] = /^(not\.)?(\w+)\.([\s\S]*)$/.exec(expression)!;
    const plain = raw.replace(/^"|"$/g, "");
    const list = () => raw.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, ""));
    const operators: Record<string, () => boolean> = {
      eq: () => value !== null && String(value) === plain, neq: () => value !== null && String(value) !== plain, in: () => list().includes(String(value)), is: () => String(value) === raw, ilike: () => like(plain).test(String(value ?? "")), like: () => like(plain).test(String(value ?? "")),
      gte: () => value !== null && comparable(value) >= comparable(raw), lte: () => value !== null && comparable(value) <= comparable(raw), gt: () => value !== null && comparable(value) > comparable(raw), lt: () => value !== null && comparable(value) < comparable(raw),
    };
    const run = operators[op!];
    if (!run) throw new Error(`Operator not imitated: ${op}`);
    return not ? !run() : run();
  }
  const column = (table: string, name: string) => { if (!(name in tables[table]!.columns)) throw new DbError("42703", `column ${table}.${name} does not exist`); return name; };
  function project(table: string, row: Row, nodes: Node[], who: Caller, filters: [string, string][]): Row | null {
    const out: Row = {};
    for (const node of nodes) {
      if (node.name === "*") { Object.assign(out, row); continue; }
      if (!node.table) { out[node.name] = row[column(table, node.name)]; continue; }
      const [local, foreign, many] = relation(table, node.table);
      let found = store.rows(node.table).filter((r) => r[foreign] === row[local] && row[local] !== null && store.visible(node.table!, r, who));
      for (const [path, expression] of filters) if (path.startsWith(`${node.name}.`)) found = found.filter((r) => test(r[column(node.table!, path.slice(node.name.length + 1))], expression));
      if (node.inner && !found.length) return null;
      if (node.children!.length === 1 && node.children![0]!.name === "count") { out[node.name] = [{ count: found.length }]; continue; }
      const rows = found.map((r) => project(node.table!, r, node.children!, who, []));
      out[node.name] = many ? rows : (rows[0] ?? null);
    }
    return out;
  }

  function rest(req: IncomingMessage, res: ServerResponse, url: URL, body: Buffer) {
    const table = url.pathname.split("/").pop()!, who = caller(req);
    if (url.pathname.includes("/rpc/")) { const result = store.call(table, body.length ? (JSON.parse(body.toString()) as Row) : {}, who); return result === null ? send(res, 204) : send(res, 200, result); }
    if (!tables[table]) return send(res, 404, { code: "PGRST205", message: `Could not find the table '${table}' in the schema cache` });
    const prefer = String(req.headers.prefer ?? "");
    if (who.kind === "anon" && !(open.includes(table) && ["GET", "HEAD"].includes(req.method!))) return send(res, 401, { code: "42501", message: `permission denied for table ${table}` });
    if (table === "rate_limits" && who.kind !== "service") return send(res, 403, { code: "42501", message: "permission denied for table rate_limits" });
    const reserved = new Set(["select", "order", "limit", "offset", "or", "on_conflict", "columns"]);
    const filters = [...url.searchParams].filter(([k]) => !reserved.has(k));
    const nodes = parseSelect((url.searchParams.get("select") ?? "*").replace(/\s/g, ""));
    const single = String(req.headers.accept).includes("vnd.pgrst.object");
    const respond = (status: number, result: Row[], headers = {}) => single
      ? result.length === 1 ? send(res, status, result[0], headers) : send(res, 406, { code: "PGRST116", message: "not a single row", details: `The result contains ${result.length} rows` })
      : send(res, status, result, headers);
    const matches = () => {
      let result = store.rows(table).filter((r) => store.visible(table, r, who) && filters.every(([k, e]) => k.includes(".") || test(r[column(table, k)], e)));
      const or = url.searchParams.get("or");
      if (or) { const parts = split(or.slice(1, -1)).map((p) => [p.slice(0, p.indexOf(".")), p.slice(p.indexOf(".") + 1)] as const); result = result.filter((r) => parts.some(([k, e]) => test(r[column(table, k)], e))); }
      return result;
    };
    const shape = (list: Row[]) => list.map((r) => project(table, r, nodes, who, filters)).filter((r) => r !== null);

    if (req.method === "GET" || req.method === "HEAD") {
      const list = matches();
      for (const rule of (url.searchParams.get("order") ?? "").split(",").filter(Boolean).reverse()) {
        const [name, direction] = rule.split(".");
        column(table, name!);
        list.sort((a, b) => { const [x, y] = [a[name!] as number, b[name!] as number]; return (x < y ? -1 : x > y ? 1 : 0) * (direction === "desc" ? -1 : 1); });
      }
      const result = shape(list);
      const offset = Number(url.searchParams.get("offset") ?? 0), limit = Math.min(1000, Number(url.searchParams.get("limit") ?? 1000));
      if (offset > 0 && offset >= result.length && prefer.includes("count")) return send(res, 416, { code: "PGRST103", message: "Requested range not satisfiable" });
      const range = { "content-range": `${result.length ? `${offset}-${Math.min(offset + limit, result.length) - 1}` : "*"}/${prefer.includes("count") ? result.length : "*"}` };
      if (req.method === "HEAD") return send(res, 200, undefined, range);
      return respond(200, result.slice(offset, offset + limit), range);
    }
    return store.as(who, () => {
      const denied = () => { throw new DbError("42501", `new row violates row-level security policy for table "${table}"`, 403); };
      if (req.method === "POST") {
        const input = JSON.parse(body.toString()) as Row | Row[];
        const conflict = url.searchParams.get("on_conflict")?.split(",") ?? tables[table]!.key;
        const touched: Row[] = [];
        for (const item of Array.isArray(input) ? input : [input]) {
          if (!store.mayWrite(table, "POST", item, who)) denied();
          const same = prefer.includes("resolution") ? store.rows(table).find((r) => conflict.every((k) => r[k] === item[k])) : undefined;
          if (!same) touched.push(store.insert(table, item));
          else if (prefer.includes("merge")) touched.push(store.update(table, same, item));
        }
        return prefer.includes("return=representation") ? respond(201, shape(touched)) : send(res, 201);
      }
      const list = matches().filter((r) => store.mayWrite(table, req.method!, r, who));
      if (req.method === "PATCH") {
        const patch = JSON.parse(body.toString()) as Row, allowed = who.kind === "service" ? null : updatable[table];
        const extra = allowed && Object.keys(patch).find((k) => !allowed.has(k));
        if (extra) return send(res, 403, { code: "42501", message: `permission denied for column ${extra} of table ${table}` });
        for (const row of list) store.update(table, row, patch);
        return prefer.includes("return=representation") ? respond(200, shape(list)) : send(res, 204);
      }
      const result = shape(list);
      for (const row of list) store.remove(table, row);
      return prefer.includes("return=representation") ? respond(200, result) : send(res, 204);
    });
  }

  // ---------------------------------------------------------------- Auth
  function auth(req: IncomingMessage, res: ServerResponse, url: URL, body: Buffer) {
    const action = url.pathname.replace("/auth/v1/", "");
    const input = (body.length ? JSON.parse(body.toString()) : {}) as Record<string, string> & { data?: { full_name?: string } };
    const error = (status: number, code: string) => send(res, status, { code: status, error_code: code, msg: code });
    const who = caller(req);
    const me = who.kind === "user" ? users.find((u) => u.id === who.id) : undefined;
    const redirect_to = url.searchParams.get("redirect_to") ?? "";
    if (action.startsWith("admin/users")) {
      if (who.kind !== "service") return error(403, "not_admin");
      if (req.method === "POST") return users.some((u) => u.email === input.email) ? error(422, "email_exists") : send(res, 200, publicUser(addUser(input.email!, input.password!, "", true)));
      const id = action.split("/")[2], index = users.findIndex((u) => u.id === id);
      if (index < 0) return error(404, "user_not_found");
      if (req.method === "GET") return send(res, 200, publicUser(users[index]!));
      users.splice(index, 1);
      for (const row of store.rows("profiles").filter((p) => p.id === id)) store.remove("profiles", row);
      store.detach("users", id);
      return send(res, 200, {});
    }
    if (action === "token" && url.searchParams.get("grant_type") === "password") {
      const user = users.find((u) => u.email === input.email && u.password === input.password);
      if (!user) return error(400, "invalid_credentials");
      return user.confirmed ? send(res, 200, session(user)) : error(400, "email_not_confirmed");
    }
    if (action === "signup") {
      if (users.some((u) => u.email === input.email)) return send(res, 200, { ...publicUser({ id: randomUUID(), email: input.email!, password: "", confirmed: false, name: "" }), identities: [] });
      const user = addUser(input.email!, input.password!, input.data?.full_name ?? "", false);
      authMail.push({ to: user.email, type: "signup", token_hash: randomUUID(), redirect_to });
      return send(res, 200, publicUser(user));
    }
    if (action === "recover" || action === "resend") {
      if (users.some((u) => u.email === input.email)) authMail.push({ to: input.email!, type: action === "recover" ? "recovery" : "signup", token_hash: randomUUID(), redirect_to });
      return send(res, 200, {});
    }
    if (action === "verify") {
      const index = authMail.findIndex((m) => m.token_hash === input.token_hash && m.type === input.type);
      const user = users.find((u) => u.email === authMail[index]?.to);
      if (!user) return error(403, "otp_expired");
      authMail.splice(index, 1);
      user.confirmed = true;
      return send(res, 200, session(user));
    }
    if (action === "logout") return send(res, 204);
    if (action === "user") {
      if (!me) return error(401, "bad_jwt");
      if (req.method === "PUT" && input.password) me.password = input.password;
      return send(res, 200, publicUser(me));
    }
    return error(404, `not_imitated:${action}`);
  }

  // ---------------------------------------------------------------- Storage
  function storage(req: IncomingMessage, res: ServerResponse, url: URL, body: Buffer) {
    const path = decodeURIComponent(url.pathname.replace("/storage/v1/", ""));
    const who = caller(req);
    /** Same split as the policies in migration 5. */
    const mayChange = (bucket: string) => who.kind === "service" || (bucket === "artwork-images" ? store.staff(who) : bucket === "website-media" && store.admin(who));
    const mayRead = (bucket: string, name: string) => who.kind === "service" || store.staff(who) || (bucket === "commission-references" && who.kind === "user" && store.rows("custom_requests").some((r) => r.user_id === who.id && name.startsWith(`${String(r.id)}/`)));
    if (path === "bucket") return send(res, 200, Object.entries(buckets).map(([id, isPublic]) => ({ id, name: id, public: isPublic })));
    const read = /^object\/(public|sign)\/([^/]+)\/?(.*)$/.exec(path);
    if (read && ["GET", "HEAD"].includes(req.method!)) {
      const file = files.get(`${read[2]}/${read[3]}`);
      const allowed = read[1] === "public" ? buckets[read[2]!] : url.searchParams.get("token") === "signed";
      if (!file || !allowed) return send(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
      res.writeHead(200, { "content-type": file.type, "content-length": file.body.length, "cache-control": "max-age=3600" });
      return res.end(req.method === "HEAD" ? undefined : file.body);
    }
    if (read?.[1] === "sign" && req.method === "POST") {
      const { paths } = JSON.parse(body.toString()) as { paths: string[] };
      return send(res, 200, paths.map((p) => (mayRead(read[2]!, p) && files.has(`${read[2]}/${p}`) ? { path: p, error: null, signedURL: `/object/sign/${read[2]}/${p}?token=signed` } : { path: p, error: "Either the object does not exist or you do not have access to it", signedURL: null })));
    }
    const listing = /^object\/list\/([^/]+)$/.exec(path);
    if (listing) {
      if (!mayRead(listing[1]!, "")) return send(res, 200, []);
      const { prefix = "" } = JSON.parse(body.toString()) as { prefix?: string }, base = `${listing[1]}/${prefix && `${prefix.replace(/\/$/, "")}/`}`;
      const names = new Map<string, Row>();
      for (const [key, file] of files) if (key.startsWith(base)) { const [name, ...deeper] = key.slice(base.length).split("/"); names.set(name!, deeper.length ? { name, id: null, metadata: null } : { name, id: randomUUID(), created_at: new Date().toISOString(), metadata: { size: file.body.length, mimetype: file.type } }); }
      return send(res, 200, [...names.values()]);
    }
    const target = path.replace(/^object\//, "");
    if (!mayChange(target.split("/")[0]!)) return send(res, 400, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
    if (req.method === "POST" || req.method === "PUT") { files.set(target, { body, type: String(req.headers["content-type"]) }); return send(res, 200, { Key: target, Id: randomUUID() }); }
    if (req.method === "DELETE") { const removed = (JSON.parse(body.toString()) as { prefixes: string[] }).prefixes.filter((p) => files.delete(`${target}/${p}`)); return send(res, 200, removed.map((name) => ({ name }))); }
    return send(res, 404, { message: "not imitated" });
  }

  // ---------------------------------------------------------------- Test-only window into the fake
  function inspect(req: IncomingMessage, res: ServerResponse, url: URL, body: Buffer) {
    const what = url.pathname.replace("/_test/", "");
    if (what === "mail") return send(res, 200, authMail.filter((m) => m.to === url.searchParams.get("to")));
    if (what === "rows") return send(res, 200, store.rows(url.searchParams.get("table")!));
    if (what === "files") return send(res, 200, [...files.keys()]);
    if (what === "emails") return send(res, 200, emails);
    if (what === "pushes") return send(res, 200, pushes);
    if (what === "patch") { const { table, id, values } = JSON.parse(body.toString()) as { table: string; id: string; values: Row }; store.update(table, store.rows(table).find((r) => r.id === id)!, values); return send(res, 200, {}); }
    if (what === "drop-sockets") { for (const { socket } of listeners) socket.terminate(); return send(res, 200, {}); }
    if (what === "push-device") {
      const ecdh = createECDH("prime256v1"), publicKey = ecdh.generateKeys(), secret = randomBytes(16), id = randomUUID();
      pushDevices.set(id, { privateKey: ecdh.getPrivateKey(), auth: secret, gone: url.searchParams.has("gone") });
      return send(res, 200, { endpoint: `https://localhost:${PUSH_PORT}/${id}`, keys: { p256dh: publicKey.toString("base64url"), auth: secret.toString("base64url") } });
    }
    return send(res, 404, { message: "not found" });
  }

  function handler(serve: (req: IncomingMessage, res: ServerResponse, url: URL, body: Buffer) => unknown) {
    return (req: IncomingMessage, res: ServerResponse) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        try { serve(req, res, new URL(req.url!, "http://fake"), Buffer.concat(chunks)); }
        catch (error) {
          if (error instanceof DbError) return send(res, error.status, { code: error.code, message: error.message, details: null, hint: null });
          console.error("[fake-supabase]", req.method, req.url, error);
          send(res, 500, { message: String(error) });
        }
      });
    };
  }
  const server = createServer(handler((req, res, url, body) => {
    // The dashboard talks to Supabase from the browser for Realtime only, but auth may refresh too.
    if (req.method === "OPTIONS") return send(res, 204, undefined, { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" });
    if (url.pathname.startsWith("/rest/v1/")) return rest(req, res, url, body);
    if (url.pathname.startsWith("/auth/v1/")) return auth(req, res, url, body);
    if (url.pathname.startsWith("/storage/v1/")) return storage(req, res, url, body);
    if (url.pathname === "/resend/emails") {
      const email = JSON.parse(body.toString()) as Row;
      if (JSON.stringify(email.to).includes("undeliverable")) return send(res, 422, { statusCode: 422, name: "validation_error", message: "The recipient was refused (test)" });
      const id = randomUUID();
      emails.push({ id, ...email, idempotency_key: req.headers["idempotency-key"] });
      return send(res, 200, { id });
    }
    if (url.pathname.startsWith("/_test/")) return inspect(req, res, url, body);
    send(res, 404, { message: "not found" });
  }));

  // ---------------------------------------------------------------- Realtime (Phoenix messages, protocol 2.0.0)
  const sockets = new WebSocketServer({ server, path: "/realtime/v1/websocket" });
  sockets.on("connection", (socket) => {
    socket.on("message", (data: Buffer) => {
      const [joinRef, ref, topic, event, payload] = JSON.parse(data.toString()) as [string, string, string, string, { access_token?: string; config?: { postgres_changes?: { event: string; table: string }[] } }];
      const reply = (response: unknown) => socket.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response }]));
      if (event === "phx_join") {
        const changes = (payload.config?.postgres_changes ?? []).map((c, id) => ({ ...c, id: id + 1 }));
        listeners.push({ socket, topic, joinRef, who: bearer(payload.access_token), changes });
        reply({ postgres_changes: changes });
        socket.send(JSON.stringify([joinRef, null, topic, "system", { status: "ok", extension: "postgres_changes", channel: topic, message: "Subscribed to PostgreSQL" }]));
      } else if (event === "phx_leave") { listeners = listeners.filter((l) => l.socket !== socket || l.topic !== topic); reply({}); }
      else if (event === "access_token") { for (const l of listeners) if (l.socket === socket && l.topic === topic) l.who = bearer(payload.access_token); }
      else reply({});
    });
    socket.on("close", () => { listeners = listeners.filter((l) => l.socket !== socket); });
  });

  // ---------------------------------------------------------------- Push service (RFC 8291: only the device can read the message)
  function decrypt(body: Buffer, device: { privateKey: Buffer; auth: Buffer }) {
    const salt = body.subarray(0, 16), idLength = body[20]!, sender = body.subarray(21, 21 + idLength), content = body.subarray(21 + idLength);
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(device.privateKey);
    const ikm = hkdfSync("sha256", ecdh.computeSecret(sender), device.auth, Buffer.concat([Buffer.from("WebPush: info\0"), ecdh.getPublicKey(), sender]), 32);
    const key = Buffer.from(hkdfSync("sha256", Buffer.from(ikm), salt, "Content-Encoding: aes128gcm\0", 16)), nonce = Buffer.from(hkdfSync("sha256", Buffer.from(ikm), salt, "Content-Encoding: nonce\0", 12));
    const decipher = createDecipheriv("aes-128-gcm", key, nonce);
    decipher.setAuthTag(content.subarray(-16));
    const text = Buffer.concat([decipher.update(content.subarray(0, -16)), decipher.final()]);
    return JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString()) as unknown;
  }
  const push = createSecureServer({ key: readFileSync("tests/fake-supabase/localhost.key"), cert: readFileSync("tests/fake-supabase/localhost.crt") }, handler((req, res, url, body) => {
    const device = pushDevices.get(url.pathname.slice(1));
    if (!device || device.gone) return send(res, 410);
    if (!String(req.headers.authorization).startsWith("vapid ")) return send(res, 401);
    pushes.push({ endpoint: `https://localhost:${PUSH_PORT}${url.pathname}`, message: decrypt(body, device) });
    return send(res, 201);
  }));

  return new Promise<{ addUser: typeof addUser; insert: typeof store.insert; close: () => void }>((resolve) => push.listen(PUSH_PORT, "127.0.0.1", () => server.listen(port, "127.0.0.1", () => resolve({ addUser, insert: store.insert, close: () => { push.close(); server.close(); } }))));
}
