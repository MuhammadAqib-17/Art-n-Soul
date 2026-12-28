import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { LogoPicture } from "@/components/site/logo";
import { brand, envContact } from "@/config/brand";
import { requireAdmin } from "@/lib/auth";
import { getStoredSettings } from "@/services/admin";
import { mergeSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Settings" };

const parts = [["contact", "Contact"], ["announcement", "Announcement"], ["words", "Words"], ["invitation", "Invitation"], ["policies", "Policies"], ["search", "Search and email"], ["brand", "Brand"]];

export default async function SettingsPage() {
  await requireAdmin();
  const settings = mergeSettings(await getStoredSettings());
  const preview = <span className="flex flex-wrap gap-2.5"><span className="rounded-xl border border-line bg-paper px-4 py-2.5"><LogoPicture className="h-10" /></span><span className="rounded-xl bg-wall-deep px-4 py-2.5"><LogoPicture on="dark" className="h-10" alt="" /></span></span>;
  const identity: [string, ReactNode][] = [["Brand name", brand.name], ["Tagline", brand.tagline || "Not set"], ["Logo", preview], ["Currency", brand.currency], ["Website address", brand.siteUrl]];
  return (
    <>
      <AdminHeader title="Settings" text="Contact details, words and policies for the whole website." />
      <div className="grid items-start gap-4 xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-6">
        <nav aria-label="Settings sections" className="no-scrollbar max-xl:-mx-4 max-xl:overflow-x-auto max-xl:px-4 xl:sticky xl:top-22">
          <ul className="flex gap-2 xl:panel xl:grid xl:gap-0.5 xl:p-2">{parts.map(([id, label]) => <li key={id}><a href={`#${id}`} className="flex min-h-11 items-center whitespace-nowrap rounded-xl px-3.5 text-[0.9375rem] font-medium transition-colors hover:bg-linen max-xl:border max-xl:border-line max-xl:bg-card">{label}</a></li>)}</ul>
        </nav>
        <div className="grid min-w-0 max-w-5xl gap-4">
        <SettingsForm settings={settings} env={envContact} />
        <Panel id="brand" title="Brand identity"><div className="p-5"><p className="mb-4 text-[0.9375rem] text-umber">These are set in the environment file, not here, so the whole website always agrees on them. The README explains how to change them.</p><dl className="border-t border-line text-[0.9375rem]">{identity.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 border-b border-line py-2.5 last:border-0"><dt className="text-umber">{k}</dt><dd className="break-all">{v}</dd></div>)}</dl></div></Panel>
        </div>
      </div>
    </>
  );
}
