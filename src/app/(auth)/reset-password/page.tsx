import type { Metadata } from "next";
import { ResetForm } from "@/components/forms/auth-forms";
import { AuthShell } from "@/components/site/auth-shell";
import { ButtonLink } from "@/components/ui/button";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

/** Reached from the emailed link: /auth/confirm verifies it and opens a session first. */
export default async function ResetPasswordPage() {
  const user = await getUser();
  if (!user) return <AuthShell art={2} title="This link is no longer valid" intro="Reset links work once and expire after a while. Request a fresh one and open it from the newest email."><ButtonLink href="/forgot-password" className="w-full">Send a new link</ButtonLink></AuthShell>;
  return <AuthShell art={2} title="Choose a new password" intro={<>For {user.email}</>}><ResetForm /></AuthShell>;
}
