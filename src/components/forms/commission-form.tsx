"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClass, ButtonLink } from "../ui/button";
import { Honeypot, Input, Select, Textarea } from "../ui/field";
import { MAX_REQUEST_BYTES, shrinkImage } from "@/lib/client-images";
import { artworkTypes, budgetRanges, commissionSchema } from "@/validations";
import { FormMessage, FormSuccess } from "./feedback";
import { useIdempotencyKey, useSubmit } from "@/hooks/use-submit";
import { requestMessage, whatsappLink } from "@/lib/format";
import { WhatsAppIcon } from "../site/social-icons";

type Picked = { file: File; preview: string };
const MAX = 5;
type Defaults = { name: string; email: string; phone: string };

export function CommissionForm({ defaults, artwork, whatsapp }: { defaults?: Defaults; artwork?: { id: string; title: string }; whatsapp?: string }) {
  const [files, setFiles] = useState<Picked[]>([]);
  const [fileError, setFileError] = useState("");
  const [inspiredBy, setInspiredBy] = useState(artwork);
  const key = useIdempotencyKey();
  const input = useRef<HTMLInputElement>(null);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach(URL.revokeObjectURL), []);

  const { status, errors, message, data, onSubmit, formRef, reset } = useSubmit<{ reference: string }>(commissionSchema, async (form) => {
    form.delete("references");
    for (const { file } of files) form.append("references", await shrinkImage(file, 1800, MAX_REQUEST_BYTES / files.length));
    return fetch("/api/custom-requests", { method: "POST", body: form });
  }, { prepare: (form) => { form.set("idempotency_key", key.get()); if (inspiredBy) form.set("artwork_id", inspiredBy.id); } });

  function add(list: FileList | null) {
    const incoming = [...(list ?? [])];
    if (input.current) input.current.value = "";
    const images = incoming.filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type));
    const room = MAX - files.length;
    setFileError(images.length < incoming.length ? "Use JPG, PNG or WebP images." : images.length > room ? `You can attach up to ${MAX} images.` : "");
    setFiles([...files, ...images.slice(0, room).map((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return { file, preview };
    })]);
  }

  if (status === "done") {
    return (
      <FormSuccess title="Your request has arrived">
        <p>Your request number is <strong data-testid="reference" className="font-semibold text-ink">{data?.reference}</strong>. Keep it: with your phone number, it shows the progress on the tracking page.</p>
        <p className="mt-3">The artist will contact you by phone or WhatsApp to talk through size, medium and price. You have not committed to anything yet.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {whatsapp && data && <a href={whatsappLink(whatsapp, requestMessage(data.reference))} target="_blank" rel="noreferrer" className={buttonClass("ink", "sm")}><WhatsAppIcon className="size-4.5" />Continue on WhatsApp</a>}
          <ButtonLink href="/track" variant="outline" size="sm">Track a request</ButtonLink>
          <Button variant="outline" size="sm" onClick={() => { key.renew(); setFiles([]); reset(); }}>Send another request</Button>
        </div>
      </FormSuccess>
    );
  }
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="relative grid gap-5 sm:grid-cols-2">
      <Honeypot />
      {inspiredBy && (
        <p className="flex items-center justify-between gap-4 rounded-xl bg-linen py-1.5 pl-4 pr-1.5 sm:col-span-2"><span>Inspired by <strong className="font-semibold">{inspiredBy.title}</strong></span><button type="button" onClick={() => setInspiredBy(undefined)} aria-label={`Do not mention ${inspiredBy.title}`} className="grid size-11 place-items-center hover:text-madder"><X className="size-4" /></button></p>
      )}
      <Input label="Full name" name="full_name" autoComplete="name" required defaultValue={defaults?.name} error={errors.full_name} />
      <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" required placeholder="0300 1234567" defaultValue={defaults?.phone} error={errors.phone} />
      <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" optional defaultValue={defaults?.email} error={errors.email} />
      <Select label="Type of artwork" name="artwork_type" required defaultValue="" error={errors.artwork_type}>
        <option value="" disabled>Choose one</option>
        {artworkTypes.map((type) => <option key={type}>{type}</option>)}
      </Select>
      <Input label="Preferred size" name="dimensions" optional maxLength={120} placeholder="60 × 80 cm" error={errors.dimensions} />
      <Input label="Preferred medium" name="medium" optional maxLength={80} placeholder="Oil, acrylic, pencil" error={errors.medium} />
      <Select label="Budget" name="budget" optional defaultValue="" error={errors.budget}>
        <option value="">Choose a range</option>
        {budgetRanges.map((range) => <option key={range}>{range}</option>)}
      </Select>
      <Input label="Needed by" name="needed_by" type="date" optional error={errors.needed_by} />
      <Textarea label="What would you like painted?" name="description" required rows={6} maxLength={4000} wrapClass="sm:col-span-2" error={errors.description} hint="Who or what is in it, the mood, colours you like." />
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 flex w-full justify-between text-sm font-medium">Reference photographs <span className="text-[0.8125rem] font-normal text-umber">Optional</span></legend>
        <div className="flex flex-wrap gap-3">
          {files.map(({ file, preview }, index) => (
            <div key={preview} className="relative size-28">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a file that has not been uploaded */}
              <img src={preview} alt={file.name} className="size-full rounded-xl object-cover" />
              <button type="button" onClick={() => setFiles(files.filter((_, i) => i !== index))} aria-label={`Remove ${file.name}`} className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-ink/80 text-paper hover:bg-madder"><X className="size-4" /></button>
            </div>
          ))}
          {files.length < MAX && (
            <button type="button" onClick={() => input.current?.click()} className="flex min-h-28 min-w-28 flex-1 items-center justify-center gap-3 rounded-xl border-2 border-dashed border-gilt bg-linen/40 px-4 text-sm font-medium text-umber transition-colors hover:border-brass hover:bg-linen hover:text-ink">
              <ImagePlus className="size-5" strokeWidth={1.5} aria-hidden />{files.length ? "Add another" : "Add up to five photographs"}
            </button>
          )}
        </div>
        <input ref={input} type="file" name="references" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(event) => add(event.target.files)} />
        <p className="mt-1.5 text-[0.8125rem] text-umber">JPG, PNG or WebP. Stored privately; only the artist sees them.</p>
        {(fileError || errors.references) && <p role="alert" className="mt-1.5 text-[0.8125rem] font-medium text-madder">{fileError || errors.references}</p>}
      </fieldset>
      <div className="grid gap-4 sm:col-span-2">
        <FormMessage>{message}</FormMessage>
        <Button type="submit" pending={status === "pending"} className="sm:justify-self-start">{status === "pending" ? "Sending request" : "Send request"}</Button>
      </div>
    </form>
  );
}
