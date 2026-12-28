"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { requireUser, safeNext } from "@/lib/auth";
import { withinRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { addressSchema, forgotSchema, invalid, loginSchema, profileSchema, resetSchema, signupSchema, type FieldErrors } from "@/validations";

export type FormState = { ok?: boolean; message?: string; errors?: FieldErrors; values?: Record<string, string>; unconfirmed?: boolean };

const offline: FormState = { message: "Accounts are not available yet. Please try again later." };
const slowDown: FormState = { message: "Too many attempts. Please wait a few minutes and try again." };
const text = (form: FormData, key: string) => { const v = form.get(key); return typeof v === "string" ? v : ""; };
const callback = (next: string) => `${brand.siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`;

async function signIn(form: FormData): Promise<{ state: FormState } | { state: null; supabase: Awaited<ReturnType<typeof createClient>>; userId: string }> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  const values = { email: text(form, "email") };
  if (!parsed.success) return { state: { ...invalid(parsed.error), values } };
  if (!isSupabaseConfigured) return { state: { ...offline, values } };
  // Counted per visitor, so a stranger guessing passwords cannot lock the real owner out.
  const allowed = await Promise.all([withinRateLimit("login-ip", 30, 900), withinRateLimit("login-email", 10, 900, parsed.data.email, true)]);
  if (allowed.includes(false)) return { state: { ...slowDown, values } };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    const unconfirmed = error?.code === "email_not_confirmed";
    const unavailable = !error?.status || error.status >= 500;
    return { state: { values, unconfirmed, message: unconfirmed ? "Confirm your email address first. The link is in the email we sent you." : unavailable ? "Sign-in is unavailable right now. Please try again shortly." : "That email and password do not match." } };
  }
  return { state: null, supabase, userId: data.user.id };
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const result = await signIn(form);
  if (result.state) return result.state;
  redirect(safeNext(form.get("next")));
}

export async function adminLogin(_: FormState, form: FormData): Promise<FormState> {
  const result = await signIn(form);
  if (result.state) return result.state;
  const { data } = await result.supabase.from("user_roles").select("role").eq("user_id", result.userId).maybeSingle();
  if (data?.role !== "admin" && data?.role !== "staff") {
    await result.supabase.auth.signOut();
    return { message: "This account does not have access to the dashboard.", values: { email: text(form, "email") } };
  }
  redirect("/admin");
}

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  const values = { email: text(form, "email"), full_name: text(form, "full_name") };
  if (!parsed.success) return { ...invalid(parsed.error), values };
  if (!isSupabaseConfigured) return { ...offline, values };
  if (!(await withinRateLimit("signup", 8, 3600))) return { ...slowDown, values };
  const { email, password, full_name } = parsed.data;
  // Only a name is passed along. Roles are assigned by the database and cannot be requested.
  const { data, error } = await (await createClient()).auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo: callback(safeNext(form.get("next"))) } });
  if (error) {
    if (error.code === "weak_password") return { errors: { password: "Choose a stronger password that you do not use elsewhere." }, message: "Please check the highlighted fields.", values };
    if (error.code === "over_email_send_rate_limit") return { ...slowDown, values };
    if (error.code !== "user_already_exists") {
      console.error("[auth] signup", error.code ?? error.message);
      return { message: "Your account could not be created right now. Please try again.", values };
    }
  }
  if (data?.session) redirect(safeNext(form.get("next")));
  // Same answer whether or not the address is registered, so accounts cannot be discovered.
  return { ok: true, values };
}

export async function resendConfirmation(_: FormState, form: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  if (!isSupabaseConfigured) return offline;
  if (!(await withinRateLimit("resend", 4, 3600))) return slowDown;
  await (await createClient()).auth.resend({ type: "signup", email: parsed.data.email, options: { emailRedirectTo: callback("/account") } });
  return { ok: true, message: "If that address is waiting to be confirmed, a new link is on its way." };
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(form));
  const values = { email: text(form, "email") };
  if (!parsed.success) return { ...invalid(parsed.error), values };
  if (!isSupabaseConfigured) return { ...offline, values };
  const allowed = await Promise.all([withinRateLimit("forgot-ip", 10, 3600), withinRateLimit("forgot-email", 4, 3600, parsed.data.email)]);
  if (allowed.includes(false)) return { ...slowDown, values };
  const { error } = await (await createClient()).auth.resetPasswordForEmail(parsed.data.email, { redirectTo: callback("/reset-password") });
  if (error) console.error("[auth] reset email", error.code ?? error.message);
  return { ok: true, values };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = isSupabaseConfigured ? await createClient() : null;
  const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!supabase || !data.user) return { message: "This reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { errors: { password: "Choose a password you have not used here before." } };
    if (error.code === "weak_password") return { errors: { password: "Choose a stronger password that you do not use elsewhere." } };
    if (error.code === "reauthentication_needed") return { message: "For your security, request a new reset link and try again." };
    return { message: "Your password could not be changed. Request a new link and try again." };
  }
  // Anyone who was signed in with the old password is signed out.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/account?password=updated");
}

export async function logout() {
  if (isSupabaseConfigured) await (await createClient()).auth.signOut({ scope: "local" });
  redirect("/");
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = { full_name: text(form, "full_name"), phone: text(form, "phone"), city: text(form, "city") };
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ...invalid(parsed.error), values };
  const { error } = await (await createClient()).from("profiles").update(parsed.data).eq("id", user.id);
  if (error) { console.error("[account] profile", error.message); return { message: "Your details could not be saved. Please try again.", values }; }
  return { ok: true, message: "Your details are saved.", values };
}

export async function saveAddress(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/account/addresses");
  const values = Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string"));
  const parsed = addressSchema.safeParse(values);
  if (!parsed.success) return { ...invalid(parsed.error), values };
  const db = await createClient();
  const { count } = await db.from("customer_addresses").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 10) return { message: "You can keep up to ten addresses. Remove one first.", values };
  const { error } = await db.from("customer_addresses").insert({ ...parsed.data, user_id: user.id });
  if (error) { console.error("[account] address", error.message); return { message: "The address could not be saved. Please try again.", values }; }
  refresh();
  return { ok: true, message: "Address saved." };
}
export async function deleteAddress(form: FormData) {
  await requireUser("/account/addresses");
  const id = text(form, "id");
  if (/^[0-9a-f-]{36}$/.test(id)) await (await createClient()).from("customer_addresses").delete().eq("id", id);
  refresh();
}
export async function markMyNotificationsRead() {
  const user = await requireUser("/account/notifications");
  const db = await createClient();
  const { data } = await db.from("notifications").select("id").eq("user_id", user.id).limit(200);
  if (data?.length) await db.from("notification_reads").upsert(data.map((n) => ({ notification_id: n.id, user_id: user.id })), { ignoreDuplicates: true });
  refresh();
}
