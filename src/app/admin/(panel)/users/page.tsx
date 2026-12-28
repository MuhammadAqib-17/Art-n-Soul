import type { Metadata } from "next";
import { StatusSteps } from "@/components/admin/status-panel";
import { TeamForm } from "@/components/admin/team-form";
import { AdminHeader, Panel, StatusText } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { changeRole } from "@/services/actions/commerce";
import { listTeam } from "@/services/admin";

export const metadata: Metadata = { title: "Team" };

export default async function UsersPage() {
  const user = await requireAdmin();
  const team = await listTeam();
  return (
    <>
      <AdminHeader title="Team" text="Staff handle orders, requests, enquiries, customers, artworks and stock. Administrators can also change offers, website content, settings and this page." />
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_24rem]">
        <Panel title="People with access"><ul className="divide-y divide-line">{team.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-5 py-3.5"><span aria-hidden className="grid size-10 place-items-center rounded-full bg-sage font-display text-lg text-wall">{(p.name || p.email).charAt(0).toUpperCase()}</span><span className="min-w-0 flex-1 basis-48"><span className="font-semibold">{p.name || p.email}</span><span className="block break-all text-sm text-umber">{p.email}</span></span><StatusText status={p.role === "admin" ? "confirmed" : "closed"}>{p.role === "admin" ? "Administrator" : "Staff"}</StatusText>{p.id === user.id ? <span className="text-sm text-umber">You</span> : <StatusSteps key={p.role} action={changeRole.bind(null, p.email)} steps={[p.role === "admin" ? { value: "staff", label: "Make staff" } : { value: "admin", label: "Make administrator", note: "Administrators can change prices, settings and who has access." }, { value: "customer", label: "Remove access", danger: true, note: `${p.name || p.email} keeps a normal customer account.` }]} />}</li>)}</ul></Panel>
        <Panel title="Give someone access"><div className="p-5"><TeamForm /></div></Panel>
      </div>
    </>
  );
}
