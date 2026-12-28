import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/forms/auth-forms";
import { AuthShell } from "@/components/site/auth-shell";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return <AuthShell art={2} title="Forgot your password?" intro="Enter your email address and we will send a link to choose a new one."><ForgotForm /><p className="mt-6 text-sm text-umber">Remembered it? <Link href="/login" className="font-medium text-ink underline underline-offset-4">Sign in</Link></p></AuthShell>;
}
