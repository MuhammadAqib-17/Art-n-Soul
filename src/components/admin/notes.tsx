"use client";

import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import { addNote, deleteNote } from "@/services/actions/commerce";
import { Button } from "../ui/button";
import { Textarea } from "../ui/field";
import { DeleteButton, useAction } from "./controls";
import { Panel } from "./ui";

type Note = { id: string; body: string; author_id: string | null; author_name: string; created_at: string };

export function Notes({ entity, id, notes, userId }: { entity: "order" | "request" | "customer"; id: string; notes: Note[]; userId: string }) {
  const { pending, perform } = useAction();
  const [body, setBody] = useState("");
  return (
    <Panel title="Private notes">
      <form className="grid gap-3 p-5" onSubmit={(e) => { e.preventDefault(); if (body.trim()) perform(() => addNote({ entity, entity_id: id, body }), () => setBody("")); }}>
        <Textarea label="Add a note" rows={2} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} className="!min-h-20" hint="Only people with dashboard access can read notes." />
        <Button type="submit" size="sm" variant="outline" pending={pending} disabled={!body.trim()} className="justify-self-start">Add note</Button>
      </form>
      {notes.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {notes.map((n) => <li key={n.id} className="flex items-start gap-3 py-3 pl-5 pr-2"><div className="min-w-0 flex-1"><p className="whitespace-pre-wrap break-words">{n.body}</p><p className="mt-1 text-[0.8125rem] text-umber">{n.author_name}, {formatDateTime(n.created_at)}</p></div>{n.author_id === userId && <DeleteButton compact name="this note" description="The note will be removed for good." action={() => deleteNote(n.id)} />}</li>)}
        </ul>
      )}
    </Panel>
  );
}
