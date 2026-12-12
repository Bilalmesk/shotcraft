/**
 * Node rendering host — runs the shared ShotCraft renderer on @napi-rs/canvas.
 * This is what lets the MCP server and CLI produce byte-identical output to
 * the browser editor.
 */

import { Image, createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { existsSync } from "node:fs";
import { dirname, join, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

import type { Slide, Theme, ScreenshotImage } from "../core/types.js";
import { makeFontMapper, renderSlide } from "../core/renderer.js";
import type { Ctx, ImageLoader } from "../core/renderer.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Font files, same set the web app self-hosts. */
const FONT_FILES: { file: string; family: string }[] = [
  { file: "Inter-Variable.ttf", family: "Inter" },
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
      // loadImage waits for the decode. Setting .src leaves width and height at
      // zero until the decode finishes, and the device then draws nothing: that
      // is why every exported screenshot had a black screen inside the phone.
      if (src.startsWith("data:")) {
        const comma = src.indexOf(",");
        const b64 = src.slice(comma + 1);
        img = await loadImage(Buffer.from(b64, "base64") as never);
      } else {
        const p = isAbsolute(src) ? src : resolve(src);
        img = await loadImage(p as never);
      }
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
  /** Small mark naming the tool that produced the image, drawn in the corner. */
  stamp?: string;
}

/** Load a screenshot file into a canvas image the renderer can draw. The MCP
 * server and the CLI both used to hand the renderer a plain {src, width: 0}
 * record, which is not drawable, so the device was painted empty. */
export async function loadNodeImage(src: string): Promise<Image> {
  // The Image object decodes asynchronously: setting src leaves width and
  // height at zero until it finishes, and the renderer then draws nothing.
  // loadImage waits for the decode.
  const source = src.startsWith("data:")
    ? Buffer.from(src.slice(src.indexOf(",") + 1), "base64")
    : (isAbsolute(src) ? src : resolve(src));
  return loadImage(source as never);
}

export async function renderToPng(input: NodeRenderInput): Promise<Buffer> {
  if (!fontsReady) registerFonts();
  let image = input.image;
  if (image && image.src && (!image.width || !image.height)) {
    image = (await loadNodeImage(image.src)) as unknown as ScreenshotImage;
  }
  const canvas = createCanvas(input.width, input.height);
  const ctx = canvas.getContext("2d") as unknown as Ctx;
  await renderSlide({
    ctx,
    width: input.width,
    height: input.height,
    slide: input.slide,
    theme: input.theme,
    image,
    loader,
    fonts
  });
  if (input.stamp) drawStamp(ctx, input.width, input.height, input.stamp);
  return canvas.toBuffer("image/png");
}

/** A set has to be identifiable on sight, so every image carries the name of
 * the tool that made it. A dark pill keeps it legible on light and dark art
 * without touching the composition. */
function drawStamp(ctx: Ctx, width: number, height: number, text: string) {
  const size = Math.max(14, Math.round(width * 0.017));
  const padX = size * 0.6;
  const padY = size * 0.42;
  ctx.save();
  ctx.font = `${size}px "Inter", sans-serif`;
  const w = ctx.measureText(text).width + padX * 2;
  const h = size + padY * 2;
  const x = width - w - width * 0.03;
  const y = height - h - height * 0.014;
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + padX, y + h / 2);
  ctx.restore();
}

export { createCanvas };
