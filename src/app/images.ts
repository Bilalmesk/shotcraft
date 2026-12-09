/**
 * Screenshot image intake: validates, optionally downsizes huge captures, and
 * stores them as data URLs so the whole project stays in localStorage.
 */

import type { ScreenshotImage } from "../core/types.js";
import { uid } from "../core/project.js";

const MAX_DIM = 1600; // store captures at a sane size; export scales up crisply

export async function fileToImage(file: File): Promise<ScreenshotImage> {
  const dataUrl = await readFile(file);
  const img = await loadImage(dataUrl);
  let { naturalWidth: w, naturalHeight: h } = img;

  let src = dataUrl;
  if (w > MAX_DIM || h > MAX_DIM) {
    const scale = MAX_DIM / Math.max(w, h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
    src = downscale(img, w, h);
  }

  return {
    id: uid("img"),
    name: file.name.replace(/\.[^.]+$/, ""),
    src,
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
  return { id: uid("img"), name: "Sample", src: c.toDataURL("image/png"), width: w, height: h };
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
