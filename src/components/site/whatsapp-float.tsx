"use client";

import { usePathname } from "next/navigation";
import { brand } from "@/config/brand";
import { generalEnquiryMessage, whatsappLink } from "@/lib/format";
import { WhatsAppIcon } from "./social-icons";

/** Always within reach. On an artwork page the message carries that page's address. */
export function WhatsAppFloat({ number }: { number: string }) {
  const pathname = usePathname();
  const message = pathname.startsWith("/artwork/") ? `${generalEnquiryMessage}\n${brand.siteUrl}${pathname}` : generalEnquiryMessage;
  return (
    <a href={whatsappLink(number, message)} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"
      className="fixed bottom-4 right-4 z-30 grid size-13 place-items-center rounded-full bg-[#1f7a4d] text-white shadow-panel transition-transform duration-300 ease-soft hover:scale-105 sm:bottom-6 sm:right-6 print:hidden">
      <WhatsAppIcon className="size-6.5" />
    </a>
  );
}
