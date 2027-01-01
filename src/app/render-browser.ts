/**
 * Browser render pipeline: turns the editor state into canvas pixels, both for
 * the live preview and for full-resolution export.
 */

import type { Slide, Theme } from "../core/types.js";
import { makeFontMapper, renderSlide } from "../core/renderer.js";
import type { Ctx, ImageLoader } from "../core/renderer.js";
import { rgbPng, rgbScanlines } from "../core/png.js";
import { loadImage } from "./images.js";

const cached = new Map<string, Promise<HTMLImageElement>>();
export const browserImageLoader: ImageLoader = async (src) => {
  let loading = cached.get(src);
  if (!loading) {
    if (!/^(data:image\/(?:png|jpeg|webp|avif|gif);base64,|blob:)/i.test(src)) throw new Error("Use a local image.");
    loading = loadImage(src).catch((error) => { cached.delete(src); throw error; });
    if (cached.size >= 24) cached.delete(cached.keys().next().value!);
    cached.set(src, loading);
  }
  const img = await loading;
  return { width: img.naturalWidth, height: img.naturalHeight, draw: (ctx, x, y, w, h) => ctx.drawImage(img, x, y, w, h) };
};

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
  locale?: string;
  featureGraphic?: boolean;
}

const activePaints = new WeakMap<HTMLCanvasElement, symbol>();

/** Draw a single slide to a canvas element at the given pixel size. */
export async function drawToCanvas(args: DrawArgs): Promise<void> {
  const { canvas, slide, theme, width, height, imageSrc, locale, featureGraphic } = args;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const token = Symbol();
  activePaints.set(canvas, token);
  const staging = document.createElement("canvas");
  staging.width = Math.round(width * dpr);
  staging.height = Math.round(height * dpr);
  const ctx = staging.getContext("2d") as Ctx | null;
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const image = imageSrc
    ? { id: slide.imageId ?? "img", name: "", src: imageSrc, width, height }
    : undefined;
  await renderSlide({
    ctx, width, height, slide, theme, image, loader: browserImageLoader, fonts: getFonts(), locale, featureGraphic
  });
  if (activePaints.get(canvas) !== token) return;
  canvas.width = staging.width;
  canvas.height = staging.height;
  canvas.style.aspectRatio = `${width} / ${height}`;
  canvas.getContext("2d")?.drawImage(staging, 0, 0);
}

/** Render a slide at full export resolution and return a Blob (PNG). */
export async function renderToBlob(args: Omit<DrawArgs, "canvas">): Promise<Blob> {
  const { slide, theme, width, height, imageSrc, locale, featureGraphic } = args;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false }) as Ctx | null;
  if (!ctx) throw new Error("No 2D context");
  const image = imageSrc
    ? { id: slide.imageId ?? "img", name: "", src: imageSrc, width, height }
    : undefined;
  await renderSlide({ ctx, width, height, slide, theme, image, loader: browserImageLoader, fonts: getFonts(), locale, featureGraphic });
  const scanlines = rgbScanlines(width, height, ctx.getImageData(0, 0, width, height).data);
  const compressed = new Blob([scanlines]).stream().pipeThrough(new CompressionStream("deflate"));
  const png = rgbPng(width, height, new Uint8Array(await new Response(compressed).arrayBuffer()));
  return new Blob([png], { type: "image/png" });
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
