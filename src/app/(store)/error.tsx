"use client";

import { Button, ButtonLink } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="shell py-20 text-center sm:py-28">
      <h1 className="title-xl">Something slipped off its hook</h1>
      <p className="lede mx-auto mt-4 max-w-[46ch] text-umber">This page could not be shown. Trying again usually fixes it.{error.digest && ` If it keeps happening, mention code ${error.digest}.`}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3"><Button onClick={reset}>Try again</Button><ButtonLink href="/contact" variant="outline">Contact the studio</ButtonLink></div>
    </section>
  );
}
