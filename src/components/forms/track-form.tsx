"use client";

import { useRouter } from "next/navigation";
import { requestStatusLabels } from "@/config/statuses";
import { useSubmit } from "@/hooks/use-submit";
import { formatDate } from "@/lib/format";
import type { RequestStatus } from "@/types/database";
import { trackSchema } from "@/validations";
import { Button } from "../ui/button";
import { Input } from "../ui/field";
import { FormMessage } from "./feedback";

type Found = { kind: "order"; token: string } | { kind: "request"; request: { reference: string; artwork_type: string; status: RequestStatus; estimated_completion: string | null; created_at: string } };

export function TrackForm() {
  const router = useRouter();
  const { status, errors, message, data, onSubmit, formRef, reset } = useSubmit<Found>(
    trackSchema,
    (form) => fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(form)) }),
    { onDone: (found) => { if (found.kind === "order") router.push(`/order/${found.token}`); } },
  );
  if (data?.kind === "request") {
    const r = data.request;
    return (
      <div role="status" className="animate-page rounded-2xl bg-linen px-6 py-7">
        <p className="text-sm text-umber">Custom request {r.reference}</p>
        <h2 className="title-md mt-1">{requestStatusLabels[r.status]}</h2>
        <p className="mt-3 text-umber">{r.artwork_type}, sent {formatDate(r.created_at)}.{r.estimated_completion && ` Expected to be ready around ${formatDate(r.estimated_completion)}.`}</p>
        <Button variant="outline" size="sm" className="mt-6" onClick={reset}>Check another number</Button>
      </div>
    );
  }
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-5">
      <Input label="Order or request number" name="order_number" required autoCapitalize="characters" autoComplete="off" placeholder="ORD-260214-7KQ2MX" error={errors.order_number} />
      <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" required placeholder="0300 1234567" error={errors.phone} hint="The number you gave when you ordered." />
      <FormMessage>{message}</FormMessage>
      <Button type="submit" pending={status !== "idle"} className="sm:justify-self-start">Find it</Button>
    </form>
  );
}
