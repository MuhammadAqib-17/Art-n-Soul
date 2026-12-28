"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import clsx from "clsx";

type Base = { label: string; error?: string; hint?: ReactNode; optional?: boolean; wrapClass?: string };

function Wrap({ id, label, error, hint, optional, wrapClass, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className={wrapClass}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-semibold">
        {label}
        {optional && <span className="text-[0.8125rem] font-normal text-umber">Optional</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-[0.8125rem] leading-snug text-umber">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-[0.8125rem] font-medium leading-snug text-madder">{error}</p>}
    </div>
  );
}
const described = (id: string, error?: string, hint?: ReactNode) => ({
  id, "aria-invalid": error ? (true as const) : undefined, "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

export function Input({ label, error, hint, optional, wrapClass, className, ...props }: Base & ComponentProps<"input">) {
  const id = useId();
  return <Wrap {...{ id, label, error, hint, optional, wrapClass }}><input className={clsx("field", className)} {...props} {...described(id, error, hint)} /></Wrap>;
}
export function Textarea({ label, error, hint, optional, wrapClass, className, ...props }: Base & ComponentProps<"textarea">) {
  const id = useId();
  return <Wrap {...{ id, label, error, hint, optional, wrapClass }}><textarea className={clsx("field", className)} {...props} {...described(id, error, hint)} /></Wrap>;
}
export function Select({ label, error, hint, optional, wrapClass, className, ...props }: Base & ComponentProps<"select">) {
  const id = useId();
  return <Wrap {...{ id, label, error, hint, optional, wrapClass }}><select className={clsx("field", className)} {...props} {...described(id, error, hint)} /></Wrap>;
}
export function PasswordInput({ label, error, hint, wrapClass, ...props }: Base & ComponentProps<"input">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Wrap {...{ id, label, error, hint, wrapClass }}>
      <div className="relative">
        <input className="field pr-13" type={visible ? "text" : "password"} {...props} {...described(id, error, hint)} />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-umber hover:text-ink">
          {visible ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
        </button>
      </div>
    </Wrap>
  );
}
export function Checkbox({ label, hint, className, ...props }: { label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <label className={clsx("flex min-h-11 cursor-pointer items-start gap-3 py-2", className)}>
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-wall" {...props} />
      <span className="text-[0.9375rem] leading-snug">{label}{hint && <span className="mt-0.5 block text-[0.8125rem] text-umber">{hint}</span>}</span>
    </label>
  );
}
/** Invisible to people; bots that fill every field give themselves away. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
    </div>
  );
}
