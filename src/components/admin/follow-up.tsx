"use client";

import { useState } from "react";
import { deleteEnquiry, updateEnquiry } from "@/services/actions/admin";
import type { EnquiryStatus } from "@/types/database";
import { Button } from "../ui/button";
import { Select, Textarea } from "../ui/field";
import { DeleteButton, useAction } from "./controls";

export function FollowUp({ id, name, status, note, canDelete }: { id: string; name: string; status: EnquiryStatus; note: string; canDelete: boolean }) {
  const { pending, perform } = useAction();
  const [state, setState] = useState({ status, note });
  return (
    <div className="grid content-start gap-4">
      <Select label="Status" value={state.status} onChange={(e) => setState({ ...state, status: e.target.value as EnquiryStatus })}><option value="new">New</option><option value="in_progress">In progress</option><option value="closed">Closed</option></Select>
      <Textarea label="Private note" rows={3} value={state.note} maxLength={4000} onChange={(e) => setState({ ...state, note: e.target.value })} className="!min-h-24" hint="Only visible in this dashboard." />
      <div className="flex flex-wrap gap-2.5"><Button size="sm" pending={pending} onClick={() => perform(() => updateEnquiry(id, state))}>Save</Button>{canDelete && <DeleteButton name={`the enquiry from ${name}`} description="The message will be removed for good." action={() => deleteEnquiry(id)} />}</div>
    </div>
  );
}
