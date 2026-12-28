"use client";

import { Phone } from "lucide-react";
import { useState } from "react";
import { whatsappLink } from "@/lib/format";
import { WhatsAppIcon } from "../site/social-icons";
import { buttonClass } from "../ui/button";
import { Select, Textarea } from "../ui/field";

/** Prepares a message and opens WhatsApp with it. A person presses send there; nothing is sent from here. */
export function WhatsAppComposer({ phone, messages }: { phone: string; messages: { label: string; text: string }[] }) {
  const [text, setText] = useState(messages[0]?.text ?? "");
  return (
    <div className="grid gap-4">
      {messages.length > 1 && <Select label="Message" defaultValue={0} onChange={(e) => setText(messages[Number(e.target.value)]?.text ?? "")}>{messages.map((m, i) => <option key={m.label} value={i}>{m.label}</option>)}</Select>}
      <Textarea label="Text" rows={6} value={text} onChange={(e) => setText(e.target.value)} hint="Opens WhatsApp with this text ready. You press send there." />
      <div className="flex flex-wrap gap-2.5">
        <a href={whatsappLink(phone, text)} target="_blank" rel="noreferrer" className={buttonClass("ink", "sm")}><WhatsAppIcon className="size-4.5" />Open WhatsApp</a>
        <a href={`tel:${phone}`} className={buttonClass("outline", "sm")}><Phone className="size-4" aria-hidden />Call {phone}</a>
      </div>
    </div>
  );
}
