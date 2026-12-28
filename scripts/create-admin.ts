/**
 * Creates the first administrator, or promotes an existing account.
 *   npm run admin:create                    uses ADMIN_EMAIL from .env
 *   npm run admin:create -- someone@x.com   any other address
 * A new account gets a password you type (hidden), or a random one shown once.
 */
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { env, must, secretClient, stop } from "./lib";

const email = (process.argv[2] ?? env("ADMIN_EMAIL")).trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) stop(`"${email}" is not an email address.`);
const db = secretClient();

function askHidden(question: string) {
  return new Promise<string>((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    const out = rl as unknown as { _writeToOutput: (text: string) => void };
    out._writeToOutput = (text) => { if (!muted) process.stdout.write(text); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); });
    muted = true;
  });
}

const profile = await db.from("profiles").select("id").eq("email", email).maybeSingle();
if (profile.error) must("Reading profiles", profile);
let id = profile.data?.id;

if (!id) {
  const typed = process.env.ADMIN_PASSWORD ?? (process.stdin.isTTY ? await askHidden("Choose a password (at least 10 characters), or press Enter for a random one: ") : "");
  if (typed && (typed.length < 10 || typed.length > 72)) stop("Use a password of 10 to 72 characters.");
  const password = typed || randomBytes(15).toString("base64url");
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) stop(`The account could not be created: ${error?.message ?? "unknown error"}`);
  id = data.user.id;
  console.log(`\n  Account created for ${email}.`);
  if (!typed) console.log(`  Password (shown once, save it now): ${password}`);
}
must("Granting the role", await db.from("user_roles").upsert({ user_id: id, role: "admin" }).select("role"));
console.log(`\n  ✓ ${email} is an administrator. Sign in at /admin/login\n`);
