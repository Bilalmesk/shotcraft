/**
 * ShotCraft CLI — script the studio from the terminal / CI.
 *
 *   shotcraft render --theme midnight-pro --headline "Track anything" \
 *     --screenshot ./home.png --sizes iphone-6.9,play-phone --out ./out
 *
 *   shotcraft deck --file deck.json          # render a full multi-slide set
 *   shotcraft themes                          # list themes
 *   shotcraft sizes                           # list store sizes
 */

import { writeFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { renderToPng, registerFonts } from "../src/node/host.js";
import { THEMES, getTheme } from "../src/core/themes.js";
import { EXPORT_TARGETS, findTarget } from "../src/core/specs.js";
import type { Slide, ScreenshotImage, Theme } from "../src/core/types.js";

/* ── arg parsing ───────────────────────────────────────────────────── */

function args(): { cmd: string; flags: Record<string, string> } {
  const argv = process.argv.slice(2);
  const cmd = argv[0] ?? "help";
  const flags: Record<string, string> = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) { flags[key] = next; i++; }
      else flags[key] = "true";
    }
  }
  return { cmd, flags };
}

interface SlideOpts {
  device?: Slide["device"]["style"];
  model?: string;
  composition?: Slide["layout"]["composition"];
}

function buildSlide(theme: Theme, headline: string, sub: string | undefined, eyebrow: string | undefined, screenshot: string | undefined, images: ScreenshotImage[], opts: SlideOpts = {}): Slide {
  let imageId: string | undefined;
  if (screenshot) {
    imageId = "img_0";
    images.push({ id: imageId, name: screenshot, src: screenshot, width: 0, height: 0 });
  }
  return {
    id: "slide_" + Math.random().toString(36).slice(2, 8),
    imageId,
    text: { headline, subheadline: sub, eyebrow },
    background: { ...theme.background },
    device: { style: opts.device ?? "iphone", model: opts.model, shadow: 1, zoom: 1, offsetY: 0 },
    layout: {
      composition: opts.composition ?? theme.layout.composition,
      textPlacement: theme.layout.textPlacement ?? "top",
      deviceAlign: theme.layout.deviceAlign ?? 0,
      deviceScale: theme.layout.deviceScale ?? 0.9,
      tilt: theme.layout.tilt ?? 0
    }
  };
}

/* ── commands ──────────────────────────────────────────────────────── */

async function cmdThemes() {
  for (const t of THEMES) console.log(`${t.id.padEnd(18)} ${t.name.padEnd(20)} [${t.vibe}]  ${t.blurb}`);
}

async function cmdSizes() {
  for (const t of EXPORT_TARGETS) {
    console.log(`${t.id.padEnd(20)} ${t.label.padEnd(22)} ${String(t.width).padStart(5)}×${String(t.height).padEnd(5)} ${t.platform}${t.required ? "  [required]" : ""}`);
  }
}

async function cmdRender(flags: Record<string, string>) {
  registerFonts();
  const theme = getTheme(flags.theme ?? "midnight-pro");
  const headline = flags.headline ?? "Your headline here";
  const images: ScreenshotImage[] = [];
  const slide = buildSlide(theme, headline, flags.sub, flags.eyebrow, flags.screenshot, images, {
    device: flags.device as SlideOpts["device"],
    model: flags.model,
    composition: flags.composition as SlideOpts["composition"]
  });

  const sizeIds = (flags.sizes ?? "iphone-6.9").split(",").map((s) => s.trim());
  const targets = sizeIds.map((id) => findTarget(id)).filter(Boolean) as NonNullable<ReturnType<typeof findTarget>>[];
  if (targets.length === 0) { console.error("No valid sizes. Run `shotcraft sizes`."); process.exit(1); }

  const outDir = resolve(flags.out ?? "out");
  await mkdir(outDir, { recursive: true });

  let count = 0;
  for (const t of targets) {
    const png = await renderToPng({
      slide, theme, width: t.width, height: t.height,
      image: slide.imageId ? images[0] : undefined
    });
    const file = join(outDir, `${t.id}.png`);
    await writeFile(file, png);
    console.log(`wrote ${file} (${t.width}×${t.height})`);
    count++;
  }
  console.log(`Done. ${count} file(s) in ${outDir}`);
}

interface DeckFile {
  theme: string;
  appName?: string;
  sizes?: string[];
  slides: {
    headline: string;
    subheadline?: string;
    eyebrow?: string;
    screenshotPath?: string;
    device?: Slide["device"]["style"];
    model?: string;
    composition?: Slide["layout"]["composition"];
  }[];
}

async function cmdDeck(flags: Record<string, string>) {
  registerFonts();
  const file = flags.file;
  if (!file) { console.error("--file deck.json required"); process.exit(1); }
  const deck = JSON.parse(await readFile(file, "utf8")) as DeckFile;
  const theme = getTheme(deck.theme);
  const images: ScreenshotImage[] = [];
  const slides = deck.slides.map((s, i) => {
    const sl = buildSlide(theme, s.headline, s.subheadline, s.eyebrow, s.screenshotPath, images, {
      device: s.device,
      model: s.model,
      composition: s.composition
    });
    if (s.screenshotPath) sl.imageId = `img_${i}`;
    return sl;
  });
  // fix image ids per slide
  images.length = 0;
  slides.forEach((sl, i) => {
    const src = deck.slides[i]?.screenshotPath;
    if (src) { const id = `img_${i}`; images.push({ id, name: src, src, width: 0, height: 0 }); sl.imageId = id; }
  });

  const sizeIds = deck.sizes ?? ["iphone-6.9", "ipad-13", "play-phone"];
  const targets = sizeIds.map((id) => findTarget(id)).filter(Boolean) as NonNullable<ReturnType<typeof findTarget>>[];
  const outDir = resolve(flags.out ?? join("out", deck.appName ?? "deck"));
  await mkdir(outDir, { recursive: true });

  for (const t of targets) {
    const sub = join(outDir, t.id);
    await mkdir(sub, { recursive: true });
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i]!;
      const png = await renderToPng({
        slide, theme, width: t.width, height: t.height,
        image: images.find((m) => m.id === slide.imageId)
      });
      const file = join(sub, `${String(i + 1).padStart(2, "0")}-${(slide.text.headline || "slide").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30)}.png`);
      await writeFile(file, png);
      console.log(`wrote ${file}`);
    }
  }
  console.log(`Done. Output in ${outDir}`);
}

async function cmdHelp() {
  console.log(`ShotCraft CLI

  shotcraft themes
  shotcraft sizes
  shotcraft render --theme <id> --headline "..." [--sub "..."] [--eyebrow "NEW"] [--screenshot ./home.png] [--device iphone|android|ipad|mac] [--model iphone-16-pro-max] [--composition split|hero|editorial|store|overlay|minimal] [--sizes iphone-6.9,play-phone] [--out ./out]
  shotcraft deck --file deck.json [--out ./out]

Everything renders locally with the same engine as the web studio and the MCP server.`);
}

/* ── entry ─────────────────────────────────────────────────────────── */

const { cmd, flags } = args();
try {
  switch (cmd) {
    case "themes": await cmdThemes(); break;
    case "sizes": await cmdSizes(); break;
    case "render": await cmdRender(flags); break;
    case "deck": await cmdDeck(flags); break;
    default: await cmdHelp();
  }
} catch (e) {
  console.error("Error:", (e as Error).message);
  process.exit(1);
}

void existsSync;
void dirname;
