"use client";

import { useState } from "react";
import type { ActionResult } from "@/validations";
import { Button } from "../ui/button";
import { Textarea } from "../ui/field";
import { Sheet } from "../ui/sheet";
import { useAction } from "./controls";

type Step = { value: string; label: string; note?: string; danger?: boolean; needsReason?: boolean };

/** Buttons for the steps that are possible now. Risky ones ask first. */
export function StatusSteps({ steps, action }: { steps: Step[]; action: (status: string, reason?: string) => Promise<ActionResult> }) {
  const { pending, perform } = useAction();
  const [asking, setAsking] = useState<Step | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!steps.length) return <p className="text-[0.9375rem] text-umber">Nothing more to do here.</p>;
  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        {steps.map((s, i) => <Button key={s.value} size="sm" variant={s.danger ? "outline" : i === 0 ? "ink" : "outline"} pending={pending && !open} className={s.danger ? "!border-madder/50 text-madder hover:!bg-madder hover:text-white" : ""}
          onClick={() => { if (s.danger || s.note) { setAsking(s); setReason(""); setOpen(true); } else perform(() => action(s.value)); }}>{s.label}</Button>)}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} side="center" label={asking?.label ?? "Confirm"} className="!h-auto rounded-2xl border border-line bg-card p-6 shadow-panel sm:p-7">
        {asking && (
          <form onSubmit={(e) => { e.preventDefault(); perform(() => action(asking.value, reason), () => setOpen(false)); }}>
            <h2 className="text-xl">{asking.label}?</h2>{asking.note && <p className="mt-2 text-umber">{asking.note}</p>}
            {asking.needsReason && <Textarea label="Reason" required rows={3} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} className="!min-h-24" wrapClass="mt-4" />}
            <div className="mt-6 flex justify-end gap-2.5"><Button size="sm" variant="outline" onClick={() => setOpen(false)}>Go back</Button><Button type="submit" size="sm" variant={asking.danger ? "danger" : "ink"} pending={pending} disabled={asking.needsReason && reason.trim().length < 2}>{asking.label}</Button></div>
          </form>
        )}
      </Sheet>
    </>
  );
}
