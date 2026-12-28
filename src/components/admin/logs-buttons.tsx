"use client";

import { deleteMedia, resendEmail, testEmail } from "@/services/actions/commerce";
import { Button } from "../ui/button";
import { useToast } from "../ui/toast";
import { DeleteButton, useAction } from "./controls";
import { ImageUpload } from "./image-upload";
import { useRouter } from "next/navigation";

export function RetryEmail({ id }: { id: string }) {
  const { pending, perform } = useAction();
  return <Button size="sm" variant="outline" pending={pending} onClick={() => perform(() => resendEmail(id))}>Send again</Button>;
}
export function TestEmail({ to, disabled }: { to: string; disabled: boolean }) {
  const { pending, perform } = useAction();
  return <Button size="sm" disabled={disabled} pending={pending} onClick={() => perform(testEmail)}>Send a test to {to}</Button>;
}
export function MediaUpload() {
  const router = useRouter();
  const toast = useToast();
  return <ImageUpload media multiple label="Upload images" className="mb-4 min-h-20 w-full" onUploaded={() => { toast("Image uploaded"); router.refresh(); }} />;
}
export function MediaItemActions({ path, url }: { path: string; url: string }) {
  const toast = useToast();
  return <><button type="button" onClick={() => void navigator.clipboard.writeText(url).then(() => toast("Link copied"), () => toast("The link could not be copied.", "error"))} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-brass hover:text-ink">Copy link</button><DeleteButton compact name="this image" description="Any page that links to it will lose it. Banners are checked for you." action={() => deleteMedia(path)} /></>;
}
