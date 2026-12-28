"use client";

import { useState, type FormEvent } from "react";
import { saveSettings } from "@/services/actions/admin";
import type { SiteSettings } from "@/services/settings";
import type { FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Checkbox, Input, Textarea } from "../ui/field";
import { useAction } from "./controls";
import { Panel } from "./ui";

export function SettingsForm({ settings, env }: { settings: SiteSettings; env: SiteSettings["contact"] }) {
  const { pending, perform } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const node = event.currentTarget;
    const form = new FormData(node);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    setErrors({});
    perform(() => saveSettings({
      announcement: { enabled: form.has("announcement.enabled"), text: get("announcement.text"), href: get("announcement.href") },
      contact: { whatsapp: get("contact.whatsapp"), email: get("contact.email"), instagram: get("contact.instagram"), tiktok: get("contact.tiktok"), facebook: get("contact.facebook"), location: get("contact.location") },
      content: { hero_heading: get("content.hero_heading"), hero_text: get("content.hero_text"), about_text: get("content.about_text"), commissions_open: form.has("content.commissions_open") },
      custom_cta: { heading: get("custom_cta.heading"), text: get("custom_cta.text"), button: get("custom_cta.button") },
      policies: { shipping: get("policies.shipping"), returns: get("policies.returns") }, seo: { title: get("seo.title"), description: get("seo.description") },
      email: { admin: form.has("email.admin"), customer: form.has("email.customer") },
    }), undefined, (r) => { setErrors(r.errors ?? {}); requestAnimationFrame(() => node.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); });
  }
  const contact = (key: keyof SiteSettings["contact"], label: string, placeholder: string, type = "text") => (
    <Input label={label} name={`contact.${key}`} type={type} placeholder={env[key] || placeholder} defaultValue={settings.contact[key]} error={errors[`contact.${key}`]} hint={env[key] ? "Blank uses the value from the environment file." : "Blank hides it on the website."} />
  );
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Panel id="contact" title="Contact and social media"><div className="grid gap-5 p-5 sm:grid-cols-2">
        {contact("whatsapp", "WhatsApp number", "923001234567", "tel")}{contact("email", "Email", "hello@example.com", "email")}{contact("instagram", "Instagram", "https://instagram.com/yourname", "url")}{contact("tiktok", "TikTok", "https://tiktok.com/@yourname", "url")}{contact("facebook", "Facebook", "https://facebook.com/yourpage", "url")}{contact("location", "Studio location", "City, Pakistan")}
      </div></Panel>
      <Panel id="announcement" title="Announcement bar"><div className="grid gap-5 p-5 sm:grid-cols-2">
        <Checkbox name="announcement.enabled" label="Show the bar at the top of the website" defaultChecked={settings.announcement.enabled} className="sm:col-span-2" />
        <Input label="Text" name="announcement.text" maxLength={140} defaultValue={settings.announcement.text} error={errors["announcement.text"]} /><Input label="Links to" name="announcement.href" optional placeholder="/custom-art" defaultValue={settings.announcement.href} error={errors["announcement.href"]} />
      </div></Panel>
      <Panel id="words" title="Words on the website"><div className="grid gap-5 p-5">
        <Input label="Homepage heading" name="content.hero_heading" maxLength={80} defaultValue={settings.content.hero_heading} error={errors["content.hero_heading"]} hint="Blank uses the built-in heading." />
        <Textarea label="Homepage introduction" name="content.hero_text" rows={3} maxLength={240} defaultValue={settings.content.hero_text} error={errors["content.hero_text"]} hint="Blank uses the built-in text." className="!min-h-24" />
        <Textarea label="About the artist" name="content.about_text" rows={8} maxLength={4000} defaultValue={settings.content.about_text} error={errors["content.about_text"]} hint="Your story, in your own words. Leave an empty line between paragraphs. Blank uses the built-in text." />
        <Checkbox name="content.commissions_open" label="Accept commission requests" hint="Untick to replace the request form with a “closed for now” message." defaultChecked={settings.content.commissions_open} />
      </div></Panel>
      <Panel id="invitation" title="Custom artwork invitation"><div className="grid gap-5 p-5 sm:grid-cols-2">
        <Input label="Heading" name="custom_cta.heading" optional maxLength={80} defaultValue={settings.custom_cta.heading} error={errors["custom_cta.heading"]} placeholder="Want something made just for you?" /><Input label="Button" name="custom_cta.button" optional maxLength={40} defaultValue={settings.custom_cta.button} error={errors["custom_cta.button"]} placeholder="Request custom artwork" />
        <Textarea label="Text" name="custom_cta.text" optional rows={3} maxLength={240} className="!min-h-24" wrapClass="sm:col-span-2" defaultValue={settings.custom_cta.text} error={errors["custom_cta.text"]} hint="Used on the homepage and in the shop. Blank uses the built-in words." />
      </div></Panel>
      <Panel id="policies" title="Policies"><div className="grid gap-5 p-5">
        <Textarea label="Delivery policy" name="policies.shipping" rows={8} maxLength={12000} defaultValue={settings.policies.shipping} error={errors["policies.shipping"]} hint="Start a line with ## to make it a heading. Blank shows a draft that asks for your approval." />
        <Textarea label="Returns policy" name="policies.returns" rows={8} maxLength={12000} defaultValue={settings.policies.returns} error={errors["policies.returns"]} hint="Same rules as above." />
      </div></Panel>
      <Panel id="search" title="Search engines and email"><div className="grid gap-5 p-5">
        <Input label="Homepage title in search results" name="seo.title" optional maxLength={70} defaultValue={settings.seo.title} error={errors["seo.title"]} />
        <Textarea label="Homepage description in search results" name="seo.description" optional rows={3} maxLength={200} className="!min-h-24" defaultValue={settings.seo.description} error={errors["seo.description"]} />
        <div><Checkbox name="email.admin" label="Email the studio about new orders, requests, enquiries and cancellations" defaultChecked={settings.email.admin} /><Checkbox name="email.customer" label="Email customers about their orders and requests, if they gave an address" defaultChecked={settings.email.customer} /></div>
      </div></Panel>
      <div className="panel sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center justify-between gap-3 p-3 pl-5 lg:bottom-3"><p className="text-sm text-umber max-sm:hidden">Changes show on the website as soon as you save.</p><Button type="submit" pending={pending} className="max-sm:flex-1">Save settings</Button></div>
    </form>
  );
}

export function DeliveryForm({ delivery }: { delivery: SiteSettings["delivery"] }) {
  const { pending, perform } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  const error = (key: string) => errors[`delivery.${key}`];
  return (
    <form noValidate className="grid gap-5 p-5 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setErrors({});
      perform(() => saveSettings({ delivery: { ...Object.fromEntries(form), pickup_enabled: form.has("pickup_enabled") } }), undefined, (r) => setErrors(r.errors ?? {}));
    }}>
      <Input label="Charge for other cities" name="default_charge" inputMode="numeric" required defaultValue={delivery.default_charge} error={error("default_charge")} hint="Used when a city is not in a zone below." />
      <Input label="Free delivery from" name="free_from" inputMode="numeric" optional defaultValue={delivery.free_from ?? ""} error={error("free_from")} hint="Blank means no automatic free delivery." />
      <Input label="Delivery time" name="estimate" optional defaultValue={delivery.estimate} error={error("estimate")} placeholder="4 to 7 working days" />
      <Input label="Hold unconfirmed orders for (hours)" name="reservation_hours" inputMode="numeric" required defaultValue={delivery.reservation_hours} error={error("reservation_hours")} hint="Then the order is cancelled and the piece goes back on sale." />
      <Input label="Low stock warning at" name="low_stock" inputMode="numeric" required defaultValue={delivery.low_stock} error={error("low_stock")} hint="For pieces with more than one in stock." />
      <Textarea label="Couriers" name="couriers" optional rows={3} className="!min-h-24" defaultValue={delivery.couriers.join("\n")} error={error("couriers")} hint="One per line. They are suggested when you add tracking." />
      <Checkbox name="pickup_enabled" label="Offer collection from the studio" defaultChecked={delivery.pickup_enabled} />
      <Input label="Collection address" name="pickup_address" optional defaultValue={delivery.pickup_address} error={error("pickup_address")} hint="Shown at checkout when collection is offered." />
      <div className="sm:col-span-2"><Button type="submit" size="sm" pending={pending}>Save delivery settings</Button></div>
    </form>
  );
}
