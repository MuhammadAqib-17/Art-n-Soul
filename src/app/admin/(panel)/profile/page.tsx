import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/forms/auth-forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const user = await requireStaff();
  return (
    <>
      <AdminHeader title="My profile" text={user.isAdmin ? "You are an administrator." : "You are staff."} />
      <Panel title="Your details" className="max-w-3xl"><div className="p-5"><ProfileForm profile={{ full_name: user.name, phone: user.phone, city: user.city, email: user.email }} /><p className="mt-6 border-t border-line pt-5"><Link href="/forgot-password" className="font-semibold text-brass hover:text-ink">Change your password</Link></p></div></Panel>
    </>
  );
}
