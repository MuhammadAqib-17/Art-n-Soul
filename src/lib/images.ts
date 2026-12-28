import "server-only";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export class UploadError extends Error {}

/**
 * Accepts an untrusted upload and returns a clean WebP. Decoding and re-encoding
 * proves it is really an image, and drops metadata such as GPS location.
 */
export async function processUpload(file: File, maxSide: number) {
  if (file.size === 0) throw new UploadError("That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Images must be 8 MB or smaller.");
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const image = sharp(input, { limitInputPixels: 60_000_000, failOn: "error" });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new UploadError("Use a JPG, PNG or WebP image.");
    const { data, info } = await image.rotate().resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof UploadError) throw error;
    throw new UploadError("That file could not be read as an image. Use a JPG, PNG or WebP.");
  }
}
