import { cookies } from "next/headers";
import { AdminShell } from "@/components/admin/shell";
import { Logo, LogoPicture } from "@/components/site/logo";
import { showMockProducts } from "@/config/data-source";
import { requireStaff } from "@/lib/auth";
import { getBadges, getPreferences, getUnreadCount, listNotifications } from "@/services/admin";
import { housekeeping } from "@/services/events";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  housekeeping();
  const [badges, notifications, unread, { sound }, jar] = await Promise.all([getBadges(), listNotifications(user.id, 15), getUnreadCount(user.id), getPreferences(user.id), cookies()]);
  return (
    <AdminShell logo={<Logo href="/admin" on="dark" eager />} mark={<LogoPicture kind="mark" on="dark" alt="" />} name={user.name} email={user.email} isAdmin={user.isAdmin} narrow={jar.get("dashboard-rail")?.value === "1"} samples={showMockProducts} badges={badges} notifications={notifications} unread={unread} sound={sound}>
      {children}
    </AdminShell>
  );
}
