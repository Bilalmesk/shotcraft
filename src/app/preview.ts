/**
 * Preview stage: live canvas at the selected export aspect, with guides,
 * plus thumbnail rendering for the slide rail.
 */

import type { EditorState } from "./store.js";
import { getTheme } from "../core/themes.js";
import { getTarget, previewSize } from "./targets.js";
import { drawToCanvas } from "./render-browser.js";

let renderToken = 0;

export function imageSrcFor(state: EditorState, imageId?: string): string | undefined {
  if (!imageId) return undefined;
  return state.project.images.find((i) => i.id === imageId)?.src;
}

async function paint(canvas: HTMLCanvasElement, state: EditorState, index: number, long: number): Promise<void> {
  const token = ++renderToken;
  const slide = state.project.slides[index];
  if (!slide) return;
  const theme = getTheme(state.project.themeId);
  const target = getTarget(state.targetId);
  const { width, height } = previewSize(target, long);
  await drawToCanvas({
    canvas, slide, theme, width, height,
    imageSrc: imageSrcFor(state, slide.imageId)
  });
  void token;
}

export async function renderStage(canvas: HTMLCanvasElement, state: EditorState): Promise<void> {
  await paint(canvas, state, state.activeSlide, 760);
}

export async function renderThumb(canvas: HTMLCanvasElement, state: EditorState, index: number): Promise<void> {
  await paint(canvas, state, index, 180);
}
