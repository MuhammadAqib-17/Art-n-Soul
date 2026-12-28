import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/auth-forms";
import { FormMessage } from "@/components/forms/feedback";
import { AuthShell } from "@/components/site/auth-shell";
import { getUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
const problems: Record<string, string> = {
  link: "That link has expired or was already used. Sign in, or request a new one.",
  "reset-link": "That reset link has expired or was already used. Request a new one from “Forgot your password?”.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getUser()) redirect(next);
  const problem = typeof params.error === "string" ? problems[params.error] : undefined;
  return (
    <AuthShell title="Welcome back" intro={<>New here? <Link href={`/signup${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}`} className="font-medium text-ink underline underline-offset-4">Create an account</Link></>}>
      {problem && <div className="mb-5"><FormMessage>{problem}</FormMessage></div>}
      <LoginForm next={next} />
    </AuthShell>
  );
}
