import "server-only";
import { NextResponse } from "next/server";
import { SupabaseNotConfiguredError } from "./supabase/env";
import { UploadError } from "./images";
import type { FieldErrors } from "@/validations";

export const fail = (status: number, message: string, errors?: FieldErrors) =>
  NextResponse.json({ ok: false, message, errors }, { status });

/** Browsers always send Origin with a cross-site POST, so a mismatch means a forged request. */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Wraps a mutating route: CSRF check plus errors that never leak internals. */
export function mutation<C>(handler: (request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C) => {
    if (!isSameOrigin(request)) return fail(403, "This request came from another website.");
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof UploadError) return fail(400, error.message);
      if (error instanceof SupabaseNotConfiguredError) {
        console.error("[api]", error.message);
        return fail(503, "This form is not connected yet. Please try again later.");
      }
      console.error("[api]", error);
      return fail(500, "Something went wrong on our side. Please try again.");
    }
  };
}
