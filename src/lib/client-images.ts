/** Vercel refuses any request above 4.5 MB, so the pictures sent together must stay below this. */
export const MAX_REQUEST_BYTES = 4_000_000;
/** [share of the longest side, JPEG quality]. The first is the usual one, the rest are for very detailed pictures. */
const tries = [[1, 0.9], [1, 0.8], [0.8, 0.8], [0.6, 0.75], [0.45, 0.7]] as const;

/** Shrinks a photo in the browser before upload, so phone pictures send quickly and fit in one request. */
export async function shrinkImage(file: File, maxSide: number, maxBytes = MAX_REQUEST_BYTES): Promise<File> {
  if (file.size < Math.min(1_000_000, maxBytes)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const canvas = document.createElement("canvas");
    let smallest = file;
    for (const [share, quality] of tries) {
      const scale = Math.min(1, (maxSide * share) / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size < smallest.size) smallest = new File([blob], file.name, { type: "image/jpeg" });
      if (smallest.size <= maxBytes) break;
    }
    bitmap.close();
    return smallest;
  } catch {
    return file; // Let the server decide and explain.
  }
}
