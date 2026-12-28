"use client";

import { Button } from "../ui/button";
import { Honeypot, Input, Textarea } from "../ui/field";
import { contactSchema } from "@/validations";
import { FormMessage, FormSuccess } from "./feedback";
import { useSubmit } from "@/hooks/use-submit";

type Artwork = { id: string; title: string };
const clean = (form: FormData) => Object.fromEntries([...form].filter(([key, value]) => key !== "artwork_id" || value));

export function ContactForm({ artwork, subject = "" }: { artwork?: Artwork; subject?: string }) {
  const { status, errors, message, onSubmit, formRef, reset } = useSubmit(
    contactSchema,
    (form) => fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(clean(form)) }),
  );
  if (status === "done") {
    return (
      <FormSuccess title="Your message is with the artist">
        <p>She will reply by phone, WhatsApp or email.</p>
        <Button variant="outline" size="sm" className="mt-5" onClick={reset}>Send another message</Button>
      </FormSuccess>
    );
  }
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="relative grid gap-5 sm:grid-cols-2">
      <Honeypot />
      {artwork && <input type="hidden" name="artwork_id" value={artwork.id} />}
      <Input label="Full name" name="full_name" autoComplete="name" required error={errors.full_name} />
      <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" required placeholder="0300 1234567" error={errors.phone} />
      <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" optional error={errors.email} />
      <Input label="Subject" name="subject" optional maxLength={160} defaultValue={artwork ? `Enquiry about ${artwork.title}` : subject} error={errors.subject} />
      <Textarea label="Message" name="message" required rows={5} maxLength={4000} wrapClass="sm:col-span-2" error={errors.message}
        defaultValue={artwork ? `Hello, I am interested in “${artwork.title}”. Is it still available?` : undefined} />
      <div className="grid gap-4 sm:col-span-2">
        <FormMessage>{message}</FormMessage>
        <Button type="submit" pending={status === "pending"} className="sm:justify-self-start">{status === "pending" ? "Sending" : "Send message"}</Button>
      </div>
    </form>
  );
}
