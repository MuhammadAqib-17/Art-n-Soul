import type { Metadata } from "next";
import { Package, Phone, Truck, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { TrackForm } from "@/components/forms/track-form";

export const metadata: Metadata = { title: "Track an order", description: "See where your artwork is, or how your custom request is coming along.", alternates: { canonical: "/track" } };

const steps: [LucideIcon, string, string][] = [
  [Phone, "We confirm it with you", "The studio calls or messages before anything is sent."], [Package, "It is packed by hand", "The page shows when your piece is ready for the courier."], [Truck, "It travels to you", "You see the courier and the parcel number once it leaves."],
];

export default function TrackPage() {
  return (
    <>
      <PageHeader title="Where is *my artwork?*" eyebrow="Track an order" current="Track an order">Enter the number from your confirmation and the phone number you gave with it. It works for orders and for custom requests.</PageHeader>
      <div className="shell section grid gap-x-[4vw] gap-y-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="panel p-5 sm:p-8"><h2 className="title-md mb-5">Find it</h2><TrackForm /></div>
        <ol className="grid content-start gap-3">
          {steps.map(([Icon, title, text]) => <li key={title} className="flex gap-4 rounded-2xl bg-linen/60 p-4 sm:p-5"><span className="hm-coin !size-11"><Icon className="size-5" strokeWidth={1.6} aria-hidden /></span><span><span className="font-semibold">{title}</span><span className="mt-0.5 block text-[0.9375rem] text-umber">{text}</span></span></li>)}
        </ol>
      </div>
    </>
  );
}
