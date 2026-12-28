"use client";

import { AdminError } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";

export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="grid max-w-3xl gap-4"><AdminError detail={error.digest ? `Reference ${error.digest}` : error.message} /><div><Button size="sm" onClick={reset}>Try again</Button></div></div>;
}
