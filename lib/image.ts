export type Source = HTMLVideoElement | ImageBitmap;
const sizeOf = (s: Source) => (s instanceof ImageBitmap ? [s.width, s.height] : [s.videoWidth, s.videoHeight]) as [number, number];

/** Whole picture, no side longer than `max`. */
export function fit(src: Source, max: number): HTMLCanvasElement {
  const [w, h] = sizeOf(src), k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext("2d", { willReadFrequently: true })!.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
/** Square from the middle of a picture. */
export function square(src: Source | HTMLCanvasElement, side: number): HTMLCanvasElement {
  const [w, h] = src instanceof HTMLCanvasElement ? [src.width, src.height] : sizeOf(src), s = Math.min(w, h), c = document.createElement("canvas");
  c.width = c.height = side;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.imageSmoothingQuality = "high";
  x.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, side, side);
  return c;
}
export const pixels = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
export async function openFile(f: File): Promise<ImageBitmap> {
  if (f.size > 40e6) throw new Error("That photo is too big. Use one under 40 MB.");
  try { return await createImageBitmap(f); } catch { throw new Error("That file isn't a photo this browser can open. Try a JPG or PNG."); }
}
