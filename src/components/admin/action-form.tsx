"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult, FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Input, Textarea } from "../ui/field";
import { useAction } from "./controls";

export type FormField = { name: string; label: string; type?: "text" | "number" | "date" | "textarea" | "tel" | "email" | "url"; value?: string | number | null; required?: boolean; hint?: string; placeholder?: string; list?: string[]; wide?: boolean };

/** A small form whose fields come from the page and whose result comes from one server action. */
export function ActionForm({ fields, action, submit, goTo, confirm }: { fields: FormField[]; action: (input: Record<string, string>) => Promise<ActionResult<{ id: string }> | ActionResult>; submit: string; goTo?: string; confirm?: string }) {
  const { pending, perform } = useAction();
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  return (
    <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const node = event.currentTarget;
      const input = Object.fromEntries([...new FormData(node)].map(([k, v]) => [k, String(v).trim()]));
      setErrors({});
      perform<{ id: string } | undefined>(() => action(input) as Promise<ActionResult<{ id: string } | undefined>>, (r) => { if (goTo && r.data) { router.push(`${goTo}/${r.data.id}`); return "moved"; } }, (r) => { setErrors(r.errors ?? {}); requestAnimationFrame(() => node.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); });
    }}>
      {fields.map(({ name, label, type = "text", value, required, hint, placeholder, list, wide }) => {
        const props = { name, label, hint, placeholder, required, optional: !required, error: errors[name], defaultValue: value ?? "", wrapClass: wide ? "sm:col-span-2" : undefined };
        if (type === "textarea") return <Textarea key={name} {...props} rows={3} className="!min-h-24" />;
        return <span key={name} className={wide ? "sm:col-span-2" : ""}><Input {...props} type={type === "number" ? "text" : type} inputMode={type === "number" ? "numeric" : undefined} list={list ? `${name}-list` : undefined} />{list && <datalist id={`${name}-list`}>{list.map((o) => <option key={o} value={o} />)}</datalist>}</span>;
      })}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2"><Button type="submit" size="sm" pending={pending}>{submit}</Button>{confirm && <p className="max-w-[48ch] text-sm text-umber">{confirm}</p>}</div>
    </form>
  );
}
