import "server-only";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { COMMISSION_BUCKET, createPrivilegedClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import type { commissionSchema } from "@/validations";

type Image = { data: Buffer; width: number; height: number };

/** Files first, then one transaction for the request. A failure cleans up its files. */
export async function createRequest(input: z.infer<typeof commissionSchema>, images: Image[], userId: string | null) {
  const db = createPrivilegedClient();
  const storage = db.storage.from(COMMISSION_BUCKET);
  const id = randomUUID();
  const paths: string[] = [];
  try {
    for (const image of images) {
      const path = `${id}/${randomUUID()}.webp`;
      const { error } = await storage.upload(path, image.data, { contentType: "image/webp" });
      if (error) throw error;
      paths.push(path);
    }
    const { data, error } = await db.rpc("create_custom_request", { p: { ...input, id, user_id: userId, images: paths } satisfies Json });
    if (error) throw error;
    const saved = data as { id: string; reference: string; existing: boolean };
    if (saved.existing && paths.length) await storage.remove(paths);
    return saved;
  } catch (error) {
    if (paths.length) await storage.remove(paths);
    throw error;
  }
}
