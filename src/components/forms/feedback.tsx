"use client";

import { Check, CircleAlert } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

export function FormMessage({ children, tone = "error" }: { children?: ReactNode; tone?: "error" | "success" }) {
  if (!children) return null;
  const Icon = tone === "error" ? CircleAlert : Check;
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${tone === "error" ? "border-madder/35 bg-madder/6 text-madder" : "border-leaf/35 bg-leaf/8 text-[#24573b]"}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{children}</span>
    </p>
  );
}

export function FormSuccess({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className="animate-page rounded-2xl border border-leaf/35 bg-leaf/6 px-6 py-8 !outline-none sm:px-9">
      <span className="grid size-12 place-items-center rounded-full bg-leaf text-white"><Check className="size-6" strokeWidth={2.2} aria-hidden /></span>
      <h3 className="title-md mt-4">{title}</h3>
      <div className="mt-2 text-umber">{children}</div>
    </div>
  );
}
