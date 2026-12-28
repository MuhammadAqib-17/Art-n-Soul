"use client";

import Link from "next/link";
import { useActionState } from "react";
import { adminLogin, forgotPassword, login, resendConfirmation, resetPassword, saveAddress, signup, updateProfile, type FormState } from "@/services/actions/auth";
import { Button } from "../ui/button";
import { Input, PasswordInput } from "../ui/field";
import { FormMessage, FormSuccess } from "./feedback";

const empty: FormState = {};
const textLink = "font-medium text-ink underline underline-offset-4 hover:text-brass";

export function LoginForm({ next, admin = false }: { next?: string; admin?: boolean }) {
  const [state, action, pending] = useActionState(admin ? adminLogin : login, empty);
  const [resent, resend, resending] = useActionState(resendConfirmation, empty);
  return (
    <div className="grid gap-5">
      <form action={action} noValidate className="grid gap-5">
        {next && <input type="hidden" name="next" value={next} />}
        <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.values?.email} error={state.errors?.email} />
        <PasswordInput label="Password" name="password" autoComplete="current-password" required error={state.errors?.password} />
        {!admin && <Link href="/forgot-password" className="-mt-2 justify-self-end text-sm underline underline-offset-4 hover:text-brass">Forgot your password?</Link>}
        {!state.errors && <FormMessage>{state.message}</FormMessage>}
        <Button type="submit" pending={pending}>{pending ? "Signing in" : "Sign in"}</Button>
      </form>
      {state.unconfirmed && (
        <form action={resend} className="grid gap-3">
          <input type="hidden" name="email" value={state.values?.email ?? ""} />
          <FormMessage tone={resent.ok ? "success" : "error"}>{resent.message}</FormMessage>
          {!resent.ok && <Button type="submit" variant="outline" size="sm" pending={resending}>Send the confirmation email again</Button>}
        </form>
      )}
    </div>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signup, empty);
  if (state.ok) return <FormSuccess title="Check your email"><p>If {state.values?.email} can be used for a new account, a confirmation link is on its way. Open it to finish. If you already have an account, <Link href="/login" className={textLink}>sign in</Link> instead.</p></FormSuccess>;
  return (
    <form action={action} noValidate className="grid gap-5">
      {next && <input type="hidden" name="next" value={next} />}
      <Input label="Full name" name="full_name" autoComplete="name" required defaultValue={state.values?.full_name} error={state.errors?.full_name} />
      <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      <PasswordInput label="Password" name="password" autoComplete="new-password" required error={state.errors?.password} hint="At least 10 characters, with a letter and a number." />
      {!state.errors && <FormMessage>{state.message}</FormMessage>}
      <Button type="submit" pending={pending}>{pending ? "Creating account" : "Create account"}</Button>
      <p className="text-[0.8125rem] text-umber">By creating an account you accept the <Link href="/terms" className="underline underline-offset-2">terms</Link> and <Link href="/privacy" className="underline underline-offset-2">privacy policy</Link>.</p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPassword, empty);
  if (state.ok) return <FormSuccess title="Check your email"><p>If there is an account for {state.values?.email}, a link to choose a new password is on its way. It works once and expires.</p></FormSuccess>;
  return (
    <form action={action} noValidate className="grid gap-5">
      <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      {!state.errors && <FormMessage>{state.message}</FormMessage>}
      <Button type="submit" pending={pending}>{pending ? "Sending link" : "Send reset link"}</Button>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPassword, empty);
  return (
    <form action={action} noValidate className="grid gap-5">
      <PasswordInput label="New password" name="password" autoComplete="new-password" required error={state.errors?.password} hint="At least 10 characters, with a letter and a number." />
      <PasswordInput label="Repeat new password" name="confirm" autoComplete="new-password" required error={state.errors?.confirm} />
      {!state.errors && <FormMessage>{state.message}</FormMessage>}
      <Button type="submit" pending={pending}>{pending ? "Saving" : "Save new password"}</Button>
    </form>
  );
}

export function ProfileForm({ profile }: { profile: { full_name: string; phone: string | null; city: string | null; email: string } }) {
  const [state, action, pending] = useActionState(updateProfile, empty);
  const value = (key: "full_name" | "phone" | "city") => state.values?.[key] ?? profile[key] ?? "";
  return (
    <form action={action} noValidate className="grid gap-5 sm:grid-cols-2">
      <Input label="Full name" name="full_name" autoComplete="name" required defaultValue={value("full_name")} error={state.errors?.full_name} />
      <Input label="Email" type="email" value={profile.email} readOnly className="!bg-linen text-umber" />
      <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" optional defaultValue={value("phone")} error={state.errors?.phone} />
      <Input label="City" name="city" autoComplete="address-level2" optional defaultValue={value("city")} error={state.errors?.city} />
      <div className="grid gap-4 sm:col-span-2">{!state.errors && <FormMessage tone={state.ok ? "success" : "error"}>{state.message}</FormMessage>}<Button type="submit" pending={pending} className="sm:justify-self-start">Save details</Button></div>
    </form>
  );
}

export function AddressForm({ defaults }: { defaults: { full_name: string; phone: string; city: string } }) {
  const [state, action, pending] = useActionState(saveAddress, empty);
  const value = (key: string) => state.values?.[key] ?? (defaults as Record<string, string>)[key] ?? "";
  return (
    <form action={action} noValidate className="grid gap-5 sm:grid-cols-2">
      <Input label="Name for this address" name="label" required placeholder="Home" maxLength={40} defaultValue={value("label")} error={state.errors?.label} />
      <Input label="Full name" name="full_name" autoComplete="name" required defaultValue={value("full_name")} error={state.errors?.full_name} />
      <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" required defaultValue={value("phone")} error={state.errors?.phone} />
      <Input label="City" name="city" autoComplete="address-level2" required defaultValue={value("city")} error={state.errors?.city} />
      <Input label="Full address" name="address" autoComplete="street-address" required wrapClass="sm:col-span-2" defaultValue={value("address")} error={state.errors?.address} />
      <Input label="Postal code" name="postal_code" autoComplete="postal-code" optional defaultValue={value("postal_code")} error={state.errors?.postal_code} />
      <div className="grid gap-4 sm:col-span-2">{!state.errors && <FormMessage tone={state.ok ? "success" : "error"}>{state.message}</FormMessage>}<Button type="submit" pending={pending} className="sm:justify-self-start">Save address</Button></div>
    </form>
  );
}
