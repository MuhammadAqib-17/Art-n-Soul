import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/env";

export type SessionUser = { id: string; email: string; name: string; phone: string; city: string; isAdmin: boolean; isStaff: boolean };

/** The signed-in user, verified with Supabase Auth. Cached for one request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!data.user) return null;
  const [profile, role] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, city").eq("id", data.user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle(),
  ]);
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    name: profile.data?.full_name ?? "",
    phone: profile.data?.phone ?? "",
    city: profile.data?.city ?? "",
    isAdmin: role.data?.role === "admin",
    isStaff: role.data?.role === "admin" || role.data?.role === "staff",
  };
});

export async function requireUser(returnTo = "/account") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** Call in every dashboard page and action, not only in the layout. */
export async function requireStaff() {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  if (!user.isStaff) redirect("/admin/login?error=forbidden");
  return user;
}
/** For what only administrators may do: money rules, website content, settings and people. */
export async function requireAdmin() {
  const user = await requireStaff();
  if (!user.isAdmin) redirect("/admin?denied=1");
  return user;
}

/** Only ever redirect to a path on this site. */
export function safeNext(value: unknown, fallback = "/account") {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "http://internal");
    return url.origin === "http://internal" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
