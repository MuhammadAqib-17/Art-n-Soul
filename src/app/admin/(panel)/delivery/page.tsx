import type { Metadata } from "next";
import { ResourceManager } from "@/components/admin/resource-manager";
import { DeliveryForm } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { getStoredSettings, listResource } from "@/services/admin";
import { mergeSettings } from "@/services/settings";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "Delivery" };

export default async function DeliveryPage() {
  await requireAdmin();
  const [stored, z, r] = await Promise.all([getStoredSettings(), listResource("delivery_zones"), listResource("delivery_rates")]);
  const zones = z as unknown as Tables<"delivery_zones">[], rates = r as unknown as Tables<"delivery_rates">[];
  return (
    <>
      <AdminHeader title="Delivery" text="The charge at checkout is the city’s own charge if it has one, then its zone’s, then the charge for other cities." />
      <div className="grid gap-7">
        <Panel title="General"><DeliveryForm delivery={mergeSettings(stored).delivery} /></Panel>
        <section><h2 className="mb-3 text-xl">Zones</h2>
          <ResourceManager kind="delivery_zones" one="zone" many="zones" deleteNote="Its cities are removed too and will use the charge for other cities." fields={[{ name: "name", label: "Name", type: "text", max: 80 }, { name: "charge", label: "Charge", type: "number" }, { name: "estimate", label: "Delivery time", type: "text", max: 120, optional: true, placeholder: "3 to 5 working days" }, { name: "position", label: "Position", type: "number" }, { name: "is_active", label: "In use", type: "checkbox", initial: true }]}
            rows={zones.map((x) => ({ id: x.id, title: x.name, note: `${formatPrice(x.charge)}${x.estimate ? `, ${x.estimate}` : ""}, ${rates.filter((c) => c.zone_id === x.id).length} cities`, status: x.is_active ? { text: "In use", tone: "on" } : { text: "Off", tone: "off" }, values: { ...x } }))} /></section>
        <section><h2 className="mb-3 text-xl">Cities</h2>
          <ResourceManager kind="delivery_rates" one="city" many="cities" canAdd={zones.length > 0} fields={[{ name: "city", label: "City", type: "text", max: 80 }, { name: "zone_id", label: "Zone", type: "select", options: zones.map((x) => ({ value: x.id, label: x.name })) }, { name: "charge", label: "Own charge", type: "number", optional: true, hint: "Blank uses the zone’s charge." }]}
            rows={rates.map((c) => ({ id: c.id, title: c.city, note: `${zones.find((x) => x.id === c.zone_id)?.name ?? ""}${c.charge !== null ? `, ${formatPrice(c.charge)}` : ""}`, values: { ...c } }))} /></section>
      </div>
    </>
  );
}
