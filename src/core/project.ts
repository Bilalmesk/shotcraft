import type { ProjectFile, Slide, Theme, ScreenshotImage, SlideText } from "./types.js";
import { getTheme } from "./themes.js";

let seq = 0;
export function uid(prefix = "s"): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}`;
}

/** Store-screenshot headline formulas, applied to a slide in narrative order. */
const HOOKS = [
  "Do your best work, faster",
  "Everything in one place",
  "Built for the way you move",
  "Private by default",
  "A calmer way to get things done",
  "Your day, beautifully organized",
  "Never miss a beat",
  "Designed to delight"
];

export function makeSlide(theme: Theme, index: number, imageId?: string): Slide {
  const base = getTheme(theme.id);
  return {
    id: uid("slide"),
    imageId,
    text: {
      eyebrow: index === 0 ? "NEW" : "",
      headline: HOOKS[index % HOOKS.length]!,
      subheadline: index === 0 ? "Made for people who care about the details." : ""
    },
    background: { ...base.background },
    device: { style: "iphone", shadow: 1, zoom: 1, offsetY: 0 },
    layout: { textPlacement: "top", deviceAlign: 0, deviceScale: base.layout.deviceScale ?? 0.9, tilt: base.layout.tilt ?? 0 }
  };
}

export function makeProject(name = "Untitled app"): ProjectFile {
  const theme = getTheme("midnight-pro");
  return {
    schema: 1,
    name,
    themeId: theme.id,
    slides: [makeSlide(theme, 0), makeSlide(theme, 1), makeSlide(theme, 2)],
    images: [],
    createdAt: new Date().toISOString()
  };
}

/** Apply a theme to every slide, preserving user text and images. */
export function applyTheme(project: ProjectFile, themeId: string): ProjectFile {
  const theme = getTheme(themeId);
  const direction = project.direction;
  if (direction) {
    const recolor = (layers: NonNullable<Slide["design"]>["layers"]) => layers.map((layer) =>
      layer.color === direction.palette.accent ? { ...layer, color: theme.palette.accent } : layer);
    return {
      ...project, themeId: theme.id,
      direction: {
        ...direction, palette: theme.palette, fonts: theme.fonts,
        headlineWeight: ["DM Serif Display", "Archivo Black"].includes(theme.fonts.headline) ? 400 : theme.defaultText.headline.weight
      },
      slides: project.slides.map((slide) => ({
        ...slide,
        background: { ...theme.background, decorate: false },
        design: slide.design && {
          ...slide.design,
          layers: recolor(slide.design.layers),
          targets: slide.design.targets && Object.fromEntries(Object.entries(slide.design.targets).map(([key, override]) => [
            key, override.layers ? { ...override, layers: recolor(override.layers) } : override
          ]))
        }
      }))
    };
  }
  return {
    ...project,
    themeId: theme.id,
    slides: project.slides.map((s) => ({
      ...s,
      background: { ...theme.background },
      layout: { ...s.layout, deviceScale: theme.layout.deviceScale ?? s.layout.deviceScale, tilt: theme.layout.tilt ?? 0 },
      device: { ...s.device, style: themeFontDevice(theme) ?? s.device.style }
    }))
  };
}

function themeFontDevice(_theme: Theme) {
  return null as null | Slide["device"]["style"];
}

export function updateText(slide: Slide, patch: Partial<SlideText>): Slide {
  return { ...slide, text: { ...slide.text, ...patch } };
}

export function imagesById(images: ScreenshotImage[]): Record<string, ScreenshotImage> {
  return Object.fromEntries(images.map((i) => [i.id, i]));
}
