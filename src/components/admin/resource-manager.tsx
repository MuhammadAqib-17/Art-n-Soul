"use client";

import Image from "next/image";
import { Pencil, Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { deleteResource, saveResource } from "@/services/actions/commerce";
import type { FieldErrors, ResourceKind } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Input, Select, Textarea } from "../ui/field";
import { Sheet } from "../ui/sheet";
import { DeleteButton, useAction } from "./controls";
import { StatusBadge } from "../ui/status-badge";
import { SheetFields, SheetFoot, SheetHead } from "./sheet-parts";
import { ImageUpload } from "./image-upload";
import { AdminEmpty } from "./ui";

type Value = string | number | boolean | null;
export type Field = {
  name: string; label: string; type: "text" | "textarea" | "number" | "select" | "checkbox" | "date" | "image";
  hint?: string; optional?: boolean; placeholder?: string; max?: number; options?: { value: string; label: string }[];
  /** Shown only while another field has one of these values. */
  when?: { field: string; is: string[] }; initial?: Value;
};
export type ResourceRow = { id: string; title: string; note: string; status?: { text: string; tone: "on" | "off" | "wait" }; imageUrl?: string | null; imageUrls?: Record<string, string | null>; values: Record<string, Value> };
type Props = { kind: ResourceKind; one: string; many: string; rows: ResourceRow[]; fields: Field[]; canAdd?: boolean; canDelete?: boolean; deleteNote?: string };

const pad = (n: number) => String(n).padStart(2, "0");
/** Stored in UTC, edited in the time of the person looking at it. */
const toLocal = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const tones = { on: "completed", off: "closed", wait: "new" };

/** One list and one editor for every simple kind of record. The fields come from the page. */
export function ResourceManager({ kind, one, many, rows, fields, canAdd = true, canDelete = true, deleteNote = "It will be removed for good." }: Props) {
  const [editing, setEditing] = useState<{ row: ResourceRow | null; key: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const wanted = find.trim().toLowerCase();
  const shown = wanted ? rows.filter((r) => `${r.title} ${r.note}`.toLowerCase().includes(wanted)) : rows;
  const edit = (row: ResourceRow | null) => { setEditing({ row, key: Date.now() }); setOpen(true); };
  return (
    <>
      {(canAdd || rows.length > 8) && (
        <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
          {rows.length > 8 && <span className="relative min-w-0 flex-1 basis-56 sm:max-w-sm"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-umber" aria-hidden /><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Find in ${rows.length} ${many}`} aria-label="Find in this list" className="field !min-h-11 !pl-10" /></span>}
          {canAdd && <Button size="sm" onClick={() => edit(null)} className="ml-auto"><Plus className="size-4" aria-hidden />Add {one}</Button>}
        </div>
      )}
      <ul className="adm-list panel overflow-hidden">
        {shown.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 pl-5 pr-3">
            {row.imageUrl !== undefined && <span className="adm-thumb h-14 w-20">{row.imageUrl && <Image src={row.imageUrl} alt="" fill sizes="80px" className="object-cover" />}</span>}
            <div className="min-w-0 flex-1 basis-40"><p className="break-words font-semibold leading-snug">{row.title}</p><p className="mt-0.5 line-clamp-2 text-sm text-umber">{row.note}</p></div>
            {row.status && <StatusBadge status={tones[row.status.tone]}>{row.status.text}</StatusBadge>}
            <div className="flex"><button type="button" onClick={() => edit(row)} aria-label={`Edit ${row.title}`} className="grid size-11 place-items-center rounded-lg text-umber transition-colors hover:bg-linen hover:text-ink"><Pencil className="size-4.5" strokeWidth={1.6} /></button>{canDelete && <DeleteButton compact name={row.title} description={deleteNote} action={() => deleteResource(kind, row.id)} />}</div>
          </li>
        ))}
        {!shown.length && <li><AdminEmpty>{rows.length ? "Nothing in this list matches." : `No ${many} yet.`}</AdminEmpty></li>}
      </ul>
      <Sheet open={open} onClose={() => setOpen(false)} side="right" label={editing?.row ? `Edit ${editing.row.title}` : `Add ${one}`} className="overflow-y-auto bg-card">
        {editing && <ResourceForm key={editing.key} kind={kind} one={one} row={editing.row} fields={fields} nextPosition={rows.length + 1} onClose={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}

function ResourceForm({ kind, one, row, fields, nextPosition, onClose }: { kind: ResourceKind; one: string; row: ResourceRow | null; fields: Field[]; nextPosition: number; onClose: () => void }) {
  const { pending, perform } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [values, setValues] = useState<Record<string, Value>>(() => Object.fromEntries(fields.map((f) => {
    const stored = row ? row.values[f.name] : f.initial ?? (f.name === "position" ? nextPosition : f.type === "checkbox" ? false : f.type === "select" ? f.options?.[0]?.value ?? "" : null);
    return [f.name, f.type === "date" && stored ? toLocal(String(stored)) : stored ?? null];
  })));
  const [images, setImages] = useState<Record<string, string | null>>(row?.imageUrls ?? {});
  const set = (name: string, value: Value) => setValues((v) => ({ ...v, [name]: value }));
  const shown = (f: Field) => !f.when || f.when.is.includes(String(values[f.when.field]));

  function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    // Two fields may share a name (percent or amount); the one on screen wins.
    const visible = new Set(fields.filter(shown).map((f) => f.name));
    const input = Object.fromEntries(fields.filter((f) => shown(f) || !visible.has(f.name)).map((f) => {
      const value = shown(f) ? values[f.name] : null;
      if (f.type === "date") return [f.name, value ? new Date(String(value)).toISOString() : ""];
      if (f.type === "image" || f.type === "checkbox") return [f.name, value ?? (f.type === "checkbox" ? false : null)];
      if (value === null && f.type === "number") return [f.name, f.optional ? "" : 0];
      return [f.name, value ?? ""];
    }));
    perform(() => saveResource(kind, row?.id ?? null, input), onClose, (r) => setErrors(r.errors ?? {}));
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <SheetHead title={row ? row.title : `Add ${one}`} onClose={onClose} />
      <SheetFields>
      {fields.filter(shown).map((f) => {
        const base = { label: f.label, error: errors[f.name], hint: f.hint, optional: f.optional, placeholder: f.placeholder, maxLength: f.max };
        const value = values[f.name];
        if (f.type === "checkbox") return <Checkbox key={f.name} label={f.label} hint={f.hint} checked={value === true} onChange={(e) => set(f.name, e.target.checked)} />;
        if (f.type === "textarea") return <Textarea key={f.label} {...base} rows={5} value={String(value ?? "")} onChange={(e) => set(f.name, e.target.value)} />;
        if (f.type === "select") return <Select key={f.label} {...base} value={String(value ?? "")} onChange={(e) => set(f.name, e.target.value)}>{f.optional && <option value="">None</option>}{!f.optional && !f.options?.some((o) => o.value === value) && <option value="">Choose one</option>}{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
        if (f.type === "image") {
          const url = images[f.name];
          return (
            <div key={f.name}>
              <p className="mb-1.5 text-sm font-semibold">{f.label}</p>
              {url && <div className="relative mb-2 aspect-[2/1] overflow-hidden rounded-xl bg-linen"><Image src={url} alt="" fill sizes="24rem" className="object-contain" /></div>}
              <div className="flex gap-2"><ImageUpload media label={url ? "Replace image" : "Upload image"} className="flex-1" onUploaded={(image) => { set(f.name, image.storage_path); setImages((all) => ({ ...all, [f.name]: image.url })); }} />{url && <Button variant="outline" size="sm" onClick={() => { set(f.name, null); setImages((all) => ({ ...all, [f.name]: null })); }}>Remove</Button>}</div>
              {f.hint && <p className="mt-1.5 text-[0.8125rem] text-umber">{f.hint}</p>}
            </div>
          );
        }
        return <Input key={f.label} {...base} type={f.type === "date" ? "datetime-local" : "text"} inputMode={f.type === "number" ? "numeric" : undefined} value={String(value ?? "")} onChange={(e) => set(f.name, f.type === "number" ? e.target.value.replace(/[,\s]/g, "") : e.target.value)} />;
      })}
      {errors.form && <p role="alert" className="text-sm font-medium text-madder">{errors.form}</p>}
      </SheetFields>
      <SheetFoot><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" pending={pending}>{row ? "Save changes" : `Add ${one}`}</Button></SheetFoot>
    </form>
  );
}
