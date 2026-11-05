/**
 * Browser-side image processing, so uploads stay small on the free Supabase plan.
 * Screenshots are decoded and redrawn on a canvas, then saved as WebP (JPEG on old Safari).
 * Redrawing strips EXIF metadata such as GPS location, and anything that isn't a real
 * image fails to decode, so disguised files never get uploaded. (Clips are TikTok links.)
 */
import { MAX_SCREENSHOT_MB } from "./constants";

const MAX_IMAGE_SIDE = 1920;

function canvasToBlob(c: HTMLCanvasElement, type: string, q: number) {
  return new Promise<Blob | null>((res) => c.toBlob(res, type, q));
}

export async function compressImage(file: File): Promise<File> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("That file isn't a valid image. Use a PNG, JPG or WebP screenshot.");
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  let blob = await canvasToBlob(c, "image/webp", 0.8);
  // Safari before 16 ignores WebP and silently returns PNG
  if (!blob || blob.type !== "image/webp") blob = await canvasToBlob(c, "image/jpeg", 0.82);
  if (!blob) throw new Error("Couldn't process that image. Try another screenshot.");
  if (blob.size > MAX_SCREENSHOT_MB * 1024 * 1024) throw new Error(`That image is still over ${MAX_SCREENSHOT_MB} MB after compression. Try a smaller screenshot.`);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `screenshot.${ext}`, { type: blob.type });
}
