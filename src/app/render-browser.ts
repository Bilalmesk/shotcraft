/**
 * Browser render pipeline: turns the editor state into canvas pixels, both for
 * the live preview and for full-resolution export.
 */

import type { Slide, Theme } from "../core/types.js";
import { makeFontMapper, renderSlide, browserImageLoader } from "../core/renderer.js";
import type { Ctx } from "../core/renderer.js";

const loader = browserImageLoader();

export function getFonts() {
  return makeFontMapper(new Set());
}

export interface DrawArgs {
  canvas: HTMLCanvasElement;
  slide: Slide;
  theme: Theme;
  width: number;
  height: number;
  imageSrc?: string;
}

/** Draw a single slide to a canvas element at the given pixel size. */
export async function drawToCanvas(args: DrawArgs): Promise<void> {
  const { canvas, slide, theme, width, height, imageSrc } = args;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.aspectRatio = `${width} / ${height}`;
  const ctx = canvas.getContext("2d") as Ctx | null;
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const image = imageSrc
    ? { id: slide.imageId ?? "img", name: "", src: imageSrc, width, height }
    : undefined;
  await renderSlide({
    ctx, width, height, slide, theme, image, loader, fonts: getFonts()
  });
}

/** Render a slide at full export resolution and return a Blob (PNG). */
export async function renderToBlob(args: DrawArgs): Promise<Blob> {
  const { slide, theme, width, height, imageSrc } = args;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d") as Ctx | null;
  if (!ctx) throw new Error("No 2D context");
  const image = imageSrc
    ? { id: slide.imageId ?? "img", name: "", src: imageSrc, width, height }
    : undefined;
  await renderSlide({ ctx, width, height, slide, theme, image, loader, fonts: getFonts() });
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
