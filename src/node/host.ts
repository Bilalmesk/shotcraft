/**
 * Node rendering host — runs the shared ShotCraft renderer on @napi-rs/canvas.
 * MCP and the CLI share composition code with the browser editor.
 */

import { Image, createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

import type { Slide, Theme, ScreenshotImage } from "../core/types.js";
import { makeFontMapper, renderSlide } from "../core/renderer.js";
import type { Ctx, ImageLoader, RenderMetrics } from "../core/renderer.js";
import { rgbPng, rgbScanlines } from "../core/png.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Font files, same set the web app self-hosts. */
const FONT_FILES: { file: string; family: string }[] = [
  { file: "Inter-Variable.ttf", family: "Inter" },
  { file: "NotoSansArabic-Variable.ttf", family: "Noto Sans Arabic" },
  { file: "NotoSansHebrew-Variable.ttf", family: "Noto Sans Hebrew" },
  { file: "SpaceGrotesk-Variable.ttf", family: "Space Grotesk" },
  { file: "PlayfairDisplay-Variable.ttf", family: "Playfair Display" },
  { file: "DMSerifDisplay-Regular.ttf", family: "DM Serif Display" },
  { file: "JetBrainsMono-Variable.ttf", family: "JetBrains Mono" },
  { file: "Caveat-Variable.ttf", family: "Caveat" },
  { file: "ArchivoBlack-Regular.ttf", family: "Archivo Black" },
  { file: "Poppins-Regular.ttf", family: "Poppins" },
  { file: "Poppins-SemiBold.ttf", family: "Poppins" },
  { file: "Poppins-ExtraBold.ttf", family: "Poppins" },
  { file: "Poppins-Black.ttf", family: "Poppins" }
];

let fontsReady = false;

/** Locate public/fonts relative to the repo root (works from any cwd). */
function fontsDir(): string | null {
  const candidates = [
    process.env.SHOTCRAFT_FONTS,
    join(__dirname, "..", "..", "public", "fonts"),
    join(__dirname, "..", "public", "fonts"),
    join(process.cwd(), "public", "fonts"),
    join(process.cwd(), "shotcraft", "public", "fonts")
  ].filter(Boolean) as string[];
  for (const c of candidates) if (existsSync(c)) return c;
  return null;
}

export function registerFonts(): { ok: boolean; dir: string | null } {
  const dir = fontsDir();
  if (!dir) return { ok: false, dir: null };
  for (const f of FONT_FILES) {
    const p = join(dir, f.file);
    if (existsSync(p)) {
      try { GlobalFonts.registerFromPath(p, f.family); } catch { /* already registered */ }
    }
  }
  fontsReady = true;
  return { ok: true, dir };
}

/** Node image loader: accepts data URLs and file paths. */
export function nodeImageLoader(): ImageLoader {
  const cache = new Map<string, Image>();
  return async (src: string) => {
    let img = cache.get(src);
    if (!img) {
      img = await loadNodeImage(src);
      if (cache.size >= 24) cache.delete(cache.keys().next().value!);
      cache.set(src, img);
    }
    return {
      width: img.width,
      height: img.height,
      draw: (ctx, x, y, w, h) => ctx.drawImage(img as unknown as Parameters<Ctx["drawImage"]>[0], x, y, w, h)
    };
  };
}

const loader = nodeImageLoader();
const fonts = makeFontMapper(new Set());

export interface NodeRenderInput {
  slide: Slide;
  theme: Theme;
  width: number;
  height: number;
  image?: ScreenshotImage;
  locale?: string;
  featureGraphic?: boolean;
  inspect?: (metrics: RenderMetrics) => void;
}

/** Load a screenshot file into a canvas image the renderer can draw. The MCP
 * server and the CLI both used to hand the renderer a plain {src, width: 0}
 * record, which is not drawable, so the device was painted empty. */
export async function loadNodeImage(src: string): Promise<Image> {
  const source = src.startsWith("data:")
    ? Buffer.from(src.slice(src.indexOf(",") + 1), "base64")
    : await readFile(isAbsolute(src) ? src : resolve(src));
  return loadImage(source);
}

export async function renderToPng(input: NodeRenderInput): Promise<Buffer> {
  if (!fontsReady) registerFonts();
  const canvas = createCanvas(input.width, input.height);
  const ctx = canvas.getContext("2d") as unknown as Ctx;
  await renderSlide({
    ctx,
    width: input.width,
    height: input.height,
    slide: input.slide,
    theme: input.theme,
    image: input.image,
    loader,
    fonts,
    locale: input.locale,
    featureGraphic: input.featureGraphic,
    inspect: input.inspect
  });
  const scanlines = rgbScanlines(input.width, input.height, ctx.getImageData(0, 0, input.width, input.height).data);
  return Buffer.from(rgbPng(input.width, input.height, deflateSync(scanlines)));
}

export { createCanvas };
