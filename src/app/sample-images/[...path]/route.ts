import { readFile } from "node:fs/promises";
import path from "node:path";
import { showMockProducts } from "@/config/data-source";

const FILE = /^(artworks\/[a-z0-9-]+\/\d+|gallery\/[a-z0-9-]+)\.webp$/;

/** Pictures for the sample catalogue. Answers 404 unless SHOW_MOCK_PRODUCTS is on. */
export async function GET(_: Request, { params }: RouteContext<"/sample-images/[...path]">) {
  const file = (await params).path.join("/");
  if (!showMockProducts || !FILE.test(file)) return new Response("Not found", { status: 404 });
  const body = await readFile(path.join(process.cwd(), "seed", "images", file)).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600" } });
}
