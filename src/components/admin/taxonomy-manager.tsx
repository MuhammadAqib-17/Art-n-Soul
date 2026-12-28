"use client";

import Image from "next/image";
import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { deleteCategory, deleteCollection, saveCategory, saveCollection } from "@/services/actions/admin";
import { slugify } from "@/lib/format";
import type { FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Input, Textarea } from "../ui/field";
import { Sheet } from "../ui/sheet";
import { DeleteButton, useAction } from "./controls";
import { StatusBadge } from "../ui/status-badge";
import { SheetFields, SheetFoot, SheetHead } from "./sheet-parts";
import { ImageUpload } from "./image-upload";
import { AdminEmpty } from "./ui";

export type TaxonomyItem = { id: string; slug: string; name: string; subtitle?: string; description: string; image_path: string | null; imageUrl: string | null; position: number; is_featured?: boolean; is_published: boolean; is_demo: boolean; count: number };
type Kind = "category" | "collection";
const words = { category: { one: "category", many: "categories" }, collection: { one: "collection", many: "collections" } };

export function TaxonomyManager({ kind, items }: { kind: Kind; items: TaxonomyItem[] }) {
  const [editing, setEditing] = useState<{ item: TaxonomyItem | null; key: number } | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (item: TaxonomyItem | null) => { setEditing({ item, key: Date.now() }); setOpen(true); };
  const word = words[kind];
  return (
    <>
      <div className="mb-3.5 flex items-center justify-between gap-4"><p className="text-sm font-medium text-umber">{items.length} {items.length === 1 ? word.one : word.many}</p><Button size="sm" onClick={() => edit(null)}><Plus className="size-4" aria-hidden />Add {word.one}</Button></div>
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 2xl:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className="panel flex min-w-0 items-center gap-3 p-3 xs:gap-4">
            <span className="adm-thumb size-14 xs:size-18">{item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="72px" className="object-cover" />}</span>
            <div className="min-w-0 flex-1"><p className="break-words font-semibold leading-snug">{item.name}</p><p className="text-sm text-umber">{item.count} {item.count === 1 ? "artwork" : "artworks"}{item.is_demo && ", demonstration"}</p><p className="mt-1.5 flex flex-wrap gap-1.5"><StatusBadge status={item.is_published ? "completed" : "closed"}>{item.is_published ? "Shown" : "Hidden"}</StatusBadge>{item.is_featured && <StatusBadge status="new">On the homepage</StatusBadge>}</p></div>
            <div className="flex shrink-0 max-xs:flex-col"><button type="button" onClick={() => edit(item)} aria-label={`Edit ${item.name}`} className="grid size-11 place-items-center rounded-lg text-umber transition-colors hover:bg-linen hover:text-ink"><Pencil className="size-4.5" strokeWidth={1.6} /></button>
              <DeleteButton compact name={item.name} description={kind === "category" ? "A category can only be deleted once no artwork uses it." : "The artworks inside it stay in the shop."} action={() => (kind === "category" ? deleteCategory(item.id) : deleteCollection(item.id))} /></div>
          </li>
        ))}
        {!items.length && <li className="panel sm:col-span-2 2xl:col-span-3"><AdminEmpty>No {word.many} yet. Add the first one above.</AdminEmpty></li>}
      </ul>
      <Sheet open={open} onClose={() => setOpen(false)} side="right" label={editing?.item ? `Edit ${editing.item.name}` : `Add ${word.one}`} className="overflow-y-auto bg-card">
        {editing && <TaxonomyForm key={editing.key} kind={kind} item={editing.item} nextPosition={items.length} onClose={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}

function TaxonomyForm({ kind, item, nextPosition, onClose }: { kind: Kind; item: TaxonomyItem | null; nextPosition: number; onClose: () => void }) {
  const { pending, perform } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [touched, setTouched] = useState(Boolean(item));
  const [image, setImage] = useState(item?.image_path && item.imageUrl ? { path: item.image_path, url: item.imageUrl } : null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const base = { name: form.get("name"), slug, description: form.get("description"), position: form.get("position") || 0, image_path: image?.path ?? null, is_published: form.has("is_published") };
    setErrors({});
    perform(() => (kind === "category" ? saveCategory(item?.id ?? null, base) : saveCollection(item?.id ?? null, { ...base, subtitle: form.get("subtitle"), is_featured: form.has("is_featured") })), onClose, (r) => setErrors(r.errors ?? {}));
  }
  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <SheetHead title={item ? `Edit ${words[kind].one}` : `Add ${words[kind].one}`} onClose={onClose} />
      <SheetFields>
      <Input label="Name" name="name" required defaultValue={item?.name} error={errors.name} onChange={(e) => { if (!touched) setSlug(slugify(e.target.value)); }} />
      <Input label="Web address" required value={slug} onChange={(e) => { setTouched(true); setSlug(e.target.value); }} error={errors.slug} hint="Lowercase letters, numbers and hyphens." />
      {kind === "collection" && <Input label="Short line" name="subtitle" optional defaultValue={item?.subtitle} error={errors.subtitle} />}
      <Textarea label="Description" name="description" rows={4} defaultValue={item?.description} error={errors.description} />
      <div><p className="mb-1.5 text-sm font-semibold">Cover image</p>{image && <div className="relative mb-2.5 aspect-[4/3] overflow-hidden rounded-xl bg-linen"><Image src={image.url} alt="" fill sizes="24rem" className="object-cover" /></div>}
        <div className="flex gap-2"><ImageUpload label={image ? "Replace image" : "Upload image"} className="flex-1" onUploaded={(u) => setImage({ path: u.storage_path, url: u.url })} />{image && <Button variant="outline" size="sm" onClick={() => setImage(null)}>Remove</Button>}</div></div>
      <Input label="Position" name="position" type="number" min={0} defaultValue={item?.position ?? nextPosition} error={errors.position} hint="Lower numbers come first." />
      <div>{kind === "collection" && <Checkbox name="is_featured" label="Feature on the homepage" hint="The first three featured collections with an image are shown." defaultChecked={item?.is_featured} />}<Checkbox name="is_published" label="Show on the website" defaultChecked={item?.is_published ?? true} /></div>
      </SheetFields>
      <SheetFoot><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" pending={pending}>{item ? "Save changes" : `Add ${words[kind].one}`}</Button></SheetFoot>
    </form>
  );
}
