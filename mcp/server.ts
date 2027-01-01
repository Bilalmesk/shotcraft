/**
 * ShotCraft MCP server — gives AI agents the ability to generate store
 * screenshots, list themes/sizes, and preview designs.
 *
 * Runs over stdio. Uses the same renderer as the browser editor.
 */

import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { renderToPng, registerFonts } from "../src/node/host.js";
import { THEMES, THEMES_BY_ID, getTheme, THEME_VIBES } from "../src/core/themes.js";
import { EXPORT_TARGETS, findTarget, targetsFor } from "../src/core/specs.js";
import { COPY_FORMULAS, EYEBROW_IDEAS, DECK_ARC } from "../src/core/copy.js";
import type { Slide, Theme, ScreenshotImage, Platform } from "../src/core/types.js";
import { DEVICES } from "../src/core/devices.js";
import { directionSchema, slideDesignSchema } from "../src/core/design-schema.js";
import { forTarget, projectTheme, targetSlides } from "../src/core/auto-design.js";
import { makeProject } from "../src/core/project.js";
import { exportDesign, projectTargets, readDesign, registerAutoDesign, renderProjectSlide, result } from "./auto-design.js";

const server = new McpServer({ name: "shotcraft", version: "1.0.0" });

registerFonts();
registerAutoDesign(server);

/* ── helpers ───────────────────────────────────────────────────────── */

const deviceStyleEnum = z.enum(["iphone", "android", "ipad", "mac", "frameless"]);

const layoutSchema = z.object({
  composition: z.enum(["split", "hero", "editorial", "store", "overlay", "minimal"]).optional()
    .describe("Frame composition: split (text above device), hero (stage-lit device), editorial (text column), store (accent rule and large device), overlay (floating caption), minimal"),
  textPlacement: z.enum(["top", "bottom", "left", "right", "center-overlay", "behind"]).optional(),
  deviceAlign: z.number().min(-1).max(1).optional().describe("Horizontal device alignment: -1 left, 0 center, 1 right"),
  deviceScale: z.number().min(0.4).max(1).optional().describe("Device size as a fraction of available space"),
  tilt: z.number().min(-15).max(15).optional().describe("Device rotation in degrees")
}).optional();

const deviceSchema = z.object({
  style: deviceStyleEnum.optional(),
  model: z.string().optional().describe("Exact device id from list_devices, e.g. iphone-16-pro-max, iphone-se, pixel-9-pro, galaxy-s25"),
  zoom: z.number().min(1).max(2.5).optional().describe("Screenshot zoom inside the device"),
  offsetY: z.number().min(-1).max(1).optional(),
  shadow: z.number().min(0).max(2).optional()
}).optional();

const backgroundSchema = z.object({
  kind: z.enum(["solid", "gradient", "mesh", "auto"]).optional(),
  color: z.string().optional().describe("Hex color, e.g. #0B1020"),
  color2: z.string().optional().describe("Gradient end hex color"),
  angle: z.number().min(0).max(360).optional(),
  decorate: z.boolean().optional()
}).optional();

const slideSchema = z.object({
  headline: z.string().describe("The main attention line for this slide"),
  subheadline: z.string().optional(),
  eyebrow: z.string().optional(),
  screenshotPath: z.string().optional().describe("Path to a screenshot image file to emboss in the device (PNG/JPG)"),
  layout: layoutSchema,
  device: deviceSchema,
  background: backgroundSchema,
  design: slideDesignSchema.optional()
});

function buildSlide(input: z.infer<typeof slideSchema>, theme: Theme, index: number, images: ScreenshotImage[]): Slide {
  let imageId: string | undefined;
  if (input.screenshotPath) {
    const id = `img_${index}`;
    images.push({ id, name: input.screenshotPath.split(/[\\/]/).pop() ?? id, src: input.screenshotPath, width: 0, height: 0 });
    imageId = id;
  }
  // An eyebrow that repeats the headline prints the same word twice on the
  // poster; the headline wins and the eyebrow is dropped.
  const eyebrow = input.eyebrow && input.eyebrow.trim().toLowerCase() === input.headline.trim().toLowerCase() ? undefined : input.eyebrow;
  const layoutMerge = { ...theme.layout, ...(input.layout ?? {}) };
  return {
    id: `slide_${index}`,
    imageId,
    design: input.design,
    text: { headline: input.headline, subheadline: input.subheadline, eyebrow },
    background: { ...theme.background, ...(input.background ?? {}) } as Slide["background"],
    device: { style: "iphone", shadow: 1, zoom: 1, offsetY: 0, ...(input.device ?? {}) },
    layout: {
      composition: layoutMerge.composition,
      textPlacement: layoutMerge.textPlacement ?? "top",
      deviceAlign: layoutMerge.deviceAlign ?? 0,
      deviceScale: layoutMerge.deviceScale ?? 0.9,
      tilt: layoutMerge.tilt ?? 0
    }
  };
}

function resolveOutDir(dir: string | undefined, fallbackName: string): string {
  const base = dir && dir.trim() ? dir : join(process.cwd(), "shotcraft-out");
  return resolve(base, ...(dir && dir.trim() ? [] : [fallbackName]));
}

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

/* ── Tool: list themes ─────────────────────────────────────────────── */

server.registerTool(
  "list_themes",
  {
    title: "List themes",
    description: "List all ShotCraft themes with id, name, vibe and description. Use the id with generate_screenshots.",
    inputSchema: z.object({
      vibe: z.enum(["minimal", "bold", "gradient", "dark", "playful", "editorial", "retro", "corporate", "pastel", "neon"]).optional(),
      query: z.string().optional().describe("Case-insensitive search over theme names and descriptions")
    })
  },
  async ({ vibe, query }) => {
    let list = THEMES;
    if (vibe) list = list.filter((t) => t.vibe === vibe);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter((t) => (t.name + " " + t.blurb + " " + t.vibe).toLowerCase().includes(q));
    }
    const rows = list.map((t) => `- ${t.id} — ${t.name} [${t.vibe}] · ${t.blurb}`);
    return textResult(`${list.length} themes:\n${rows.join("\n")}`);
  }
);

/* ── Tool: list sizes ──────────────────────────────────────────────── */

server.registerTool(
  "list_sizes",
  {
    title: "List store sizes",
    description: "List every App Store / Google Play / Mac screenshot size supported, with required flags and notes.",
    inputSchema: z.object({
      platform: z.enum(["ios", "android", "mac", "tv"]).optional()
    })
  },
  async ({ platform }) => {
    const list = platform ? targetsFor(platform as Platform) : EXPORT_TARGETS;
    const rows = list.map((t) =>
      `- ${t.id} — ${t.label}: ${t.width}×${t.height} (${t.orientation})${t.required ? " [REQUIRED]" : ""}${t.note ? " · " + t.note : ""}`
    );
    return textResult(`${list.length} sizes:\n${rows.join("\n")}`);
  }
);

/* ── Tool: list devices ────────────────────────────────────────────── */

server.registerTool(
  "list_devices",
  {
    title: "List device frames",
    description: "List the device frames available for embossing screenshots (iPhone, Android, iPad, Mac).",
    inputSchema: z.object({})
  },
  async () => {
    const rows = Object.values(DEVICES).map((d) => `- ${d.id} — ${d.name} (${d.platform}), aspect ${d.aspect.toFixed(4)}, notch: ${d.notch}`);
    return textResult(`Device frames:\n${rows.join("\n")}`);
  }
);

/* ── Tool: copy ideas ──────────────────────────────────────────────── */

server.registerTool(
  "get_copy_ideas",
  {
    title: "Get copy ideas",
    description: "Return headline formulas, eyebrow labels and the 5-slide narrative arc for writing store screenshot copy.",
    inputSchema: z.object({})
  },
  async () => {
    const formulas = COPY_FORMULAS.map((f) => `- ${f.label}: ${f.template} (e.g. "${f.example}")`).join("\n");
    const eyebrows = EYEBROW_IDEAS.join(", ");
    const arc = DECK_ARC.map((a, i) => `${i + 1}. ${a.role}: ${a.guidance}`).join("\n");
    return textResult(`## Formulas\n${formulas}\n\n## Eyebrows\n${eyebrows}\n\n## Deck arc\n${arc}`);
  }
);

/* ── Tool: generate screenshots ────────────────────────────────────── */

server.registerTool(
  "generate_screenshots",
  {
    title: "Generate store screenshots",
    description:
      "Export an editable Auto Design project to numbered RGB PNGs and a ZIP using projectPath. Existing theme and slides inputs also render directly.",
    inputSchema: z.object({
      projectPath: z.string().optional().describe("Editable project.json from auto_design, review_design or Studio"),
      direction: directionSchema.optional(),
      theme: z.string().optional().describe("Theme id from list_themes, e.g. midnight-pro"),
      appName: z.string().optional().describe("Used for the output folder name"),
      slides: z.array(slideSchema).min(1).max(10).optional().describe("One entry per screenshot slide, in display order"),
      sizes: z.array(z.string()).optional().describe("Export target ids from list_sizes. Defaults to the required set for both stores."),
      platform: z.enum(["ios", "android", "mac", "all"]).optional().describe("Convenience: render the common set for a platform if sizes is omitted"),
      outDir: z.string().optional().describe("Directory to write PNGs into. Defaults to ./shotcraft-out/<app>")
    })
  },
  async ({ projectPath, direction, theme, appName, slides, sizes, platform: platformArg, outDir }) => {
    if (projectPath) {
      const project = await readDesign(projectPath);
      const dir = resolveOutDir(outDir, "design");
      const targets = projectTargets(project, sizes);
      return result({ projectPath: resolve(projectPath), ...await exportDesign(project, targets, dir) });
    }
    if (!theme || !slides) throw new Error("Provide projectPath or both theme and slides.");
    const th = getTheme(theme);
    if (!THEMES_BY_ID[theme]) {
      return textResult(`Unknown theme "${theme}". Use list_themes to see valid ids. Defaulting is disabled so you get what you asked for.`);
    }

    const chosen = direction ? projectTargets({ ...makeProject(), direction }, sizes) : pickTargets(sizes, platformArg);
    if (chosen.length === 0) return textResult("No valid sizes selected.");

    const images: ScreenshotImage[] = [];
    const builtSlides = slides.map((s, i) => buildSlide(s, th, i, images));
    if (direction || builtSlides.some((slide) => slide.design)) {
      const project = { ...makeProject(appName), themeId: theme, direction, slides: builtSlides, images };
      return result(await exportDesign(project, chosen, resolveOutDir(outDir, "design")));
    }

    // Validate screenshot paths up front for a clear error.
    for (const img of images) {
      if (!isDataUrl(img.src) && !existsSync(img.src)) {
        return textResult(`Screenshot not found: ${img.src}`);
      }
    }

    const dir = resolveOutDir(outDir, appName ?? "screenshots");
    await mkdir(dir, { recursive: true });

    const written: string[] = [];
    for (const target of chosen) {
      const sub = join(dir, target.id);
      await mkdir(sub, { recursive: true });
      for (let i = 0; i < builtSlides.length; i++) {
        const slide = builtSlides[i]!;
        // Load real image bytes if a file path was given.
        let image: ScreenshotImage | undefined;
        if (slide.imageId) {
          const meta = images.find((m) => m.id === slide.imageId)!;
          image = await loadImageMeta(meta);
        }
        const png = await renderToPng({ slide, theme: th, width: target.width, height: target.height, image });
        const file = join(sub, `${String(i + 1).padStart(2, "0")}-${safeName(slide.text.headline)}.png`);
        await writeFile(file, png);
        written.push(file);
      }
    }

    const summary = [
      `Rendered ${written.length} screenshots (${chosen.length} sizes × ${builtSlides.length} slides) with theme "${th.name}".`,
      `Output: ${dir}`,
      "",
      ...written.map((w) => "  " + w)
    ].join("\n");
    return textResult(summary);
  }
);

/* ── Tool: render one ──────────────────────────────────────────────── */

server.registerTool(
  "render_slide",
  {
    title: "Render a single slide",
    description: "Render one slide to a single PNG. Fast way to preview a design before rendering a whole set.",
    inputSchema: z.object({
      ...slideSchema.partial().shape,
      projectPath: z.string().optional().describe("Editable project.json from auto_design, review_design or Studio"),
      index: z.number().int().min(1).optional().describe("One-based slide index"),
      preview: z.boolean().optional().describe("Return a compact PNG for visual inspection"),
      direction: directionSchema.optional(),
      theme: z.string().optional(),
      size: z.string().optional().describe("Export target id, e.g. iphone-6.9"),
      width: z.number().int().min(1).max(8000).optional(),
      height: z.number().int().min(1).max(8000).optional(),
      out: z.string().describe("Output PNG file path")
    })
  },
  async ({ projectPath, index, preview, direction, theme, size, width, height, out, ...input }) => {
    const outPath = resolve(out);
    if (projectPath) {
      const project = await readDesign(projectPath);
      const target = projectTargets(project, size ? [size] : undefined)[0]!;
      const slide = targetSlides(project, target)[(index ?? 1) - 1];
      if (!slide) throw new Error("No slide at that index for the selected target.");
      const png = await renderProjectSlide(project, slide, target, preview ? 480 : undefined);
      await mkdir(dirname(outPath), { recursive: true });
      await writeFile(outPath, png);
      return result({ path: outPath, target: target.id, projectPath: resolve(projectPath) }, preview ? png : undefined);
    }
    if (!theme || input.headline === undefined) throw new Error("Provide projectPath or both theme and headline.");
    const th = getTheme(theme);
    const target = size ? findTarget(size) : undefined;
    const W = width ?? target?.width ?? 1320;
    const H = height ?? target?.height ?? 2868;

    const images: ScreenshotImage[] = [];
    const slide = buildSlide({ ...input, headline: input.headline }, th, 0, images);
    let image: ScreenshotImage | undefined;
    if (slide.imageId) image = await loadImageMeta(images[0]!);

    const ratio = preview ? Math.min(1, 480 / W) : 1;
    const png = await renderToPng({
      slide: target ? forTarget(slide, target) : slide, theme: projectTheme({ ...makeProject(), direction }, th),
      width: Math.round(W * ratio), height: Math.round(H * ratio), image, locale: direction?.locale,
      featureGraphic: target?.id === "play-feature"
    });
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, png);
    return preview ? result({ path: outPath }, png) : textResult(`Wrote ${outPath} (${W}×${H}, theme "${th.name}").`);
  }
);

/* ── Tool: describe a project ──────────────────────────────────────── */

server.registerTool(
  "recommend_theme",
  {
    title: "Recommend a theme",
    description: "Given an app category or vibe words, recommend the best-matching ShotCraft themes.",
    inputSchema: z.object({
      category: z.string().describe("e.g. 'fitness', 'personal finance', 'photo editor', 'kids learning'"),
      keywords: z.array(z.string()).optional().describe("Extra vibe words, e.g. ['premium','dark','playful']")
    })
  },
  async ({ category, keywords }) => {
    const q = (category + " " + (keywords ?? []).join(" ")).toLowerCase();
    const words = q.split(/[^a-z]+/).filter((w) => w.length > 2);
    const scored = THEMES.map((t) => {
      const hay = (t.name + " " + t.blurb + " " + t.vibe + " " + t.id).toLowerCase();
      let score = 0;
      for (const w of words) if (hay.includes(w)) score += 2;
      if (keywords) for (const k of keywords) if (hay.includes(k.toLowerCase())) score += 3;
      return { t, score };
    }).sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 4).map(({ t, score }) => `- ${t.id} — ${t.name} [${t.vibe}] (match ${score}) · ${t.blurb}`);
    return textResult(`Recommended themes for "${category}":\n${top.join("\n")}`);
  }
);

/* ── Resources ─────────────────────────────────────────────────────── */

server.registerResource(
  "themes-catalog",
  "shotcraft://themes",
  { title: "ShotCraft theme catalog", description: "All themes as JSON", mimeType: "application/json" },
  async (uri) => ({
    contents: [{
      uri: uri.href,
      mimeType: "application/json",
      text: JSON.stringify(THEMES.map((t) => ({ id: t.id, name: t.name, vibe: t.vibe, blurb: t.blurb, palette: t.palette })), null, 2)
    }]
  })
);

server.registerResource(
  "sizes-catalog",
  "shotcraft://sizes",
  { title: "Store sizes", description: "All export targets as JSON", mimeType: "application/json" },
  async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(EXPORT_TARGETS, null, 2) }]
  })
);

server.registerResource(
  "vibes",
  "shotcraft://vibes",
  { title: "Theme vibes", description: "Available theme vibes", mimeType: "application/json" },
  async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(THEME_VIBES) }]
  })
);

/* ── Prompts ───────────────────────────────────────────────────────── */

server.registerPrompt(
  "design_store_screenshots",
  {
    title: "Design a store screenshot set",
      description: "Guides a vision-capable agent from real captures through art direction, visual review and store export.",
    argsSchema: {
      app: z.string().describe("App name and one-line description"),
      category: z.string().optional().describe("Optional app category"),
      request: z.string().optional().describe("Requested language, exact image count, targets and local paths")
    }
  },
  ({ app, category, request }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Make professional App Store or Google Play screenshots for ${app}${category ? ` (${category})` : ""}. ${request ?? ""}
1. Call inspect_captures with the user's local paths and view the actual images. Identify the audience, brand, lead outcome and distinct supporting benefits. Flag loading, splash and repeated screens. Ask one question if a claim requires missing facts.
2. Call auto_design with per-capture evidence, short benefit headlines in the requested language, and any important source regions. A region is normalized x/y/w/h. Use exclusion for unhelpful images and respect exact counts. Never invent features, reviews or prices and never redraw the UI.
3. Inspect the returned preview sheet. Compare at least two substantially different layouts where the result is weak. Use review_design to refine only those slides. Check actual images at thumbnail size and with render_slide for individual previews. Consider text clipping, legibility, system chrome, cropping and UI obstruction.
4. Use list_sizes to confirm targets. Use generate_screenshots with the revised projectPath and requested sizes. Treat play-feature as its own format. Deliver the editable project, the preview and final PNG/ZIP paths.`
      }
    }]
  })
);

/* ── supporting logic ──────────────────────────────────────────────── */

function pickTargets(sizes: string[] | undefined, platform: "ios" | "android" | "mac" | "all" | undefined) {
  if (sizes && sizes.length) {
    return sizes.map((s) => findTarget(s)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  }
  if (platform && platform !== "all") return EXPORT_TARGETS.filter((t) => t.platform === platform && (t.required || platform === "android"));
  // Default: everything required across stores.
  return EXPORT_TARGETS.filter((t) => t.required || t.platform === "android");
}

function isDataUrl(s: string): boolean {
  return s.startsWith("data:");
}

function safeName(s: string): string {
  return (s || "slide").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "slide";
}

async function loadImageMeta(meta: ScreenshotImage): Promise<ScreenshotImage> {
  if (isDataUrl(meta.src)) return meta;
  // Resolve dimensions from the loader lazily; the host reads the file itself.
  return meta;
}

/* ── boot ──────────────────────────────────────────────────────────── */

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stay alive
  await new Promise(() => {});
}

main().catch((err) => {
  process.stderr.write(`shotcraft-mcp fatal: ${String(err)}\n`);
  process.exit(1);
});
