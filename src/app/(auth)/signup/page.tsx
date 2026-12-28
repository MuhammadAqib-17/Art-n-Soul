import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/forms/auth-forms";
import { AuthShell } from "@/components/site/auth-shell";
import { getUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);
  return <AuthShell art={1} title="Keep the pieces you love" intro={<>An account saves your wishlist across devices and keeps your commission requests in one place. Already have one? <Link href="/login" className="font-medium text-ink underline underline-offset-4">Sign in</Link></>}><SignupForm next={next} /></AuthShell>;
}
