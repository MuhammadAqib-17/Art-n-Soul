/**
 * The two optional channels, read from the environment. Each has its own switch and its own
 * keys, and neither looks at the other. Live dashboard updates need no switch: they come
 * straight from Supabase. Server only: this reads private keys.
 */
type Env = Record<string, string | undefined>;
const text = (env: Env, name: string) => env[name]?.trim() ?? "";
const missing = (env: Env, names: string[]) => names.filter((n) => !text(env, n)).map((n) => `${n} is empty`);
/** Only "true" and "false" count. Anything else, or nothing, means the usual setting. */
const flag = (env: Env, name: string, usual: boolean) => ({ true: true, false: false })[text(env, name).toLowerCase()] ?? usual;

const address = String.raw`[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+`;
const sender = new RegExp(`^(${address}|[^<>]*<${address}>)$`);

export function readEmailChannel(env: Env) {
  const enabled = flag(env, "RESEND_EMAIL_ENABLED", false);
  const key = text(env, "RESEND_API_KEY"), from = text(env, "RESEND_FROM_EMAIL"), admin = text(env, "ADMIN_NOTIFICATION_EMAIL");
  // While email is off nobody is asked for these, so nothing counts as a problem.
  const problems = enabled ? missing(env, ["RESEND_API_KEY", "RESEND_FROM_EMAIL"]) : [];
  if (enabled && from && !sender.test(from)) problems.push('RESEND_FROM_EMAIL must look like "Store name <orders@yourdomain.com>"');
  return { enabled, ready: enabled && !problems.length, problems, key, from, admin };
}

export function readPushChannel(env: Env) {
  const enabled = flag(env, "PUSH_NOTIFICATIONS_ENABLED", true);
  const problems = enabled ? missing(env, ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"]) : [];
  return { enabled, ready: enabled && !problems.length, problems, publicKey: text(env, "NEXT_PUBLIC_VAPID_PUBLIC_KEY"), privateKey: text(env, "VAPID_PRIVATE_KEY"), subject: text(env, "VAPID_SUBJECT") };
}

export const EMAIL_OFF = "Email notifications are disabled.";
export const PUSH_OFF = "Push notifications are disabled.";
