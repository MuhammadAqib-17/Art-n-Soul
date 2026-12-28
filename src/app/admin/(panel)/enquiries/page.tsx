import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { TableFilters } from "@/components/admin/controls";
import { FollowUp } from "@/components/admin/follow-up";
import { AdminEmpty, AdminError, AdminHeader, StatusText } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { requireStaff } from "@/lib/auth";
import { listEnquiries, listParams, pageHref } from "@/services/admin";
import { formatDate, whatsappLink } from "@/lib/format";

export const metadata: Metadata = { title: "Enquiries" };
const statuses = [{ value: "new", label: "New" }, { value: "in_progress", label: "In progress" }, { value: "closed", label: "Closed" }];

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  const user = await requireStaff();
  const raw = await searchParams;
  const params = listParams(raw);
  const list = await listEnquiries(params);
  return (
    <>
      <AdminHeader title="Enquiries" text="Messages from the contact form. Open one to reply, set its status or keep a note." />
      <TableFilters placeholder="Search enquiries" filters={[{ name: "status", label: "Status", options: statuses }]} />
      {!list.ok ? <AdminError detail={list.detail} /> : (
        <div className="panel divide-y divide-line overflow-hidden">
          {list.rows.map((e) => (
            <details key={e.id} className="group">
              <summary className="grid list-none items-center gap-x-5 gap-y-0.5 px-5 py-3.5 transition-colors hover:bg-linen/50 sm:grid-cols-[12rem_minmax(0,1fr)_auto_1.25rem] [&::-webkit-details-marker]:hidden">
                <span className={e.status === "new" ? "font-semibold" : "font-medium"}>{e.full_name}</span><span className="truncate text-umber">{e.subject || e.message}</span><span className="flex items-center gap-3 text-[0.8125rem] text-umber"><StatusText status={e.status === "closed" ? "completed" : e.status}>{statuses.find((s) => s.value === e.status)?.label}</StatusText>{formatDate(e.created_at)}</span><ChevronDown className="size-4.5 text-brass transition-transform duration-300 group-open:rotate-180 max-sm:hidden" aria-hidden />
              </summary>
              <div className="grid gap-8 border-t border-line bg-paper px-5 py-5 lg:grid-cols-[1fr_20rem]">
                <div className="min-w-0"><p className="whitespace-pre-wrap break-words">{e.message}</p>
                  {e.artwork && <p className="mt-4 text-sm">About <Link href={`/artwork/${e.artwork.slug}`} className="font-medium underline underline-offset-4">{e.artwork.title}</Link></p>}
                  <p className="mt-5 flex flex-wrap gap-2.5 text-[0.9375rem]"><a className={buttonClass("ink", "sm")} href={whatsappLink(e.phone, `Hello ${e.full_name}, thank you for your message.`)} target="_blank" rel="noreferrer">WhatsApp {e.phone}</a><a className={buttonClass("outline", "sm")} href={`tel:${e.phone}`}>Call</a>{e.email && <a className={`${buttonClass("outline", "sm")} break-all`} href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject || "your enquiry"}`)}`}>{e.email}</a>}</p></div>
                <FollowUp key={e.updated_at} canDelete={user.isAdmin} id={e.id} name={e.full_name} status={e.status} note={e.admin_note} />
              </div>
            </details>
          ))}
          {!list.rows.length && <AdminEmpty>{params.q || params.status ? "No enquiries match." : "No enquiries yet. They will arrive here from the contact form."}</AdminEmpty>}
        </div>
      )}
      {list.ok && <Pagination page={params.page} pages={list.pages} href={(n) => pageHref("/admin/enquiries", raw, n)} />}
    </>
  );
}
