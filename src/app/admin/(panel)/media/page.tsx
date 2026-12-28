import type { Metadata } from "next";
import Image from "next/image";
import { MediaItemActions, MediaUpload } from "@/components/admin/logs-buttons";
import { AdminEmpty, AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listMedia } from "@/services/admin";

export const metadata: Metadata = { title: "Media library" };

export default async function MediaPage() {
  await requireAdmin();
  const files = await listMedia();
  return (
    <>
      <AdminHeader title="Media library" text="Images for banners and the website. Artwork photographs are kept with each artwork, and customers’ reference photographs stay private with their requests." />
      <MediaUpload />
      {!files.length ? <div className="panel"><AdminEmpty>No images yet.</AdminEmpty></div> : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">{files.map((f) => <li key={f.path} className="panel overflow-hidden"><span className="relative block aspect-[4/3] bg-linen"><Image src={f.url} alt="" fill sizes="(min-width: 1280px) 16vw, 45vw" className="object-contain" /></span><span className="flex flex-wrap items-center justify-between pl-3"><span className="text-[0.8125rem] text-umber">{Math.max(1, Math.round(f.size / 1024))} KB</span><span className="flex"><MediaItemActions path={f.path} url={f.url} /></span></span></li>)}</ul>
      )}
    </>
  );
}
