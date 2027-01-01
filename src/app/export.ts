/**
 * Export pipeline — every store size, every slide, in one ZIP.
 * Runs entirely in the browser.
 */

import JSZip from "jszip";
import type { ExportTarget, ProjectFile, Slide, Theme } from "../core/types.js";
import { EXPORT_TARGETS } from "../core/specs.js";
import { downloadBlob, renderToBlob } from "./render-browser.js";
import { slug } from "./util.js";
import { forTarget, projectTheme, targetSlides } from "../core/auto-design.js";

export interface ExportOptions {
  project: ProjectFile;
  theme: Theme;
  targets: ExportTarget[];
  /** Optional per-target scale (feature graphic variation etc.). */
  prefix?: string;
  onProgress?: (done: number, total: number, label: string) => void;
}

export interface ExportResult {
  files: number;
  zip: Blob;
  name: string;
}

function imageSrcFor(slide: Slide, project: ProjectFile): string | undefined {
  if (!slide.imageId) return undefined;
  return project.images.find((i) => i.id === slide.imageId)?.src;
}

export async function buildZip(opts: ExportOptions): Promise<ExportResult> {
  const zip = new JSZip();
  const { project, theme, targets } = opts;
  const total = targets.reduce((sum, target) => sum + targetSlides(project, target).length, 0);
  let done = 0;

  for (const target of targets) {
    const dir = zip.folder(target.id)!;
    const slides = targetSlides(project, target);
    for (const [i, slide] of slides.entries()) {
      const blob = await renderToBlob({
        slide: forTarget(slide, target),
        theme: projectTheme(project, theme),
        width: target.width,
        height: target.height,
        imageSrc: imageSrcFor(slide, project),
        locale: project.direction?.locale,
        featureGraphic: target.id === "play-feature"
      });
      const filename = `${String(i + 1).padStart(2, "0")}-${slug(slide.text.headline || "slide")}.png`;
      dir.file(filename, blob);
      done += 1;
      opts.onProgress?.(done, total, `${target.label} · ${i + 1}/${slides.length}`);
    }
  }

  const out = await zip.generateAsync({ type: "blob" }, (meta) => {
    // zip progress could be surfaced here in the future
    void meta;
  });
  const name = `${slug(opts.prefix ?? project.name)}-screenshots.zip`;
  return { files: total, zip: out, name };
}

export async function exportAll(opts: ExportOptions): Promise<ExportResult> {
  const result = await buildZip(opts);
  downloadBlob(result.zip, result.name);
  return result;
}

export async function exportSingle(
  project: ProjectFile,
  theme: Theme,
  target: ExportTarget,
  slideIndex: number
): Promise<void> {
  const slide = targetSlides(project, target)[slideIndex] ?? targetSlides(project, target)[0];
  if (!slide) return;
  const blob = await renderToBlob({
    slide: forTarget(slide, target),
    theme: projectTheme(project, theme),
    width: target.width,
    height: target.height,
    imageSrc: imageSrcFor(slide, project),
    locale: project.direction?.locale,
    featureGraphic: target.id === "play-feature"
  });
  downloadBlob(blob, `${slug(project.name)}-${slug(target.label)}-${slideIndex + 1}.png`);
}

export function suggestedTargets(platform: "ios" | "android" | "all"): ExportTarget[] {
  if (platform === "all") return EXPORT_TARGETS.filter((t) => t.required || t.platform === "android" ? t.required || t.platform === "android" : true);
  return EXPORT_TARGETS.filter((t) => t.platform === platform);
}

/** The "required" minimal set that satisfies both stores. */
export function requiredTargets(): ExportTarget[] {
  return EXPORT_TARGETS.filter((t) => t.required || t.platform === "android");
}
