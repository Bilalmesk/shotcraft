/**
 * Screenshot image intake preserves the original and makes a reduced Studio copy.
 */

import type { ScreenshotImage } from "../core/types.js";
import { uid } from "../core/project.js";
import { ANALYSIS_SIZE, analyzePixels } from "../core/auto-design.js";

const PREVIEW_DIM = 1100;

export async function fileToImage(file: File): Promise<ScreenshotImage> {
  const dataUrl = await readFile(file);
  if (!/^data:image\/(?:png|jpeg|webp|avif|gif);base64,/i.test(dataUrl)) {
    throw new Error(`Use a PNG, JPEG or WebP capture (${file.name}).`);
  }
  const img = await loadImage(dataUrl);
  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = PREVIEW_DIM / Math.max(w, h);

  return {
    id: uid("img"),
    name: file.name.replace(/\.[^.]+$/, ""),
    src: dataUrl,
    previewSrc: scale < 1 ? downscale(img, Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))) : undefined,
    width: w,
    height: h
  };
}

export function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read file"));
    r.readAsDataURL(file);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image"));
    img.src = src;
  });
}

export async function analyzeImage(image: ScreenshotImage) {
  const img = await loadImage(image.previewSrc ?? image.src);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ANALYSIS_SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE);
  return analyzePixels(ctx.getImageData(0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE).data);
}

function downscale(img: HTMLImageElement, w: number, h: number): string {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return img.src;
  ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL("image/png");
}

/** Creates a neutral mock phone screenshot so the studio is usable instantly. */
export function sampleImage(): ScreenshotImage {
  const w = 600, h = 1300;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#1b2b5a");
  g.addColorStop(1, "#3a1d6e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Fake app chrome
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, w, 90);
  ctx.fillStyle = "#fff";
  ctx.font = "600 34px sans-serif";
  ctx.fillText("Home", 40, 60);
  for (let i = 0; i < 5; i++) {
    const y = 140 + i * 200;
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    roundRectPath(ctx, 40, y, w - 80, 160, 24);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "500 28px sans-serif";
    ctx.fillText("Card " + (i + 1), 70, y + 90);
  }
  ctx.fillStyle = "rgba(120,180,255,0.9)";
  ctx.beginPath();
  ctx.arc(w - 90, h - 90, 46, 0, Math.PI * 2);
  ctx.fill();
  return { id: uid("img"), name: "Sample", src: c.toDataURL("image/png"), width: w, height: h, example: true };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
