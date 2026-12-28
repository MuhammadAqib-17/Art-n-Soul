import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { AddressForm } from "@/components/forms/auth-forms";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getAddresses } from "@/services/account";
import { deleteAddress } from "@/services/actions/auth";

export const metadata: Metadata = { title: "My addresses", robots: { index: false } };

export default async function AddressesPage() {
  const user = await requireUser("/account/addresses");
  const addresses = await getAddresses(user.id);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.35fr]">
      <section>
        <h1 className="title-md mb-4">Addresses</h1>
        {addresses.length ? (
          <ul className="grid gap-3">
            {addresses.map((a) => (
              <li key={a.id} className="panel flex items-start justify-between gap-4 p-4 sm:p-5">
                <span className="min-w-0"><strong className="flex items-center gap-2 font-semibold"><MapPin className="size-4 text-brass" aria-hidden />{a.label}</strong><span className="block text-[0.9375rem] text-umber">{a.full_name}, {a.phone}<br />{[a.address, a.city, a.postal_code].filter(Boolean).join(", ")}</span></span>
                <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><Button type="submit" variant="outline" size="sm" aria-label={`Remove ${a.label}`}>Remove</Button></form>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-2xl border border-dashed border-gilt px-5 py-8 text-center text-umber">Save an address and checkout fills it in for you.</p>}
      </section>
      <section className="panel p-5 sm:p-7"><h2 className="mb-5 text-xl">Add an address</h2><AddressForm key={addresses.length} defaults={{ full_name: user.name, phone: user.phone ?? "", city: user.city ?? "" }} /></section>
    </div>
  );
}
