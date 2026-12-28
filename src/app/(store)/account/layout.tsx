import { AccountNav } from "@/components/site/account-nav";
import { Stroke } from "@/components/ui/motion";
import { Button, ButtonLink } from "@/components/ui/button";
import { getUser } from "@/lib/auth";
import { getNotifications } from "@/services/account";
import { logout } from "@/services/actions/auth";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) return children; // Each page sends visitors to sign in and back again.
  const first = user.name.split(" ")[0];
  const unread = (await getNotifications(user.id)).filter((n) => !n.read).length;
  return (
    <div className="shell pb-14 pt-6 sm:pt-9 lg:pb-20">
      <header className="on-wall relative flex flex-wrap items-center justify-between gap-x-8 gap-y-5 overflow-hidden rounded-3xl bg-linear-120 from-[#154b37] to-wall-deep px-5 py-6 text-white shadow-lift sm:px-9 sm:py-8">
        <Stroke rotate={-12} className="-right-10 -top-10 w-96 opacity-15" />
        <div className="relative flex min-w-0 items-center gap-4">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full border border-glow/60 bg-glow/15 font-display text-2xl font-semibold text-glow">{(first || user.email).charAt(0).toUpperCase()}</span>
          <div className="min-w-0"><p className="title-lg font-display font-semibold !leading-tight">{first ? `Hello, ${first}` : "My account"}</p><p className="break-all text-[0.9375rem] text-white/85">{user.email}</p></div>
        </div>
        <div className="relative flex flex-wrap gap-3">{user.isStaff && <ButtonLink href="/admin" size="sm" variant="paper">Open dashboard</ButtonLink>}<form action={logout}><Button type="submit" variant="outline-light" size="sm">Sign out</Button></form></div>
      </header>
      <div className="mt-5 grid gap-6 lg:mt-7 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-28 lg:self-start"><AccountNav unread={unread} /></div>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
