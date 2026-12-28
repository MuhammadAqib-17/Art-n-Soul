import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const types: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];

/**
 * Landing point for links in Supabase emails. Accepts both forms:
 *  - ?code=...              the default email templates (same browser only)
 *  - ?token_hash=...&type=  the recommended templates in SUPABASE_SETUP.md (any device)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = types.find((value) => value === params.get("type"));
  const next = type === "recovery" ? "/reset-password" : safeNext(params.get("next"));

  let confirmed = false;
  if (isSupabaseConfigured && (code || (tokenHash && type))) {
    const { auth } = await createClient();
    const { error } = code ? await auth.exchangeCodeForSession(code) : await auth.verifyOtp({ token_hash: tokenHash!, type: type! });
    confirmed = !error;
  }
  redirect(confirmed ? next : `/login?error=${next === "/reset-password" ? "reset-link" : "link"}`);
}
