import type { ReactNode } from "react";
import { ImageOff, Palette, type LucideIcon } from "lucide-react";
import type { LoadFailure } from "@/services/public-client";
import { ButtonLink } from "../ui/button";

/** Shown instead of artwork when Supabase is not set up or cannot be reached. */
export function CatalogueNotice({ failure, className = "" }: { failure: LoadFailure; className?: string }) {
  const developer = process.env.NODE_ENV !== "production";
  return (
    <div role="status" className={`panel flex flex-col gap-5 p-6 sm:flex-row sm:p-9 ${className}`}>
      <span className="hm-coin"><ImageOff className="size-6" strokeWidth={1.5} aria-hidden /></span>
      <div className="min-w-0">
        <h2 className="title-md">The artwork is not on the wall yet</h2>
        <p className="mt-2 max-w-[60ch] text-umber">
          {failure.reason === "unconfigured" ? "The gallery is still being set up. Please come back soon." : "We cannot reach the catalogue right now. Please refresh the page in a minute."}
        </p>
        {developer && (
          <p className="mt-4 max-w-[80ch] break-words border-t border-line pt-4 text-sm text-umber">
            <strong className="font-semibold text-ink">Developer note: </strong>
            {failure.detail}{failure.reason === "unavailable" && " Check that the SQL migrations have been run (SUPABASE_SETUP.md, step 4)."} To design with sample artwork, set SHOW_MOCK_PRODUCTS=true in .env. This note is hidden in production.
          </p>
        )}
        <ButtonLink href="/contact" variant="outline" className="mt-5">Contact the studio</ButtonLink>
      </div>
    </div>
  );
}

/** What a list says when there is nothing in it, and where to go instead. */
export function EmptyState({ title, text, icon: Icon = Palette, children }: { title: string; text: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="panel relative overflow-hidden px-6 py-12 text-center sm:py-16">
      <span aria-hidden className="absolute -left-10 -top-16 size-48 rounded-full bg-[radial-gradient(closest-side,rgb(226_183_101/0.22),transparent)]" />
      <span aria-hidden className="absolute -bottom-20 -right-10 size-60 rounded-full bg-[radial-gradient(closest-side,rgb(15_61_43/0.12),transparent)]" />
      <span className="mx-auto grid size-16 place-items-center rounded-full border border-gilt bg-paper text-brass"><Icon className="size-7" strokeWidth={1.4} aria-hidden /></span>
      <h2 className="title-md mt-5">{title}</h2>
      <p className="mx-auto mt-2 max-w-[46ch] text-umber">{text}</p>
      {children && <div className="relative mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
