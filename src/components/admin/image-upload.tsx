"use client";

import { ImagePlus, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { shrinkImage } from "@/lib/client-images";
import { useToast } from "../ui/toast";

export type Uploaded = { storage_path: string; url: string; width: number; height: number };

export function ImageUpload({ label, multiple, onUploaded, className = "", media = false }: { label: string; media?: boolean; multiple?: boolean; onUploaded: (image: Uploaded) => void; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const toast = useToast();
  async function upload(files: File[]) {
    setBusy(files.length);
    for (const file of files) {
      try {
        const form = new FormData();
        form.append("file", await shrinkImage(file, 2200));
        const res = await fetch(`/api/admin/uploads${media ? "?to=media" : ""}`, { method: "POST", body: form });
        const body = (await res.json()) as { message?: string; image?: Uploaded };
        if (res.ok && body.image) onUploaded(body.image);
        else toast(`${file.name}: ${body.message ?? "upload failed."}`, "error");
      } catch {
        toast(`${file.name} could not be uploaded. Check your connection.`, "error");
      }
      setBusy((n) => n - 1);
    }
  }
  return (
    <>
      <button type="button" disabled={busy > 0} onClick={() => input.current?.click()} className={`flex min-h-12 items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-gilt bg-linen/40 px-4 text-sm font-medium text-umber transition-colors hover:border-brass hover:bg-linen hover:text-ink ${className}`}>
        {busy > 0 ? <><LoaderCircle className="size-4 animate-spin" aria-hidden />Uploading {busy}…</> : <><ImagePlus className="size-4.5" strokeWidth={1.6} aria-hidden />{label}</>}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} hidden aria-label={label} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void upload(files); }} />
    </>
  );
}
