import type { Metadata } from "next";
import { Brush } from "lucide-react";
import { FormMessage } from "@/components/forms/feedback";
import { EmptyState } from "@/components/site/notice";
import { ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { requestStatusLabels } from "@/config/statuses";
import { requireUser } from "@/lib/auth";
import { formatDate, formatPrice } from "@/lib/format";
import { getRequests, signReferences } from "@/services/account";

export const metadata: Metadata = { title: "My custom requests", robots: { index: false } };

export default async function RequestsPage() {
  const { requests, failed } = await getRequests((await requireUser("/account/requests")).id);
  const url = new Map((await signReferences(requests.flatMap((r) => r.images))).map((s) => [s.path, s.url]));
  return (
    <>
      <h1 className="title-md mb-4">Custom requests</h1>
      {failed ? <FormMessage>Your requests could not be loaded. Please refresh the page.</FormMessage> : !requests.length ? (
        <EmptyState icon={Brush} title="No requests yet" text="Requests you send while signed in appear here, with their progress."><ButtonLink href="/custom-art">Request custom artwork</ButtonLink></EmptyState>
      ) : (
        <ul className="grid gap-4">
          {requests.map((r) => (
            <li key={r.id} className="panel grid gap-x-8 gap-y-4 p-5 sm:p-6 xl:grid-cols-[1fr_1.7fr]">
              <div>
                <h2 className="text-xl">{r.artwork_type}</h2><p className="text-sm text-umber">{r.reference}, {formatDate(r.created_at)}</p><p className="mt-2.5"><StatusBadge status={r.status}>{requestStatusLabels[r.status]}</StatusBadge></p>
                {r.agreed_price !== null && <p className="mt-3 rounded-lg bg-linen/70 px-3 py-2 text-sm font-medium">Agreed price {formatPrice(r.agreed_price)}{r.delivery_charge ? `, plus ${formatPrice(r.delivery_charge)} delivery` : ""}</p>}
                {r.estimated_completion && <p className="mt-2 text-sm">Ready around {formatDate(r.estimated_completion)}</p>}
              </div>
              <div>
                <p className="max-w-[70ch] whitespace-pre-line">{r.description}</p>
                <p className="mt-2 text-sm text-umber">{[r.artwork_title && `Inspired by ${r.artwork_title}`, r.dimensions, r.budget].filter(Boolean).join(", ")}</p>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed URLs expire and must not be cached by the image optimiser */}
                {r.images.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{r.images.map((p, i) => url.get(p) && <img key={p} src={url.get(p)} alt={`Your reference ${i + 1}`} loading="lazy" className="size-20 rounded-lg object-cover" />)}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
