import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/auth-forms";
import { FormMessage } from "@/components/forms/feedback";
import { Logo } from "@/components/site/logo";
import { Stroke } from "@/components/ui/motion";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Dashboard sign in" };

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const user = await getUser();
  if (user?.isStaff) redirect("/admin");
  const forbidden = (await searchParams).error === "forbidden";
  return (
    <main className="on-wall relative grid min-h-dvh place-items-center overflow-hidden bg-linear-140 from-[#17553d] to-wall-deep px-4 py-10">
      <Stroke rotate={-20} className="-left-24 bottom-0 w-[36rem] opacity-15" /><Stroke rotate={14} className="-right-28 -top-8 w-[34rem] opacity-15" />
      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,rgb(226_183_101/0.22),transparent_60%)]" />
      <div className="relative w-full max-w-md rounded-3xl border border-gilt/50 bg-card p-6 text-ink shadow-panel sm:p-9">
        <div className="text-center"><Logo kind="main" eager /></div>
        <h1 className="mt-5 text-2xl">Sign in to the dashboard</h1>
        <p className="mb-6 mt-1.5 text-[0.9375rem] text-umber">For the artist and her team.</p>
        {!isSupabaseConfigured && process.env.NODE_ENV !== "production" && <div className="mb-5"><FormMessage>Supabase is not configured yet, so nobody can sign in. Follow SUPABASE_SETUP.md first.</FormMessage></div>}
        {forbidden && <div className="mb-5"><FormMessage>Your account does not have access to the dashboard.</FormMessage></div>}
        <LoginForm admin />
        <p className="mt-6 flex flex-wrap justify-between gap-x-5 border-t border-line pt-4 text-sm font-semibold"><Link href="/" className="text-brass hover:text-ink">Back to the website</Link><Link href="/forgot-password" className="text-brass hover:text-ink">Forgot password?</Link></p>
      </div>
    </main>
  );
}
