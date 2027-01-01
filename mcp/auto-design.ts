import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import JSZip from "jszip";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { ANALYSIS_SIZE, analyzePixels, createDesign, forTarget, projectTheme, targetSlides } from "../src/core/auto-design.js";
import { backgroundFields, deviceFields, directionSchema, evidenceSchema, layoutFields, projectSchema, slideDesignSchema, targetId } from "../src/core/design-schema.js";
import { makeProject } from "../src/core/project.js";
import type { RenderMetrics } from "../src/core/renderer.js";
import { findTarget } from "../src/core/specs.js";
import { getTheme } from "../src/core/themes.js";
import type { ExportTarget, ProjectFile, ScreenshotImage, Slide } from "../src/core/types.js";
import { createCanvas, loadNodeImage, renderToPng } from "../src/node/host.js";

export function result(data: object, png?: Buffer) {
  const content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: "image/png" })[] = [
    { type: "text", text: JSON.stringify(data, null, 2) }
  ];
  if (png) content.push({ type: "image", mimeType: "image/png", data: png.toString("base64") });
  return { content };
}

const dataImage = /^data:image\/(?:png|jpeg|webp|avif|gif);base64,/i;

async function embed(path: string) {
  if (dataImage.test(path)) return path;
  const bytes = await readFile(path);
  if (bytes[0] === 137 && bytes.subarray(1, 4).toString() === "PNG") return `data:image/png;base64,${bytes.toString("base64")}`;
  if (bytes[0] === 255 && bytes[1] === 216) return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  if (bytes.subarray(8, 12).toString() === "WEBP") return `data:image/webp;base64,${bytes.toString("base64")}`;
  throw new Error(`Use a PNG, JPEG or WebP capture: ${basename(path)}`);
}

export async function readDesign(path: string): Promise<ProjectFile> {
  const project = projectSchema.parse(JSON.parse(await readFile(path, "utf8")));
  const local = (src: string) => dataImage.test(src) ? src : resolve(dirname(path), src);
  for (const image of project.images) image.src = local(image.src);
  for (const slide of project.slides) {
    const layers = [slide.design?.layers, ...Object.values(slide.design?.targets ?? {}).map((target) => target.layers)];
    for (const layer of layers.flatMap((items) => items ?? [])) if (layer.src) layer.src = local(layer.src);
  }
  return project;
}

async function portableDesign(project: ProjectFile): Promise<ProjectFile> {
  const copy = structuredClone(project);
  for (const image of copy.images) image.src = await embed(image.src);
  for (const slide of copy.slides) {
    const layers = [slide.design?.layers, ...Object.values(slide.design?.targets ?? {}).map((target) => target.layers)];
    for (const layer of layers.flatMap((items) => items ?? [])) if (layer.src) layer.src = await embed(layer.src);
  }
  return copy;
}

function dimensions(target: ExportTarget, width?: number) {
  if (!width) return target;
  const factor = Math.min(1, width / target.width);
  return { width: Math.round(target.width * factor), height: Math.round(target.height * factor) };
}

export async function renderProjectSlide(project: ProjectFile, slide: Slide, target: ExportTarget, previewWidth?: number, inspect?: (metrics: RenderMetrics) => void) {
  return renderToPng({
    ...dimensions(target, previewWidth),
    slide: forTarget(slide, target),
    theme: projectTheme(project, getTheme(project.themeId)),
    image: project.images.find((img) => img.id === slide.imageId),
    locale: project.direction?.locale,
    featureGraphic: target.id === "play-feature", inspect
  });
}

export function projectTargets(project: ProjectFile, sizes?: string[]) {
  const ids = sizes ?? project.direction?.targets ?? ["iphone-6.9", "play-phone"];
  if (!ids.length) throw new Error("Choose at least one store size.");
  return [...new Set(ids)].map((id) => {
    const target = findTarget(id);
    if (!target) throw new Error(`Unknown store size ${id}`);
    return target;
  });
}

export async function exportDesign(project: ProjectFile, targets: ExportTarget[], dir: string) {
  await mkdir(dir, { recursive: true });
  const zip = new JSZip();
  const paths: string[] = [];
  for (const target of targets) {
    const folder = join(dir, target.id);
    await mkdir(folder, { recursive: true });
    for (const [index, slide] of targetSlides(project, target).entries()) {
      const png = await renderProjectSlide(project, slide, target);
      const filename = `${String(index + 1).padStart(2, "0")}.png`;
      const path = join(folder, filename);
      await writeFile(path, png);
      zip.file(`${target.id}/${filename}`, png);
      paths.push(path);
    }
  }
  const zipPath = join(dir, "screenshots.zip");
  await writeFile(zipPath, await zip.generateAsync({ type: "nodebuffer" }));
  return { paths, zipPath };
}

/** Browser-independent contact sheet, composed from rendered images, not placeholders. */
export async function contactSheet(renders: { image: Awaited<ReturnType<typeof loadNodeImage>>; label: string }[], width = 160) {
  const margin = 18, gap = 14, label = 29;
  const columns = Math.min(renders.length, 6);
  const heights = renders.map(({ image }) => Math.round(width * image.height / image.width));
  const rowHeight = Math.max(...heights) + label;
  const canvas = createCanvas(columns * width + (columns - 1) * gap + margin * 2, Math.ceil(renders.length / columns) * (rowHeight + gap) + margin * 2 - gap);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#151921";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#eef2f8";
  ctx.font = "13px Inter, sans-serif";
  for (const [i, item] of renders.entries()) {
    const x = margin + i % columns * (width + gap), y = margin + Math.floor(i / columns) * (rowHeight + gap);
    ctx.drawImage(item.image, x, y, width, heights[i]!);
    ctx.fillText(item.label, x, y + heights[i]! + 20, width);
  }
  return canvas.toBuffer("image/png");
}

async function review(project: ProjectFile, target: ExportTarget, dir: string) {
  const slides = targetSlides(project, target);
  const items = [];
  const checks: { slideId: string; metrics: RenderMetrics }[] = [];
  const warnings: string[] = [];
  for (const [i, slide] of slides.entries()) {
    const png = await renderProjectSlide(project, slide, target, 480, (metrics) => {
      checks.push({ slideId: slide.id, metrics });
      if (metrics.headlineAt160 > 0 && metrics.headlineAt160 < 11 && target.orientation === "portrait") {
        warnings.push(`Slide ${i + 1} headline measures ${metrics.headlineAt160.toFixed(1)}px at 160px wide. Consider shorter copy or different line breaks.`);
      }
    });
    items.push({ image: await loadNodeImage(`data:image/png;base64,${png.toString("base64")}`), label: `Slide ${i + 1} · ${slide.design?.composition ?? slide.layout.composition ?? "split"}` });
    const screenshot = project.images.find((img) => img.id === slide.imageId);
    if (!slide.text.headline) warnings.push(`Slide ${i + 1} has no headline. Add supported copy if the capture needs context.`);
    if (screenshot?.width && screenshot.width < 600) warnings.push(`Slide ${i + 1} source is only ${screenshot.width}px wide.`);
  }
  const png = await contactSheet(items);
  await mkdir(dir, { recursive: true });
  const previewPath = join(dir, `preview-${target.id}.png`);
  await writeFile(previewPath, png);
  return { png, previewPath, warnings, checks };
}

function summary(project: ProjectFile) {
  return {
    name: project.name, direction: project.direction,
    slides: project.slides.map(({ id, imageId, text, design, background, device, layout }) => ({ id, imageId, text, design, background, device, layout }))
  };
}

async function saveReview(project: ProjectFile, dir: string, size?: string) {
  const target = projectTargets(project, size ? [size] : undefined)[0]!;
  const { png, previewPath, warnings, checks } = await review(project, target, dir);
  const projectPath = join(dir, "project.json");
  await writeFile(projectPath, JSON.stringify(await portableDesign(project), null, 2));
  return result({ projectPath, previewPath, warnings, checks, ...summary(project) }, png);
}

async function asset(path: string, id: string): Promise<ScreenshotImage> {
  const src = await embed(path);
  const image = await loadNodeImage(src);
  return { id, name: basename(path), src, width: image.width, height: image.height };
}

export function registerAutoDesign(server: McpServer) {
  server.registerTool("inspect_captures", {
    description: "View local captures as a contact sheet with stable capture ids. Use visual reasoning to identify benefits, brand, important regions, redundant captures and launch screens. Paginate for large sets.",
    inputSchema: z.object({ paths: z.array(z.string()).min(1).max(24), offset: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(8).default(6) })
  }, async ({ paths, offset, limit }) => {
    const selected = paths.slice(offset, offset + limit);
    if (!selected.length) throw new Error("The capture offset is past the end of the list.");
    const items = await Promise.all(selected.map(async (path, i) => {
      const id = `capture-${offset + i + 1}`;
      const image = await loadNodeImage(await embed(path));
      return { id, path, width: image.width, height: image.height, image, label: id };
    }));
    return result({ captures: items.map(({ image: _image, label: _label, ...item }) => item) }, await contactSheet(items, 280));
  });

  server.registerTool("auto_design", {
    description: "Generate an editable adaptive project and return its rendered 160px-wide preview sheet. Supply grounded visual observations from inspect_captures, keyed by capture-N. Without evidence only app name or supplied copy is used.",
    inputSchema: z.object({
      paths: z.array(z.string()).min(1).max(24), name: z.string().min(1),
      description: z.string().optional(), audience: z.string().optional(), locale: z.string().default("en"),
      sizes: z.array(targetId).min(1).default(["iphone-6.9", "play-phone"]), count: z.number().int().min(1).max(10).optional(),
      iconPath: z.string().optional(), firstBenefit: z.string().optional(), tone: z.enum(["auto", "light", "dark"]).optional(),
      evidence: z.array(evidenceSchema).max(24).optional(),
      outDir: z.string()
    })
  }, async ({ paths, name, sizes, iconPath, outDir, ...options }) => {
    const project = makeProject(name);
    project.images = await Promise.all(paths.map((path, i) => asset(path, `capture-${i + 1}`)));
    if (iconPath) project.images.push(await asset(iconPath, "brand-icon"));
    const analyses = Object.fromEntries(await Promise.all(project.images.map(async (img) => {
      const canvas = createCanvas(ANALYSIS_SIZE, ANALYSIS_SIZE);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(await loadNodeImage(img.src), 0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE);
      return [img.id, analyzePixels(ctx.getImageData(0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE).data)] as const;
    })));
    return saveReview(createDesign(project, analyses, { ...options, targets: sizes, iconId: iconPath ? "brand-icon" : undefined }), resolve(outDir));
  });

  server.registerTool("review_design", {
    description: "Render a saved design as an actual preview sheet. Optionally revise specific slides by id and deck-wide direction, keeping other slides intact. For artwork src use an absolute local path or a data URL.",
    inputSchema: z.object({
      projectPath: z.string(), outDir: z.string(), size: targetId.optional(),
      direction: directionSchema.partial().optional(),
      patches: z.array(z.object({
        id: z.string(), imageId: z.string().nullable().optional(),
        text: z.object({ headline: z.string().optional(), subheadline: z.string().optional(), eyebrow: z.string().optional() }).optional(),
        design: slideDesignSchema.partial().extend({
          source: slideDesignSchema.shape.source.nullable(),
          emphasis: slideDesignSchema.shape.emphasis.nullable(),
          focal: slideDesignSchema.shape.focal.nullable(),
          devicePlacement: slideDesignSchema.shape.devicePlacement.nullable()
        }).optional(), device: deviceFields.partial().optional(),
        layout: layoutFields.partial().optional(), background: backgroundFields.partial().optional()
      })).optional()
    })
  }, async ({ projectPath, outDir, size, direction, patches }) => {
    const project = await readDesign(projectPath);
    if (direction && project.direction) project.direction = { ...project.direction, ...direction };
    for (const patch of patches ?? []) {
      const slide = project.slides.find((item) => item.id === patch.id);
      if (!slide) throw new Error(`Unknown slide ${patch.id}`);
      if (patch.imageId && !project.images.some((image) => image.id === patch.imageId)) throw new Error(`Unknown capture ${patch.imageId}`);
      if (patch.imageId !== undefined) slide.imageId = patch.imageId ?? undefined;
      slide.text = { ...slide.text, ...patch.text };
      slide.device = { ...slide.device, ...patch.device };
      slide.layout = { ...slide.layout, ...patch.layout };
      slide.background = { ...slide.background, ...patch.background };
      if (slide.design) {
        const { source, emphasis, focal, devicePlacement, ...design } = patch.design ?? {};
        slide.design = {
          ...slide.design, ...design, edited: true,
          source: source === undefined ? slide.design.source : source ?? undefined,
          emphasis: emphasis === undefined ? slide.design.emphasis : emphasis ?? undefined,
          focal: focal === undefined ? slide.design.focal : focal ?? undefined,
          devicePlacement: devicePlacement === undefined ? slide.design.devicePlacement : devicePlacement ?? undefined
        };
      }
    }
    return saveReview(project, resolve(outDir), size);
  });
}
