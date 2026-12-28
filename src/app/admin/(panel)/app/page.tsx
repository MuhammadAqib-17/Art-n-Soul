import type { Metadata } from "next";
import Image from "next/image";
import { InstallApp, PreferencesForm, PushControls } from "@/components/admin/pwa";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { brand, logos } from "@/config/brand";
import { requireStaff } from "@/lib/auth";
import { getPreferences } from "@/services/admin";
import { pushChannel } from "@/services/push";

export const metadata: Metadata = { title: "Install and alerts" };

export default async function AppPage() {
  const user = await requireStaff();
  const preferences = await getPreferences(user.id);
  return (
    <>
      <AdminHeader title="Install and alerts" text="Put the dashboard on your phone and hear about new orders when it is closed." />
      <div className="grid max-w-4xl gap-4">
        <Panel title="Install the dashboard"><div className="flex gap-5 p-5 max-sm:flex-col"><Image src={logos.app.small.src} alt="" width={72} height={72} className="size-18 shrink-0 rounded-2xl shadow-lift" /><InstallApp brandName={brand.name} /></div></Panel>
        <Panel title="Alerts on this device"><div className="p-5"><PushControls vapidKey={pushChannel.publicKey} enabled={pushChannel.enabled} configured={pushChannel.ready} /><p className="mt-4 text-sm text-umber">Alerts never show customer names, because they appear on a locked screen. Signing out turns them off on this device.</p></div></Panel>
        <Panel title="What to be told about"><div className="p-5"><PreferencesForm preferences={preferences} /></div></Panel>
      </div>
    </>
  );
}
