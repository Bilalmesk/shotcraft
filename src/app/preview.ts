/**
 * Preview stage: live canvas at the selected export aspect, with guides,
 * plus thumbnail rendering for the slide rail.
 */

import type { EditorState } from "./store.js";
import { getTheme } from "../core/themes.js";
import { getTarget, previewSize } from "./targets.js";
import { drawToCanvas } from "./render-browser.js";
import { forTarget, projectTheme, targetSlides } from "../core/auto-design.js";

export function imageSrcFor(state: EditorState, imageId?: string): string | undefined {
  if (!imageId) return undefined;
  const image = state.project.images.find((i) => i.id === imageId);
  return image?.previewSrc ?? image?.src;
}

export async function paintPreview(canvas: HTMLCanvasElement, state: EditorState, index: number, long: number): Promise<void> {
  const target = getTarget(state.targetId);
  const slide = targetSlides(state.project, target)[index] ?? targetSlides(state.project, target)[0];
  if (!slide) return;
  const theme = projectTheme(state.project, getTheme(state.project.themeId));
  const { width, height } = previewSize(target, long);
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", slide.text.headline || slide.design?.purpose || "Store screenshot preview");
  await drawToCanvas({
    canvas, slide: forTarget(slide, target), theme, width, height,
    imageSrc: imageSrcFor(state, slide.imageId), locale: state.project.direction?.locale,
    featureGraphic: target.id === "play-feature"
  });
}

export async function renderStage(canvas: HTMLCanvasElement, state: EditorState): Promise<void> {
  await paintPreview(canvas, state, state.activeSlide, 760);
}

export async function renderThumb(canvas: HTMLCanvasElement, state: EditorState, index: number): Promise<void> {
  await paintPreview(canvas, state, index, 220);
}
