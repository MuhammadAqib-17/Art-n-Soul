"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { deleteGalleryImage, saveGalleryImage } from "@/services/actions/admin";
import type { GallerySection } from "@/types/database";
import type { FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Input, Select } from "../ui/field";
import { Sheet } from "../ui/sheet";
import { DeleteButton, useAction } from "./controls";
import { SheetFields, SheetFoot, SheetHead } from "./sheet-parts";
import { ImageUpload, type Uploaded } from "./image-upload";
import { AdminEmpty } from "./ui";

export type GalleryItem = Uploaded & { id: string; section: GallerySection; alt: string; caption: string; position: number; is_published: boolean; is_demo: boolean };
const sections = { artist: "The artist (About page and homepage)", studio: "Studio", process: "Work in progress", commission: "Artwork in a room" };

export function GalleryManager({ items }: { items: GalleryItem[] }) {
  const [editing, setEditing] = useState<{ item: GalleryItem | null; image: Uploaded; key: number } | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (item: GalleryItem | null, image: Uploaded) => { setEditing({ item, image, key: Date.now() }); setOpen(true); };
  return (
    <>
      <ImageUpload label="Upload a photograph" className="mb-4 min-h-20 w-full" onUploaded={(image) => edit(null, image)} />
      {!items.length && <div className="panel"><AdminEmpty>No photographs yet.</AdminEmpty></div>}
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <li key={item.id} className="panel group overflow-hidden">
            <button type="button" onClick={() => edit(item, item)} aria-label={`Edit photograph: ${item.caption || item.alt}`} className="relative block aspect-[4/3] w-full overflow-hidden bg-linen"><Image src={item.url} alt={item.alt} fill sizes="(min-width: 1280px) 20vw, 45vw" className={`object-cover transition-transform duration-700 group-hover:scale-[1.04] ${item.is_published ? "" : "opacity-45"}`} /></button>
            <div className="flex items-center gap-1 py-1.5 pl-3.5"><div className="min-w-0 flex-1"><p className="truncate font-semibold leading-snug">{item.caption || "No caption"}</p><p className="truncate text-[0.8125rem] text-umber">{sections[item.section]}{!item.is_published && ", hidden"}</p></div><DeleteButton compact name={item.caption || "this photograph"} description="The photograph will be removed for good." action={() => deleteGalleryImage(item.id)} /></div>
          </li>
        ))}
      </ul>
      <Sheet open={open} onClose={() => setOpen(false)} side="right" label="Photograph details" className="overflow-y-auto bg-card">{editing && <GalleryForm key={editing.key} item={editing.item} initial={editing.image} nextPosition={items.length} onClose={() => setOpen(false)} />}</Sheet>
    </>
  );
}

function GalleryForm({ item, initial, nextPosition, onClose }: { item: GalleryItem | null; initial: Uploaded; nextPosition: number; onClose: () => void }) {
  const { pending, perform } = useAction();
  const [image, setImage] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setErrors({});
    perform(() => saveGalleryImage(item?.id ?? null, { storage_path: image.storage_path, width: image.width, height: image.height, section: form.get("section"), alt: form.get("alt"), caption: form.get("caption"), position: form.get("position") || 0, is_published: form.has("is_published") }), onClose, (r) => setErrors(r.errors ?? {}));
  }
  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <SheetHead title={item ? "Edit photograph" : "Add photograph"} onClose={onClose} />
      <SheetFields>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-linen"><Image src={image.url} alt="" fill sizes="24rem" className="object-contain" /></div>
      <ImageUpload label="Replace photograph" onUploaded={setImage} />
      <Select label="Where it is used" name="section" defaultValue={item?.section ?? "studio"}>{Object.entries(sections).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Input label="Caption" name="caption" optional defaultValue={item?.caption} error={errors.caption} />
      <Input label="Description for screen readers" name="alt" required defaultValue={item?.alt} error={errors.alt} hint="Say what the photograph shows." />
      <Input label="Position" name="position" type="number" min={0} defaultValue={item?.position ?? nextPosition} error={errors.position} hint="Lower numbers come first." />
      <Checkbox name="is_published" label="Show on the website" defaultChecked={item?.is_published ?? true} />
      </SheetFields>
      <SheetFoot><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" pending={pending}>{item ? "Save changes" : "Add photograph"}</Button></SheetFoot>
    </form>
  );
}
