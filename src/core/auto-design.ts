import { contrastRatio, luminance, mix } from "./renderer.js";
import type {
  AdaptiveLayout, BackgroundLayer, CreativeDirection, DeviceSpec, ExportTarget,
  ProjectFile, Region, ScreenshotImage, Slide, Theme
} from "./types.js";

export const FULL_REGION: Region = { x: 0, y: 0, w: 1, h: 1 };
export const ADAPTIVE_LAYOUTS = ["centered", "feature", "immersive", "editorial"] as const;
const SAMPLE = 48;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function boundedRegion(r: Region): Region {
  const x = clamp(r.x, 0, .99), y = clamp(r.y, 0, .99);
  return { x, y, w: clamp(r.w, .01, 1 - x), h: clamp(r.h, .01, 1 - y) };
}

export interface CaptureAnalysis {
  background: string;
  accent: string;
  detail: number;
  texture: number;
  contrast: number;
  focal: { x: number; y: number };
  detailRegion?: Region;
  signature: number[];
}

/** Analyze a tiny host-provided RGBA raster. It contains no semantic claims. */
export function analyzePixels(rgba: Uint8ClampedArray): CaptureAnalysis {
  const colors = new Map<number, { sum: number[]; count: number; edge: number }>();
  const gray = new Float32Array(SAMPLE * SAMPLE);
  for (let i = 0; i < gray.length; i++) {
    const rgb = [rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!];
    gray[i] = rgb[0]! * .299 + rgb[1]! * .587 + rgb[2]! * .114;
    if (rgba[i * 4 + 3]! < 128) continue;
    const x = i % SAMPLE, y = Math.floor(i / SAMPLE);
    const key = rgb.reduce((n, c) => n * 8 + (c >> 5), 0);
    const bin = colors.get(key) ?? { sum: [0, 0, 0], count: 0, edge: 0 };
    rgb.forEach((c, j) => { bin.sum[j]! += c; });
    bin.count++;
    if (x < 5 || x >= SAMPLE - 5 || y < 5 || y >= SAMPLE - 5) bin.edge++;
    colors.set(key, bin);
  }
  const bins = [...colors.values()].map(({ sum, count, edge }) => {
    const rgb = sum.map((c) => Math.round(c / count));
    return {
      hex: "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join(""),
      count, edge, chroma: Math.max(...rgb) - Math.min(...rgb)
    };
  });
  const background = bins.sort((a, b) => b.edge - a.edge || b.count - a.count)[0]?.hex ?? "#151b28";
  const accents = bins.filter((c) => c.count >= 8 && c.chroma >= 25 && contrastRatio(c.hex, background) > 1.25);
  accents.sort((a, b) => b.chroma * Math.sqrt(b.count) - a.chroma * Math.sqrt(a.count));
  let detail = 0, texture = 0, edgeWeight = 0, focalX = 0, focalY = 0;
  const signature = Array<number>(64).fill(0);
  const rowWeight = new Float32Array(SAMPLE);
  let low = 255, high = 0;
  for (let y = 0; y < SAMPLE; y++) {
    for (let x = 0; x < SAMPLE; x++) {
      const i = y * SAMPLE + x, value = gray[i]!;
      signature[Math.floor(y / 6) * 8 + Math.floor(x / 6)]! += value / 36;
      low = Math.min(low, value);
      high = Math.max(high, value);
      if (y < 5 || y > 42 || x < 2 || x > 45) continue;
      const edge = Math.abs(value - gray[i - 1]!) + Math.abs(value - gray[i - SAMPLE]!);
      if (edge > 34) detail++;
      if (edge > 7 && edge < 65) texture++;
      const weight = Math.min(90, edge);
      rowWeight[y]! += weight;
      focalX += x * weight;
      focalY += y * weight;
      edgeWeight += weight;
    }
  }
  const average = edgeWeight / 38;
  let best = 0, detailY = 8;
  for (let y = 8; y <= 32; y++) {
    const energy = rowWeight.subarray(y, y + 9).reduce((sum, weight) => sum + weight, 0) / 9;
    if (energy > best) { best = energy; detailY = y; }
  }
  return {
    background, accent: accents[0]?.hex ?? background, detail: detail / 1672,
    texture: texture / 1672, contrast: (high - low) / 255, signature,
    detailRegion: best > average * 1.6 && best > 330 ? { x: .10, y: detailY / SAMPLE, w: .80, h: 9 / SAMPLE } : undefined,
    focal: edgeWeight ? { x: focalX / edgeWeight / SAMPLE, y: focalY / edgeWeight / SAMPLE } : { x: .5, y: .5 }
  };
}

export const ANALYSIS_SIZE = SAMPLE;

export interface CaptureEvidence {
  imageId: string;
  headline?: string;
  subheadline?: string;
  purpose?: string;
  evidence?: string;
  role?: "lead" | "support" | "brand" | "exclude";
  region?: Region;
  visual?: "photographic" | "detailed" | "quiet";
}

export interface DesignInput {
  description?: string;
  audience?: string;
  locale: string;
  targets: string[];
  count?: number;
  iconId?: string;
  firstBenefit?: string;
  tone?: CreativeDirection["tone"];
  evidence?: CaptureEvidence[];
}

function duplicate(a: CaptureAnalysis, b: CaptureAnalysis): boolean {
  const difference = a.signature.reduce((sum, value, i) => sum + Math.abs(value - b.signature[i]!), 0) / 64;
  return difference < 5 && contrastRatio(a.accent, b.accent) < 1.15;
}

function mood(img: ScreenshotImage, a: CaptureAnalysis, evidence?: CaptureEvidence) {
  if (evidence?.visual) return evidence.visual;
  if (img.width > img.height || a.detail > .22 && a.texture > .31) return "photographic";
  return a.detail > .09 ? "detailed" : "quiet";
}

function chooseLayout(visual: ReturnType<typeof mood>, index: number, hasRegion: boolean, last?: AdaptiveLayout): AdaptiveLayout {
  const scores: Record<AdaptiveLayout, number> = {
    centered: visual === "quiet" ? 7 : 4,
    feature: hasRegion ? 10 : 0,
    immersive: visual === "photographic" ? 10 : 2,
    editorial: visual === "detailed" ? 8 : 5
  };
  if (index === 0) scores.centered += 1;
  if (last) scores[last] -= 4;
  return [...ADAPTIVE_LAYOUTS].sort((a, b) => scores[b] - scores[a])[0]!;
}

export function backgroundLayers(composition: AdaptiveLayout, accent: string, index: number): BackgroundLayer[] {
  switch (composition) {
    case "immersive":
      return [{ kind: "wash", color: accent, opacity: .30, region: { x: -.27, y: .41, w: 1.54, h: .78 } }];
    case "feature":
      return [{ kind: "panel", color: accent, opacity: .12, region: { x: .05, y: .45, w: .9, h: .47 } }];
    case "editorial":
      return [{ kind: "panel", color: accent, opacity: .12, region: { x: .16, y: .36, w: .84, h: .64 } }];
    default:
      return [{ kind: "arc", color: accent, opacity: .21, region: { x: index % 2 ? -.26 : .19, y: .38, w: 1.06, h: .66 } }];
  }
}

function shortDescription(value?: string): string | undefined {
  const text = value?.trim();
  if (!text || text.length <= 125) return text || undefined;
  return text.match(/^.{1,125}[.!?。](?=\s|$)/u)?.[0];
}

function hasBrandColor(a: CaptureAnalysis) {
  return a.accent !== a.background;
}

export function createDesign(project: ProjectFile, analyses: Record<string, CaptureAnalysis>, input: DesignInput): ProjectFile {
  const evidence = new Map(input.evidence?.map((e) => [e.imageId, e]));
  const candidates = project.images.flatMap((image) => {
    const analysis = analyses[image.id], facts = evidence.get(image.id);
    if (!analysis || image.id === input.iconId || image.example || facts?.role === "exclude") return [];
    const role = facts?.role;
    const score = (role === "lead" ? 100 : role === "brand" ? -10 : 0)
      + (facts?.headline ? 4 : 0) + analysis.contrast * .4 + Math.min(analysis.detail, .35) * 4;
    return [{ image, analysis, facts, score }];
  }).sort((a, b) => b.score - a.score);
  const useful = candidates.filter(({ analysis, facts }) => facts?.headline || analysis.detail > .036);
  const pool = useful.length ? useful : candidates;
  const chosen = pool.filter((entry, i) => !pool.slice(0, i).some((previous) =>
    !entry.facts?.headline && duplicate(previous.analysis, entry.analysis)));
  if (input.count && chosen.length < input.count) {
    chosen.push(...candidates.filter((candidate) => !chosen.includes(candidate)));
  }
  if (!chosen.length) throw new Error("Add at least one screenshot to design.");
  if (input.count && chosen.length < input.count) throw new Error("The requested count exceeds the available captures.");

  const lead = chosen[0]!;
  const primary = (input.iconId && analyses[input.iconId]) || lead.analysis;
  const visual = mood(lead.image, lead.analysis, lead.facts);
  const previousTone = project.direction?.tone ?? "auto";
  const tone = input.tone ?? previousTone;
  const firstBenefit = input.firstBenefit ?? project.direction?.firstBenefit;
  const support = shortDescription(input.description);
  const accent = hasBrandColor(primary) ? primary.accent
    : chosen.slice(0, 3).map(({ analysis }) => analysis).find(hasBrandColor)?.accent ?? primary.accent;
  const dark = tone === "dark" || tone === "auto" && (visual === "photographic" || luminance(primary.background) < 115);
  const bg = dark ? mix("#111521", accent, .13) : mix("#faf8f4", accent, .07);
  const bg2 = dark ? mix(bg, accent, .18) : mix(bg, accent, .14);
  const fg = dark ? "#ffffff" : "#121923";
  const generated: CreativeDirection = {
    description: input.description, audience: input.audience, iconId: input.iconId, tone, firstBenefit,
    locale: input.locale, targets: input.targets,
    palette: { bg, bg2, fg, fgMuted: fg, accent, onAccent: luminance(accent) < 125 ? "#ffffff" : "#111111", frameColor: dark ? mix(accent, "#20232a", .82) : "#353a43" },
    fonts: { headline: visual === "photographic" ? "DM Serif Display" : visual === "detailed" ? "Space Grotesk" : "Inter", body: "Inter", accent: "Inter" },
    headlineWeight: visual === "photographic" ? 400 : 700
  };
  const direction = project.direction
    ? {
      ...generated,
      palette: input.iconId === project.direction.iconId && previousTone === tone ? project.direction.palette : generated.palette,
      fonts: project.direction.fonts, headlineWeight: project.direction.headlineWeight
    }
    : generated;
  const edited = project.slides.filter((slide) => slide.design?.edited);
  if (input.count && edited.length > input.count) {
    throw new Error("The requested count is below the number of manually edited slides. Remove an edited slide to reduce the count.");
  }
  const slides: Slide[] = [];
  for (const { image, analysis, facts } of chosen.slice(0, input.count ?? 10)) {
    const locked = edited.find((slide) => slide.imageId === image.id);
    if (locked) { slides.push(locked); continue; }
    const index = slides.length;
    const content = mood(image, analysis, facts);
    const featureRegion = facts?.region ?? (!facts && content === "detailed" && index > 0 ? analysis.detailRegion : undefined);
    const composition = chooseLayout(content, index, !!featureRegion, slides.at(-1)?.design?.composition);
    const previous = project.slides.find((slide) => slide.imageId === image.id && !slide.design);
    const headline = facts?.headline ?? (index === 0 ? firstBenefit || project.name : "");
    const subheadline = facts?.subheadline ?? (index === 0 && support !== headline ? support : undefined);
    slides.push({
      id: previous?.id ?? `design_${image.id}`,
      imageId: image.id,
      text: { headline, subheadline },
      background: { kind: "gradient", color: direction.palette.bg, color2: direction.palette.bg2, angle: 125, decorate: false },
      layout: { textPlacement: "top", deviceAlign: 0, deviceScale: 1, tilt: 0 },
      device: { style: composition === "immersive" || image.width > image.height ? "frameless" : "iphone", shadow: .85, zoom: 1, offsetY: 0 },
      design: {
        purpose: facts?.purpose ?? (index ? "Show the product in use" : "Introduce the product"),
        evidence: facts?.evidence, composition, focal: analysis.focal,
        layers: backgroundLayers(composition, direction.palette.accent, index),
        emphasis: featureRegion ? { source: boundedRegion(featureRegion), scale: 1.2, side: index % 2 ? "left" : "right" } : undefined
      }
    });
  }
  for (const [i, slide] of project.slides.entries()) {
    if (slide.design?.edited && !slides.includes(slide)) slides.splice(Math.min(i, slides.length), 0, slide);
  }
  if (input.count && slides.length > input.count) {
    for (let i = slides.length - 1; i >= 0 && slides.length > input.count; i--) {
      if (!slides[i]?.design?.edited) slides.splice(i, 1);
    }
  }
  const prior = project.direction?.palette;
  const restyled = prior && prior !== direction.palette ? slides.map((slide) => {
    if (!slide.design?.edited) return slide;
    const { color, color2 } = slide.background;
    return {
      ...slide,
      background: {
        ...slide.background,
        color: color === prior.bg ? direction.palette.bg : color,
        color2: color2 === prior.bg2 ? direction.palette.bg2 : color2
      },
      design: {
        ...slide.design,
        layers: slide.design.layers.map((layer) => layer.color === prior.accent ? { ...layer, color: direction.palette.accent } : layer)
      }
    };
  }) : slides;
  return { ...project, direction, slides: restyled };
}

export function projectTheme(project: ProjectFile, theme: Theme): Theme {
  const d = project.direction;
  if (!d) return theme;
  return {
    ...theme, name: "Auto Design", palette: d.palette, fonts: d.fonts, decorations: [],
    defaultText: {
      headline: { font: d.fonts.headline, weight: d.headlineWeight, letterSpacing: 0, case: "none" },
      subheadline: { font: d.fonts.body, weight: 500, letterSpacing: 0 },
      eyebrow: { font: d.fonts.accent, weight: 600, letterSpacing: 0, case: "none" }
    }
  };
}

export function targetSlides(project: ProjectFile, target: ExportTarget): Slide[] {
  return project.direction && target.id === "play-feature" ? project.slides.slice(0, 1) : project.slides;
}

export function forTarget(slide: Slide, target: ExportTarget): Slide {
  if (!slide.design) return slide;
  const override = slide.design.targets?.[target.id];
  const style = slide.device.style;
  let device: DeviceSpec = slide.device;
  if (style !== "frameless") {
    const targetStyle = target.platform === "mac" ? "mac" : target.id.startsWith("ipad") ? "ipad"
      : target.platform === "android" ? "android" : "iphone";
    device = { ...device, style: targetStyle, model: targetStyle === style ? device.model : undefined };
    if (target.id.startsWith("play-7") || target.id.startsWith("play-10")) device = { ...device, style: "frameless", model: undefined };
  }
  if (target.id === "play-feature") device = { ...device, style: "frameless", model: undefined };
  return { ...slide, design: { ...slide.design, ...override }, device: { ...device, ...override?.device } };
}
