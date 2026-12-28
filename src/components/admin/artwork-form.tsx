"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { brand } from "@/config/brand";
import { deleteArtwork, saveArtwork } from "@/services/actions/admin";
import { slugify } from "@/lib/format";
import type { ArtworkKind } from "@/types/database";
import type { FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Input, Select, Textarea } from "../ui/field";
import { DeleteButton, useAction } from "./controls";
import { ImageUpload } from "./image-upload";
import { Panel } from "./ui";

type FormImage = { id?: string; storage_path: string; url: string; alt: string; width: number; height: number };
export type ArtworkFormData = {
  id: string; title: string; slug: string; description: string; price: number; sale_price: number | null; sku: string | null; short_description: string; stock_quantity: number; reserved_quantity: number; on_hold: boolean; kind: ArtworkKind;
  frame_details: string; is_new_arrival: boolean; seo_title: string; seo_description: string; category_id: string; collection_ids: string[];
  medium: string; surface: string; width_cm: number; height_cm: number; is_framed: boolean; is_featured: boolean; is_published: boolean; is_demo: boolean; images: FormImage[];
};
type Option = { id: string; name: string };

export function ArtworkForm({ artwork, categories, collections }: { artwork?: ArtworkFormData; categories: Option[]; collections: Option[] }) {
  const router = useRouter();
  const { pending, perform } = useAction();
  const [images, setImages] = useState<FormImage[]>(artwork?.images ?? []);
  const [slug, setSlug] = useState(artwork?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(artwork));
  const [errors, setErrors] = useState<FieldErrors>({});

  const move = (from: number, to: number) => setImages((list) => { const next = [...list]; const [item] = next.splice(from, 1); if (item) next.splice(to, 0, item); return next; });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const node = event.currentTarget;
    const form = new FormData(node);
    const get = (key: string) => String(form.get(key) ?? "");
    const input = {
      title: get("title"), slug, description: get("description"), price: get("price").replace(/[,\s]/g, "") || undefined, sale_price: get("sale_price").replace(/[,\s]/g, ""), sku: get("sku"), short_description: get("short_description"), stock_quantity: get("stock_quantity"), on_hold: form.has("on_hold"), kind: get("kind"),
      frame_details: get("frame_details"), is_new_arrival: form.has("is_new_arrival"), seo_title: get("seo_title"), seo_description: get("seo_description"), category_id: get("category_id"),
      collection_ids: form.getAll("collection_ids"), medium: get("medium"), surface: get("surface"), width_cm: get("width_cm") || undefined, height_cm: get("height_cm") || undefined,
      is_framed: form.has("is_framed"), is_featured: form.has("is_featured"), is_published: form.has("is_published"), is_demo: form.has("is_demo"),
      images: images.map(({ id, storage_path, alt, width, height }) => ({ id, storage_path, alt, width, height })),
    };
    setErrors({});
    perform(() => saveArtwork(artwork?.id ?? null, input), (result) => { if (!artwork && result.data) { router.push(`/admin/artworks/${result.data.id}`); return "moved"; } }, (result) => {
      setErrors(result.errors ?? {});
      requestAnimationFrame(() => node.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-4 xl:grid-cols-[1fr_22rem]">
      <div className="grid min-w-0 gap-4">
        <Panel title="Details">
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            <Input label="Title" name="title" required defaultValue={artwork?.title} error={errors.title} wrapClass="sm:col-span-2" onChange={(e) => { if (!slugTouched) setSlug(slugify(e.target.value)); }} />
            <Input label="Web address" name="slug" required value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }} error={errors.slug} hint={`Ends the link: /artwork/${slug || "title"}`} wrapClass="sm:col-span-2" />
            <Input label="One-line description" name="short_description" optional maxLength={200} defaultValue={artwork?.short_description} error={errors.short_description} wrapClass="sm:col-span-2" />
            <Textarea label="Description" name="description" rows={8} defaultValue={artwork?.description} error={errors.description} hint="Leave an empty line to start a new paragraph." wrapClass="sm:col-span-2" />
            <Input label="Medium" name="medium" required placeholder="Oil" defaultValue={artwork?.medium} error={errors.medium} />
            <Input label="Surface" name="surface" placeholder="Canvas" optional defaultValue={artwork?.surface} error={errors.surface} />
            <Input label="Width (cm)" name="width_cm" type="number" inputMode="decimal" step="0.1" min="0" required defaultValue={artwork?.width_cm} error={errors.width_cm} />
            <Input label="Height (cm)" name="height_cm" type="number" inputMode="decimal" step="0.1" min="0" required defaultValue={artwork?.height_cm} error={errors.height_cm} />
            <Select label="Type" name="kind" defaultValue={artwork?.kind ?? "original"} error={errors.kind}><option value="original">Original</option><option value="reproduction">Reproduction</option></Select>
            <Input label="Frame details" name="frame_details" optional placeholder="Dark oak, 3 cm" maxLength={160} defaultValue={artwork?.frame_details} error={errors.frame_details} />
          </div>
        </Panel>
        <Panel title="Images">
          <div className="p-5">
            <p className="mb-4 text-sm text-umber">The first image is the main one and should show the whole artwork. The second appears when a customer points at the piece in the shop, so a close-up works well.</p>
            {errors.images && <p role="alert" className="mb-3 text-sm font-medium text-madder">{errors.images}</p>}
            <ul className="grid gap-3">
              {images.map((image, i) => (
                <li key={image.storage_path} className="grid grid-cols-[5rem_1fr] gap-4 rounded-xl border border-line bg-paper p-3 sm:grid-cols-[6rem_1fr_auto] sm:items-center">
                  <span className="relative aspect-square overflow-hidden rounded-lg bg-linen"><Image src={image.url} alt="" fill sizes="96px" className="object-contain" /></span>
                  <Input label={i === 0 ? "Main image description" : `Image ${i + 1} description`} value={image.alt} maxLength={300} placeholder="Describe what the picture shows" onChange={(e) => setImages(images.map((item, j) => (j === i ? { ...item, alt: e.target.value } : item)))} />
                  <div className="col-span-2 flex justify-end sm:col-span-1">
                    <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move image ${i + 1} earlier`} className="grid size-11 place-items-center rounded-lg transition-colors hover:bg-linen disabled:opacity-30"><ArrowLeft className="size-4.5" /></button>
                    <button type="button" disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move image ${i + 1} later`} className="grid size-11 place-items-center rounded-lg transition-colors hover:bg-linen disabled:opacity-30"><ArrowRight className="size-4.5" /></button>
                    <button type="button" onClick={() => setImages(images.filter((_, j) => j !== i))} aria-label={`Remove image ${i + 1}`} className="grid size-11 place-items-center rounded-lg transition-colors hover:bg-madder/8 hover:text-madder"><Trash2 className="size-4.5" /></button>
                  </div>
                </li>
              ))}
            </ul>
            {images.length < 12 && <ImageUpload label="Upload images" multiple className="mt-3 min-h-20 w-full" onUploaded={(image) => setImages((list) => [...list, { ...image, alt: "" }])} />}
          </div>
        </Panel>
      </div>
      <div className="grid gap-4 xl:sticky xl:top-22">
        <Panel title="Selling">
          <div className="grid gap-5 p-5">
            <Input label={`Price (${brand.currency})`} name="price" inputMode="numeric" required defaultValue={artwork?.price} error={errors.price} />
            <Input label={`Discounted price (${brand.currency})`} name="sale_price" inputMode="numeric" optional defaultValue={artwork?.sale_price ?? ""} error={errors.sale_price} hint="The original price is shown crossed out." />
            <div className="grid grid-cols-2 gap-4"><Input label="In stock" name="stock_quantity" inputMode="numeric" required defaultValue={artwork?.stock_quantity ?? 1} error={errors.stock_quantity} hint={artwork?.reserved_quantity ? `${artwork.reserved_quantity} held by open orders` : "0 shows it as sold out"} /><Input label="Stock code" name="sku" optional maxLength={40} defaultValue={artwork?.sku ?? ""} error={errors.sku} /></div>
            <div>
              <Checkbox name="is_published" label="Show in the shop" hint="Untick to keep it as a private draft." defaultChecked={artwork?.is_published ?? true} />
              <Checkbox name="is_featured" label="Feature on the homepage" hint="The newest featured pieces hang on the opening wall." defaultChecked={artwork?.is_featured} />
              <Checkbox name="on_hold" label="Hold it" hint="Shows it as reserved and stops new orders." defaultChecked={artwork?.on_hold} />
              <Checkbox name="is_new_arrival" label="New arrival" defaultChecked={artwork?.is_new_arrival ?? !artwork} />
              <Checkbox name="is_framed" label="Frame included" defaultChecked={artwork?.is_framed} />
              <Checkbox name="is_demo" label="Demonstration listing" hint="Shows a notice on the page. Untick for real artwork." defaultChecked={artwork?.is_demo ?? false} />
            </div>
          </div>
        </Panel>
        <Panel title="Where it belongs">
          <div className="grid gap-5 p-5">
            <Select label="Category" name="category_id" required defaultValue={artwork?.category_id ?? ""} error={errors.category_id}><option value="" disabled>Choose one</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            {collections.length > 0 && <fieldset><legend className="mb-1 text-sm font-semibold">Collections</legend>{collections.map((c) => <Checkbox key={c.id} name="collection_ids" value={c.id} label={c.name} defaultChecked={artwork?.collection_ids.includes(c.id)} className="!min-h-10 !py-1.5" />)}</fieldset>}
          </div>
        </Panel>
        <Panel title="Search engines"><div className="grid gap-5 p-5"><Input label="Page title" name="seo_title" optional maxLength={70} defaultValue={artwork?.seo_title} error={errors.seo_title} hint="Blank uses the title." /><Textarea label="Page description" name="seo_description" optional rows={3} maxLength={200} className="!min-h-24" defaultValue={artwork?.seo_description} error={errors.seo_description} hint="Blank uses the one-line description." /></div></Panel>
        <div className="panel sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap gap-2.5 p-3 lg:bottom-3">
          <Button type="submit" pending={pending} className="flex-1">{artwork ? "Save changes" : "Add artwork"}</Button>
          {artwork && <DeleteButton name={artwork.title} description="The artwork and its photographs will be removed for good. To hide it instead, untick “Show in the shop”." action={() => deleteArtwork(artwork.id)} redirectTo="/admin/artworks" />}
        </div>
        {artwork?.is_published && <Link href={`/artwork/${artwork.slug}`} className="text-center text-sm font-semibold text-brass hover:text-ink">View on the website</Link>}
      </div>
    </form>
  );
}
