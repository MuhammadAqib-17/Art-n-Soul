"use client";

import { useRef, useState } from "react";
import type { z } from "zod";
import { fieldErrors, type FieldErrors } from "@/validations";

type Reply = { message?: string; errors?: FieldErrors; [key: string]: unknown };
type State<T> = { status: "idle" | "pending" | "done"; message?: string; errors: FieldErrors; data?: T };
type Options<T> = {
  /** Adds values that are not inputs, before validation. */
  prepare?: (form: FormData) => void;
  onDone?: (data: T) => void;
  onFail?: (reply: Reply) => void;
};

/** Validates with the shared schema, posts to an endpoint and tracks the outcome. */
export function useSubmit<T = Reply>(schema: z.ZodType, send: (form: FormData) => Promise<Response>, { prepare, onDone, onFail }: Options<T> = {}) {
  const [state, setState] = useState<State<T>>({ status: "idle", errors: {} });
  const formRef = useRef<HTMLFormElement>(null);

  function showErrors(errors: FieldErrors, message: string) {
    setState({ status: "idle", errors, message });
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }

  async function onSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status !== "idle") return;
    const form = new FormData(event.currentTarget);
    prepare?.(form);
    const parsed = schema.safeParse(Object.fromEntries([...form].filter(([, value]) => typeof value === "string")));
    if (!parsed.success) return showErrors(fieldErrors(parsed.error), "Please check the highlighted fields.");
    setState({ status: "pending", errors: {} });
    try {
      const res = await send(form);
      const body = (await res.json().catch(() => ({}))) as Reply;
      if (res.ok) {
        setState({ status: "done", errors: {}, data: body as T });
        onDone?.(body as T);
      } else {
        onFail?.(body);
        showErrors(body.errors ?? {}, body.message ?? "Something went wrong. Please try again.");
      }
    } catch {
      showErrors({}, "We could not reach the server. Check your connection and try again.");
    }
  }
  return { ...state, formRef, onSubmit, reset: () => setState({ status: "idle", errors: {} }) };
}

const makeId = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64; b[8] = (b[8]! & 63) | 128;
  return [...b].map((v, i) => (i === 4 || i === 6 || i === 8 || i === 10 ? "-" : "") + v.toString(16).padStart(2, "0")).join("");
};
/** One key per filled-in form, so sending it twice saves it once. */
export function useIdempotencyKey() {
  const key = useRef("");
  return { get: () => (key.current ||= makeId()), renew: () => { key.current = ""; } };
}
