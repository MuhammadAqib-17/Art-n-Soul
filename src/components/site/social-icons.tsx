import type { ComponentProps } from "react";
import type { SiteSettings } from "@/services/settings";

const base = { viewBox: "0 0 24 24", "aria-hidden": true } as const;
export const InstagramIcon = (p: ComponentProps<"svg">) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="1.6" {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="4.6" /><circle cx="12" cy="12" r="4" /><circle cx="16.9" cy="7.1" r="1.05" fill="currentColor" stroke="none" /></svg>
);
export const TikTokIcon = (p: ComponentProps<"svg">) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" {...p}><path d="M12.8 3.5h2.9c.2 2.3 1.6 3.8 3.9 4v2.9c-1.5 0-2.8-.4-3.9-1.2v5.9a5.4 5.4 0 1 1-6-5.3v3a2.4 2.4 0 1 0 3.1 2.3Z" /></svg>
);
export const FacebookIcon = (p: ComponentProps<"svg">) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" {...p}><path d="M13.6 20.5v-7.3h2.7l.5-3.1h-3.2V8.3c0-1 .4-1.6 1.7-1.6h1.6V3.9c-.6-.1-1.4-.2-2.2-.2-2.6 0-4.2 1.5-4.2 4.2v2.2H7.7v3.1h2.8v7.3Z" /></svg>
);
export const WhatsAppIcon = (p: ComponentProps<"svg">) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" {...p}><path d="M4 20l1.2-4.1A8.2 8.2 0 1 1 8.3 19Z" /><path d="M9 8.4c-.6 2.9 3.4 6.9 6.4 6.5.7-.1 1.2-.8 1.1-1.5l-1.9-.9-1 .9c-1.2-.5-2.2-1.5-2.7-2.7l.8-1-.8-1.9c-.7-.1-1.7-.1-1.9.6Z" /></svg>
);

const networks = [
  { key: "instagram", label: "Instagram", Icon: InstagramIcon },
  { key: "tiktok", label: "TikTok", Icon: TikTokIcon },
  { key: "facebook", label: "Facebook", Icon: FacebookIcon },
] as const;

/** Only networks that have been configured. */
export const socialLinks = (contact: SiteSettings["contact"]) =>
  networks.flatMap(({ key, ...rest }) => (contact[key] ? [{ ...rest, href: contact[key] }] : []));
