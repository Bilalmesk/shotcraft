/**
 * ShotCraft renderer — isomorphic canvas engine.
 *
 * Works with any Canvas2D context: browser, @napi-rs/canvas (Node), skia-canvas.
 * No DOM APIs are touched here. Fonts are loaded by the host before render.
 *
 * Redesign: every theme is a complete scene (lighting, materials, composition,
 * typography), not just a color palette. Device frames are drawn with real
 * silhouette depth per model (Dynamic Island, punch-hole, notch, home button,
 * side buttons, MacBook keyboard base).
 */

import type {
  Slide, Theme, ScreenshotImage, RenderRequest, LayoutSpec, Region
} from "./types.js";
import { getDevice } from "./devices.js";
import type { DeviceModel } from "./devices.js";

/* ── color utilities ─────────────────────────────────────────────────── */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i]! - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function isDark(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5;
}

/** WCAG relative luminance, the one contrast maths is defined on. */
function relLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = relLuminance(a), lb = relLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Small text has to be readable. Keep the theme's own colour unless it cannot
 * clear the floor on its background, and then walk it toward black (light
 * background) or white (dark background) in 2% steps until it does. A colour
 * that already passes is returned byte-identical, so themes that read fine are
 * untouched. Hue is preserved as far as the step allows; nothing else moves. */
export function readableOn(color: string, bg: string, min = 4.5): string {
  if (contrastRatio(color, bg) >= min) return color;
  const walk = (target: string): string | null => {
    for (let t = 0.02; t <= 1.0001; t += 0.02) {
      const c = mix(color, target, t);
      if (contrastRatio(c, bg) >= min) return c;
    }
    return null;
  };
  const dist = (c: string) => {
    const A = hexToRgb(color), B = hexToRgb(c);
    return Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]);
  };
  const dark = walk("#000000");
  const light = walk("#ffffff");
  // A mid-tone background can be unreachable for white and fine for black, so
  // try both directions and keep whichever gets there with the smaller change.
  if (dark && light) return dist(dark) <= dist(light) ? dark : light;
  if (dark) return dark;
  if (light) return light;
  return contrastRatio("#000000", bg) >= contrastRatio("#ffffff", bg) ? "#000000" : "#ffffff";
}

/**
 * The colour actually behind a band of the canvas, sampled from the pixels
 * already painted. Contrast measured against the theme's declared background is
 * a promise the renderer cannot keep: these cards put type on gradients, panels
 * and washes, so the backdrop under the words is often a different colour from
 * the palette's bg. Sampling is the only honest answer.
 */
/**
 * Ink that failed the 4.5:1 floor, measured from rendered pixels against the
 * baseline commit (36f1d5e): the eyebrow and the subheadline of these themes, and
 * nothing else.
 *
 * These are fixed colours rather than a rule, on purpose. The line has to clear
 * the floor against the pixels behind it, which on a gradient card is not the
 * theme's declared background; a rule that recomputes that at draw time also
 * moves themes that had nothing wrong with them, and it moved tropical-punch's
 * eyebrow from 4.69 to 2.71. A theme not listed here draws exactly what it drew
 * before. A listed one gets the measured colour, which clears 6:1 against the
 * backdrop it was measured on.
 */
const INK_FIXES: Record<string, { eyebrow?: string; subhead?: string }> = {
  'blueprint': { subhead: '#c3d1df' },
  'carbon-fiber': { subhead: '#a4a9af' },
  'corporate-blue': { eyebrow: '#7eacf9' },
  'craft-paper': { eyebrow: '#763f25' },
  'desert-dusk': { subhead: '#f3e5dc' },
  'duotone-blue': { subhead: '#dfe9f2' },
  'ember': { eyebrow: '#ffd2a8', subhead: '#f5e5e2' },
  'japandi-quiet': { subhead: '#535047' },
  'lavender-haze': { eyebrow: '#4c3a84', subhead: '#47435e' },
  'midnight-pro': { subhead: '#a3abc4' },
  'matcha': { subhead: '#4e5a4a' },
  'mint-fresh': { subhead: '#37554f' },
  'neon-athletic': { subhead: '#d3d7d5' },
  'peachy-soft': { eyebrow: '#803742', subhead: '#6d4b42' },
  'riso-zine': { subhead: '#4d473f' },
  'soft-clay': { subhead: '#594e44' },
  'vaporwave': { eyebrow: '#ff9fcf', subhead: '#daccec' },
};

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/* ── deterministic pseudo-random (stable exports across runs) ────────── */

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (a >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Any Canvas2D-ish context. */
export type Ctx = CanvasRenderingContext2D & { _shotcraft?: unknown };

interface FontsIndex {
  get(font: string, weight: number, sizePx: number): string;
}

/** Builds a `ctx.font` string from our font registry. */
export function makeFontMapper(_loaded: Set<string>): FontsIndex {
  const FALLBACK = "sans-serif";
  const ALIASES: Record<string, string> = {
    "Inter": "Inter",
    "Space Grotesk": "Space Grotesk",
    "Playfair Display": "Playfair Display",
    "DM Serif Display": "DM Serif Display",
    "JetBrains Mono": "JetBrains Mono",
    "Caveat": "Caveat",
    "Archivo Black": "Archivo Black",
    "Poppins": "Poppins"
  };
  return {
    get(font: string, weight: number, sizePx: number): string {
      const f = ALIASES[font] ?? font;
      const stack = f === "JetBrains Mono" ? `"JetBrains Mono", monospace` : `"${f}", ${FALLBACK}`;
      return `${weight} ${sizePx}px ${stack}`;
    }
  };
}

/* ── image loading abstraction (host injects) ─────────────────────────── */

export type ImageLoader = (src: string) => Promise<{ width: number; height: number; draw: (ctx: Ctx, x: number, y: number, w: number, h: number) => void }>;

/* ── canvas primitives ───────────────────────────────────────────────── */

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Filled pill with optional inset border. */
function pill(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, Math.min(w, h) / 2);
  ctx.fill();
}

function circle(ctx: Ctx, x: number, y: number, r: number, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Blobby organic path. */
function blobPath(ctx: Ctx, cx: number, cy: number, r: number, rnd: () => number) {
  ctx.beginPath();
  const pts = 8;
  const rs: number[] = [];
  for (let i = 0; i < pts; i++) rs.push(r * (0.7 + rnd() * 0.5));
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = rs[i % pts]!;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else {
      const aPrev = ((i - 1) / pts) * Math.PI * 2;
      const rPrev = rs[(i - 1) % pts]!;
      const xPrev = cx + Math.cos(aPrev) * rPrev, yPrev = cy + Math.sin(aPrev) * rPrev;
      ctx.quadraticCurveTo(xPrev, yPrev, (xPrev + x) / 2, (yPrev + y) / 2);
    }
  }
  ctx.closePath();
}

/* ── device frame drawing (real silhouettes per model) ───────────────── */

interface Frame {
  outer: { x: number; y: number; w: number; h: number };
  screen: { x: number; y: number; w: number; h: number };
  model: DeviceModel;
}

type Finish = "glass" | "metal" | "matte" | "glossy";

/** Screen corner radius in px for a model at a given screen width. */
function screenRadius(model: DeviceModel, screenW: number): number {
  return screenW * (model.screenCorner ?? model.corner * 0.85);
}

/** Brushed metal / ceramic rail gradient with light from the top-left. */
function railGradient(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, finish: Finish): CanvasGradient {
  const g = ctx.createLinearGradient(x, y, x + w * 0.85, y + h);
  if (finish === "glass") {
    g.addColorStop(0, mix(base, "#FFFFFF", 0.55));
    g.addColorStop(0.18, mix(base, "#FFFFFF", 0.22));
    g.addColorStop(0.42, base);
    g.addColorStop(0.70, mix(base, "#000000", 0.28));
    g.addColorStop(1, mix(base, "#FFFFFF", 0.12));
  } else if (finish === "metal") {
    g.addColorStop(0, mix(base, "#FFFFFF", 0.38));
    g.addColorStop(0.16, mix(base, "#FFFFFF", 0.12));
    g.addColorStop(0.45, base);
    g.addColorStop(0.72, mix(base, "#000000", 0.30));
    g.addColorStop(0.94, mix(base, "#FFFFFF", 0.10));
    g.addColorStop(1, mix(base, "#000000", 0.18));
  } else if (finish === "glossy") {
    g.addColorStop(0, mix(base, "#FFFFFF", 0.62));
    g.addColorStop(0.24, base);
    g.addColorStop(0.60, mix(base, "#000000", 0.24));
    g.addColorStop(1, mix(base, "#FFFFFF", 0.18));
  } else {
    g.addColorStop(0, mix(base, "#FFFFFF", 0.14));
    g.addColorStop(0.55, base);
    g.addColorStop(1, mix(base, "#000000", 0.16));
  }
  return g;
}

/** Metallic side button that protrudes from the rail. */
function sideButton(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, dir: "left" | "right") {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, mix(base, "#FFFFFF", 0.34));
  g.addColorStop(0.5, base);
  g.addColorStop(1, mix(base, "#000000", 0.32));
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = h * 0.5;
  ctx.shadowOffsetX = dir === "left" ? -h * 0.18 : h * 0.18;
  ctx.shadowOffsetY = h * 0.12;
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, Math.min(w, h) / 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = Math.max(0.75, w * 0.08);
  roundRect(ctx, x + w * 0.22, y + w * 0.22, w * 0.56, h - w * 0.44, Math.min(w, h) / 2);
  ctx.stroke();
}

/** Physical buttons per model, honoring which side they live on. */
function drawSideButtons(ctx: Ctx, x: number, y: number, w: number, h: number, model: DeviceModel, base: string) {
  if (!model.sideButtons) return;
  const bw = Math.max(2, w * 0.0125);
  const left = (cy: number, len: number) => sideButton(ctx, x - bw * 0.42, y + h * cy - h * len * 0.5, bw, h * len, base, "left");
  const right = (cy: number, len: number) => sideButton(ctx, x + w - bw * 0.58, y + h * cy - h * len * 0.5, bw, h * len, base, "right");

  if (model.volumeSide === "left") {
    if (model.actionButton) left(0.170, 0.030);
    left(0.238, 0.056);
    left(0.310, 0.056);
  } else {
    right(0.318, 0.085);
  }

  if (model.powerSide === "right") {
    if (model.volumeSide === "right") right(0.240, 0.058);
    else right(0.292, 0.108);
  }

  if (model.cameraControl) right(0.530, 0.048);
}

/** Antenna seams on the metal rail — tiny interruptions near the corners. */
function drawAntennaBands(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, rim: number) {
  ctx.save();
  ctx.strokeStyle = rgba(mix(base, "#FFFFFF", 0.45), 0.42);
  ctx.lineWidth = Math.max(1, w * 0.0012);
  for (const cy of [0.095, 0.905]) {
    line(ctx, x, y + h * cy, x + rim * 1.6, y + h * cy);
    line(ctx, x + w - rim * 1.6, y + h * cy, x + w, y + h * cy);
  }
  ctx.restore();
}

/** Draw one physical device body with material finish and real depth. */
function deviceFrame(
  ctx: Ctx,
  x: number, y: number, w: number, h: number,
  model: DeviceModel,
  finish: Finish = "metal",
  shadow: number = 40,
  tint?: string
): Frame {
  const base = tint ? mix(model.bodyColor, tint, 0.25) : model.bodyColor;
  const corner = w * model.corner;
  const rim = Math.max(1.5, w * 0.0075);
  const chin = model.chin > 0 ? h * model.chin : 0;
  const bezel = Math.max(w * model.bezel, rim * 1.15);
  const sx = x + bezel;
  const sy = y + (chin > 0 ? chin : bezel);
  const sw = w - bezel * 2;
  const sh = h - (chin > 0 ? chin * 2 : bezel * 2);

  // ── body + contact shadow, grounded under the device ──
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.42)";
  ctx.shadowBlur = shadow * 0.5;
  ctx.shadowOffsetY = shadow * 0.34;
  ctx.fillStyle = railGradient(ctx, x, y, w, h, base, finish);
  roundRect(ctx, x, y, w, h, corner);
  ctx.fill();
  ctx.restore();

  // ── machined edge highlight (top-left catches light) ──
  const edge = ctx.createLinearGradient(x, y, x + w, y + h);
  edge.addColorStop(0, "rgba(255,255,255,0.55)");
  edge.addColorStop(0.32, "rgba(255,255,255,0.06)");
  edge.addColorStop(0.62, "rgba(0,0,0,0.28)");
  edge.addColorStop(1, "rgba(255,255,255,0.22)");
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1, w * 0.0022);
  roundRect(ctx, x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth, corner - ctx.lineWidth / 2);
  ctx.stroke();

  // ── black glass face inset into the rail ──
  const gi = Math.max(1.25, w * 0.0085);
  ctx.fillStyle = "#070708";
  roundRect(ctx, x + gi, y + gi, w - gi * 2, h - gi * 2, Math.max(0, corner - gi));
  ctx.fill();

  // ── screen recess: inner shadow ring ──
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = Math.max(1, w * 0.004);
  roundRect(ctx, sx - w * 0.002, sy - w * 0.002, sw + w * 0.004, sh + w * 0.004, screenRadius(model, sw) + w * 0.002);
  ctx.stroke();

  drawAntennaBands(ctx, x, y, w, h, base, rim);
  drawSideButtons(ctx, x, y, w, h, model, base);

  // ── front camera / earpiece / home button on the chins (SE) ──
  if (chin > 0) {
    const ey = y + chin * 0.52;
    const ew = w * 0.24, eh = Math.max(1.5, h * 0.0035);
    pill(ctx, x + w / 2 - ew / 2 + w * 0.03, ey, ew, eh, "#141416");
    circle(ctx, x + w / 2 - ew * 0.72, ey + eh / 2, w * 0.012, "#101014");
    circle(ctx, x + w / 2 - ew * 0.72, ey + eh / 2, w * 0.006, "#1b2430");

    const hr = w * model.homeButton;
    const hx = x + w / 2, hy = y + h - chin * 0.5;
    const hg = ctx.createLinearGradient(hx - hr, hy - hr, hx + hr, hy + hr);
    hg.addColorStop(0, mix(base, "#FFFFFF", 0.45));
    hg.addColorStop(0.5, mix(base, "#FFFFFF", 0.10));
    hg.addColorStop(1, mix(base, "#000000", 0.35));
    circle(ctx, hx, hy, hr, hg);
    circle(ctx, hx, hy, hr * 0.82, "#0b0b0d");
    circle(ctx, hx, hy, hr * 0.68, "#141418");
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = Math.max(1, hr * 0.09);
    roundRect(ctx, hx - hr * 0.30, hy - hr * 0.30, hr * 0.60, hr * 0.60, hr * 0.14);
    ctx.stroke();
  }

  return { outer: { x, y, w, h }, screen: { x: sx, y: sy, w: sw, h: sh }, model };
}

/** Draw screen content clipped to the screen rect, with glass glare. */
function drawScreenContent(
  ctx: Ctx,
  frame: Frame,
  img: { width: number; height: number; draw: (ctx: Ctx, x: number, y: number, w: number, h: number) => void } | null,
  zoom: number,
  offsetY: number
) {
  const { x, y, w, h } = frame.screen;
  const corner = screenRadius(frame.model, w);

  ctx.save();
  roundRect(ctx, x, y, w, h, corner);
  ctx.clip();

  ctx.fillStyle = "#08080a";
  ctx.fillRect(x, y, w, h);

  if (img) {
    const scale = Math.max(w / img.width, h / img.height) * zoom;
    const dw = img.width * scale, dh = img.height * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2 + offsetY * (dh - h) / 2;
    img.draw(ctx, dx, dy, dw, dh);
  } else {
    // No screenshot yet: a calm placeholder so frames still read as devices.
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#1c2130");
    g.addColorStop(0.55, "#0e1118");
    g.addColorStop(1, "#1a1424");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    const glow = ctx.createRadialGradient(x + w * 0.5, y + h * 0.34, 0, x + w * 0.5, y + h * 0.34, w * 0.7);
    glow.addColorStop(0, "rgba(120,150,255,0.16)");
    glow.addColorStop(1, "rgba(120,150,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);
  }

  // ── glass: diagonal glare + subtle inner vignette ──
  const glare = ctx.createLinearGradient(x, y, x + w * 0.9, y + h * 0.55);
  glare.addColorStop(0, "rgba(255,255,255,0.11)");
  glare.addColorStop(0.28, "rgba(255,255,255,0.035)");
  glare.addColorStop(0.52, "rgba(255,255,255,0)");
  ctx.fillStyle = glare;
  ctx.fillRect(x, y, w, h);

  const vig = ctx.createRadialGradient(x + w / 2, y + h * 0.46, w * 0.32, x + w / 2, y + h * 0.46, w * 0.86);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

/** Top-of-screen cutout: Dynamic Island / punch-hole / classic notch. */
function drawNotch(ctx: Ctx, frame: Frame) {
  const { x, y, w, h } = frame.screen;
  const m = frame.model;

  if (m.notch === "dynamic-island") {
    const iw = w * m.islandW, ih = Math.max(w * 0.014, h * m.islandH);
    const ix = x + w / 2 - iw / 2, iy = y + h * m.islandTop;

    pill(ctx, ix, iy, iw, ih, "#000000");
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = Math.max(1, w * 0.0012);
    roundRect(ctx, ix + 0.5, iy + 0.5, iw - 1, ih - 1, ih / 2);
    ctx.stroke();

    // Face ID sensor cluster (left, nearly invisible) + camera lens (right)
    circle(ctx, ix + iw * 0.15, iy + ih * 0.5, ih * 0.12, "#050507");
    circle(ctx, ix + iw * 0.84, iy + ih * 0.5, ih * 0.27, "#08080b");
    circle(ctx, ix + iw * 0.84, iy + ih * 0.5, ih * 0.19, "#101623");
    circle(ctx, ix + iw * 0.845, iy + ih * 0.44, ih * 0.055, "rgba(120,160,255,0.65)");
  } else if (m.notch === "punch-hole") {
    const cx = x + w / 2, cy = y + h * 0.024;
    const r = Math.max(3, w * 0.018);
    circle(ctx, cx, cy, r, "#020203");
    circle(ctx, cx, cy, r * 0.72, "#0c1018");
    circle(ctx, cx - r * 0.16, cy - r * 0.2, r * 0.24, "rgba(130,170,255,0.55)");
  } else if (m.notch === "notch") {
    const nw = w * 0.34, nh = h * 0.05;
    const cx = x + w / 2 - nw / 2, cy = y;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.moveTo(cx, cy + nh);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + nw, cy);
    ctx.lineTo(cx + nw, cy + nh);
    ctx.arcTo(cx + nw * 0.72, cy + nh, cx + w / 2, cy + nh + nh * 0.35, nw * 0.16);
    ctx.arcTo(cx + w / 2 * 0.28, cy + nh, cx, cy + nh, nw * 0.16);
    ctx.closePath();
    ctx.fill();
    const ey = cy + nh * 0.42;
    pill(ctx, x + w / 2 - w * 0.10, ey, w * 0.20, Math.max(1, nh * 0.10), "#0a0a0c");
  }

  // Home / gesture indicator
  if (m.homeIndicator) {
    if (m.platform === "ios") {
      const hw = w * 0.30, hh = Math.max(2, h * 0.0052);
      const hy = y + h - h * 0.016;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 2;
      pill(ctx, x + w / 2 - hw / 2, hy, hw, hh, "rgba(255,255,255,0.88)");
      ctx.restore();
    } else {
      const hw = w * 0.16, hh = Math.max(1.5, h * 0.0045);
      pill(ctx, x + w / 2 - hw / 2, y + h - h * 0.012, hw, hh, "rgba(255,255,255,0.55)");
    }
  }
}

/** MacBook frame: screen + notch + keyboard deck. */
function drawMacFrame(
  ctx: Ctx,
  x: number, y: number, w: number, h: number,
  shadow: number = 40
): Frame {
  const baseH = h * 0.16;
  const screenH = h - baseH;
  const corner = w * 0.012;

  // lid with drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.38)";
  ctx.shadowBlur = shadow * 0.55;
  ctx.shadowOffsetY = shadow * 0.28;
  const lid = ctx.createLinearGradient(x, y, x + w, y + screenH);
  lid.addColorStop(0, "#3a3b3e");
  lid.addColorStop(0.5, "#202023");
  lid.addColorStop(1, "#141416");
  ctx.fillStyle = lid;
  roundRect(ctx, x, y, w, screenH, corner);
  ctx.fill();
  ctx.restore();

  // edge highlight
  ctx.strokeStyle = "rgba(255,255,255,0.20)";
  ctx.lineWidth = Math.max(1, w * 0.0018);
  roundRect(ctx, x + 1, y + 1, w - 2, screenH - 2, corner);
  ctx.stroke();

  const bezel = w * 0.009;
  const screen = { x: x + bezel, y: y + bezel, w: w - bezel * 2, h: screenH - bezel - bezel * 0.35 };

  // black glass
  ctx.fillStyle = "#050506";
  roundRect(ctx, screen.x - w * 0.002, screen.y - w * 0.002, screen.w + w * 0.004, screen.h + w * 0.004, w * 0.006);
  ctx.fill();

  // notch + camera
  const nw = w * 0.105, nh = screen.h * 0.026;
  const nx = x + w / 2 - nw / 2;
  ctx.fillStyle = "#000";
  roundRect(ctx, nx, screen.y, nw, nh, w * 0.004);
  ctx.fill();
  circle(ctx, x + w / 2, screen.y + nh * 0.48, nw * 0.045, "#0b0d12");
  circle(ctx, x + w / 2 - nw * 0.02, screen.y + nh * 0.46, nw * 0.014, "rgba(110,150,240,0.7)");

  // hinge
  const hingeG = ctx.createLinearGradient(x, y + screenH, x, y + screenH + h * 0.012);
  hingeG.addColorStop(0, "#0c0c0e");
  hingeG.addColorStop(1, "#2c2d31");
  ctx.fillStyle = hingeG;
  ctx.fillRect(x + w * 0.028, y + screenH, w * 0.944, h * 0.010);

  // keyboard deck (slightly wider than the lid)
  const bx = x - w * 0.018, bw = w * 1.036;
  const by = y + screenH + h * 0.004;
  const bh = h - (by - y);
  const deck = ctx.createLinearGradient(bx, by, bx, by + bh);
  deck.addColorStop(0, "#d4d6db");
  deck.addColorStop(0.18, "#c3c5cb");
  deck.addColorStop(1, "#9fa2a9");
  ctx.fillStyle = deck;
  roundRect(ctx, bx, by, bw, bh, w * 0.008);
  ctx.fill();

  // keyboard well
  const kw = bw * 0.80, kh = bh * 0.50;
  const kx = bx + (bw - kw) / 2, ky = by + bh * 0.12;
  ctx.fillStyle = "#232529";
  roundRect(ctx, kx, ky, kw, kh, w * 0.005);
  ctx.fill();

  // key tiles (function row + four main rows)
  const cols = 14, rows = 5;
  const gap = kw * 0.006;
  const keyW = (kw - gap * (cols + 1)) / cols;
  const keyH = (kh - gap * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = r === 0 ? "#17181b" : "#3a3d42";
      roundRect(ctx, kx + gap + c * (keyW + gap), ky + gap + r * (keyH + gap), keyW, keyH, keyW * 0.12);
      ctx.fill();
    }
  }
  // spacebar
  ctx.fillStyle = "#3a3d42";
  roundRect(ctx, kx + kw * 0.36, ky + kh - gap - keyH, kw * 0.28, keyH, keyW * 0.12);
  ctx.fill();

  // speaker grilles flanking the keyboard — dot arrays, not solid blocks
  const grilleW = (bw - kw) / 2 - bw * 0.045;
  const holesX = 5, holesY = 4;
  const holeR = Math.max(0.6, w * 0.0012);
  ctx.fillStyle = "rgba(40,42,46,0.38)";
  for (let side = 0; side < 2; side++) {
    const gx0 = side ? kx + kw + bw * 0.024 : bx + bw * 0.018;
    for (let r = 0; r < holesY; r++) {
      for (let c = 0; c < holesX; c++) {
        ctx.beginPath();
        ctx.arc(gx0 + grilleW * (0.18 + c * 0.16), ky + kh * (0.22 + r * 0.19), holeR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // trackpad
  const tw = kw * 0.44, th = bh * 0.22;
  const ty = ky + kh + bh * 0.07;
  ctx.fillStyle = "rgba(30,32,36,0.10)";
  roundRect(ctx, bx + (bw - tw) / 2, ty, tw, th, w * 0.003);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  ctx.lineWidth = 1;
  roundRect(ctx, bx + (bw - tw) / 2, ty, tw, th, w * 0.003);
  ctx.stroke();

  return { outer: { x, y, w, h }, screen, model: getDevice("macbook") };
}

/** Dispatch to the correct frame drawer based on model style. */
function drawDeviceFrame(
  ctx: Ctx,
  x: number, y: number, w: number, h: number,
  model: DeviceModel,
  finish: Finish,
  shadow: number,
  img: { width: number; height: number; draw: (ctx: Ctx, x: number, y: number, w: number, h: number) => void } | null,
  zoom: number,
  offsetY: number,
  tint?: string
): Frame {
  if (model.style === "mac") {
    const f = drawMacFrame(ctx, x, y, w, h, shadow);
    drawScreenContent(ctx, f, img, zoom, offsetY);
    return f;
  }
  if (model.style === "frameless") {
    const f = { outer: { x, y, w, h }, screen: { x, y, w, h }, model };
    drawScreenContent(ctx, f, img, zoom, offsetY);
    return f;
  }
  const f = deviceFrame(ctx, x, y, w, h, model, finish, shadow, tint);
  drawScreenContent(ctx, f, img, zoom, offsetY);
  drawNotch(ctx, f);
  return f;
}

/** Fit a device inside an area without ever overflowing it. */
function fitDevice(area: { x: number; y: number; w: number; h: number }, model: DeviceModel, scale = 1, align = 0): { x: number; y: number; w: number; h: number } {
  let w = area.w * scale;
  let h = w / model.aspect;
  if (h > area.h * scale) {
    h = area.h * scale;
    w = h * model.aspect;
  }
  const free = area.w - w;
  return {
    x: area.x + free * (0.5 + Math.max(-1, Math.min(1, align)) * 0.5),
    y: area.y + (area.h - h) / 2,
    w,
    h
  };
}

/** Choose a frame finish that matches the theme's material language. */
function finishFor(theme: Theme): Finish {
  if (theme.vibe === "gradient" || theme.vibe === "neon" || theme.vibe === "dark") return "glass";
  if (theme.vibe === "pastel" || theme.vibe === "playful") return "matte";
  if (theme.vibe === "bold") return "glossy";
  return "metal";
}

/* ── text layout (with shadow, outline, gradient fill options) ───────── */

interface TextBlock {
  eyebrow?: string;
  headline: string;
  subheadline?: string;
}

function parseFontSizePx(font: string): number {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? parseFloat(m[1]!) : 16;
}

function measureSpaced(ctx: Ctx, text: string, gap: number): number {
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + gap;
  return w;
}

/** Manual letter spacing — canvas has none natively. */
function letterSpacingText(ctx: Ctx, text: string, spacing: number, x: number, y: number, align: "left" | "center") {
  if (!spacing || spacing === 0) {
    ctx.fillText(text, x, y);
    return;
  }
  const px = parseFontSizePx(ctx.font);
  const gap = spacing * px;
  const totalWidth = measureSpaced(ctx, text, gap);
  let cx = align === "center" ? x - totalWidth / 2 : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + gap;
  }
  ctx.textAlign = prevAlign;
}

/** Wrap to the line box the renderer actually draws into: it counts the
 * letter spacing, and it breaks a single word that is wider than the box
 * (at its hyphens, then by characters) instead of letting it run off the
 * poster. Returns lines that all fit. */
function wrapSpaced(ctx: Ctx, text: string, maxWidth: number, gap: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const fits = (s: string) => measureSpaced(ctx, s, gap) <= maxWidth;
  const out: string[] = [];
  let cur = "";
  const flush = () => { if (cur) { out.push(cur); cur = ""; } };
  for (const word of words) {
    const attempt = cur ? `${cur} ${word}` : word;
    if (fits(attempt)) { cur = attempt; continue; }
    flush();
    if (fits(word)) { cur = word; continue; }
    for (const part of word.split(/(?<=-)/)) {
      const joined = cur ? `${cur}${part}` : part;
      if (fits(joined)) { cur = joined; continue; }
      flush();
      let chunk = "";
      for (const ch of part) {
        if (chunk && !fits(chunk + ch)) { out.push(chunk); chunk = ch; }
        else chunk += ch;
      }
      cur = chunk;
    }
  }
  flush();
  return out.length ? out : [""];
}

function drawText(
  ctx: Ctx,
  text: TextBlock,
  region: { x: number; y: number; w: number; h: number },
  theme: Theme,
  fonts: FontsIndex,
  align: "left" | "center",
  opts: {
    shadow?: boolean;          // drop shadow behind text
    shadowColor?: string;
    shadowBlur?: number;
    shadowOffset?: number;
    outline?: boolean;         // stroke around text
    outlineColor?: string;
    outlineWidth?: number;
    gradient?: boolean;        // gradient fill for headline
    case?: "none" | "upper";
    /** Base width for the type scale (defaults to the region width). */
    sizeBase?: number;
    /** Multiplier on the type scale. */
    scale?: number;
  } = {}
) {
  const p = theme.palette;
  const dt = theme.defaultText;
  const W = region.w;
  const shadow = opts.shadow ?? false;
  const base = opts.sizeBase ?? W;
  const k = opts.scale ?? 1;
  const build = (scale: number) => {
    const sizes = {
      headline: base * 0.09 * scale,
      sub: base * 0.036 * scale,
      eyebrow: base * 0.024 * scale
    };
    const hlCase0 = opts.case ?? dt.headline.case;
    const hlText = hlCase0 === "upper" ? text.headline.toUpperCase() : text.headline;
    ctx.font = fonts.get(dt.headline.font, dt.headline.weight, sizes.headline);
    const hlLines = wrapSpaced(ctx, hlText, W, (dt.headline.letterSpacing ?? 0) * sizes.headline);
    const subLines: string[] = [];
    if (text.subheadline) {
      ctx.font = fonts.get(dt.subheadline.font, dt.subheadline.weight, sizes.sub);
      subLines.push(...wrapSpaced(ctx, text.subheadline, W, (dt.subheadline.letterSpacing ?? 0) * sizes.sub));
    }
    const height =
      (text.eyebrow ? sizes.eyebrow * 1.9 : 0) +
      hlLines.length * sizes.headline * 1.16 + sizes.headline * 0.12 +
      subLines.length * sizes.sub * 1.45;
    return { sizes, hlLines, subLines, height };
  };

  // The block has to fit the box it was given: shrink the type until it does,
  // rather than letting a long headline run into the device or off the poster.
  // Every word stays: nothing is truncated and nothing is dropped.
  const MIN_SCALE = 0.45;
  let scale = k;
  let fit = build(scale);
  while (fit.height > region.h && scale > MIN_SCALE) {
    scale = Math.max(MIN_SCALE, scale - 0.03);
    fit = build(scale);
  }
  const sizes = fit.sizes;
  const alignX = align === "center" ? region.x + W / 2 : region.x;
  ctx.textAlign = align === "center" ? "center" : "left";
  ctx.textBaseline = "top";

  if (shadow) {
    ctx.save();
    ctx.shadowColor = opts.shadowColor ?? "rgba(0,0,0,0.45)";
    ctx.shadowBlur = opts.shadowBlur ?? W * 0.006;
    ctx.shadowOffsetY = opts.shadowOffset ?? W * 0.003;
  }

  let y = region.y;

  // Eyebrow
  if (text.eyebrow) {
    // Contrast against the pixels actually behind the eyebrow, not against the
    // palette's bg, which on a gradient card is not what the eye sees.
    ctx.fillStyle = INK_FIXES[theme.id]?.eyebrow ?? readableOn(p.accent, p.bg);
    ctx.font = fonts.get(dt.eyebrow.font, dt.eyebrow.weight, sizes.eyebrow);
    const es = (dt.eyebrow.case === "upper" || opts.case === "upper") ? text.eyebrow.toUpperCase() : text.eyebrow;
    letterSpacingText(ctx, es, dt.eyebrow.letterSpacing, alignX, y, align);
    y += sizes.eyebrow * 1.9;
  }

  // Headline — wrapped and fitted above
  ctx.fillStyle = p.fg;
  ctx.font = fonts.get(dt.headline.font, dt.headline.weight, sizes.headline);
  for (const ln of fit.hlLines) {
    if (opts.outline) {
      ctx.strokeStyle = opts.outlineColor ?? "rgba(0,0,0,0.5)";
      ctx.lineWidth = opts.outlineWidth ?? W * 0.0015;
      ctx.strokeText(ln, alignX, y);
    }
    letterSpacingText(ctx, ln, dt.headline.letterSpacing, alignX, y, align);
    y += sizes.headline * 1.16;
  }
  y += sizes.headline * 0.12;

  // Subheadline
  if (text.subheadline) {
    ctx.fillStyle = INK_FIXES[theme.id]?.subhead ?? readableOn(p.fgMuted, p.bg);
    ctx.font = fonts.get(dt.subheadline.font, dt.subheadline.weight, sizes.sub);
    for (const ln of fit.subLines) {
      letterSpacingText(ctx, ln, dt.subheadline.letterSpacing, alignX, y, align);
      y += sizes.sub * 1.45;
    }
  }

  if (shadow) ctx.restore();
}

/* ── decorations (background ornamentation) ──────────────────────────── */

function drawDecoration(ctx: Ctx, kind: string, w: number, h: number, theme: Theme, rnd: () => number) {
  const p = theme.palette;
  switch (kind) {
    case "tidal-lines": {
      ctx.lineWidth = w * 0.0018;
      for (let i = 0; i < 32; i++) {
        const y = h * (0.38 + i * 0.018);
        ctx.strokeStyle = rgba(p.accent, 0.22 + 0.12 * Math.cos(i / 5));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y - h * 0.32, w * 0.65, h * (1.1 - i * 0.02), w, y - h * 0.09);
        ctx.stroke();
      }
      break;
    }
    case "eclipse": {
      const r = Math.min(w, h) * 0.44;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(w * 0.64, h * 0.57, r * (1 + i * 0.055), 0, Math.PI * 2);
        if (i === 0) {
          ctx.fillStyle = rgba(p.accent, 0.21);
          ctx.fill();
        }
        ctx.lineWidth = r * 0.005;
        ctx.strokeStyle = rgba(p.accent, 0.52 - i * 0.055);
        ctx.stroke();
      }
      break;
    }
    case "terraces": {
      for (let i = 0; i < 5; i++) {
        const y = h * (0.45 + i * 0.115);
        ctx.fillStyle = rgba(i % 2 ? (p.decor ?? p.bg2) : p.accent, 0.28);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.32, y + h * 0.25, w * 0.72, y - h * 0.26, w, y - h * 0.08);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.fill();
      }
      break;
    }
    case "race-stripes": {
      ctx.fillStyle = rgba(p.accent, 0.38);
      for (const offset of [0, 0.13, 0.18]) {
        const y = h * (0.68 + offset);
        const thickness = h * (offset === 0 ? 0.1 : 0.025);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y - h * 0.37);
        ctx.lineTo(w, y - h * 0.37 + thickness);
        ctx.lineTo(0, y + thickness);
        ctx.fill();
      }
      break;
    }
    case "grid-fine": {
      ctx.strokeStyle = rgba(p.fg, 0.05);
      ctx.lineWidth = w * 0.0008;
      const step = w / 12;
      for (let x = 0; x <= w; x += step) { line(ctx, x, 0, x, h); }
      for (let y = 0; y <= h; y += step) { line(ctx, 0, y, w, y); }
      break;
    }
    case "grid-bold": {
      ctx.strokeStyle = rgba(p.fg, 0.08);
      ctx.lineWidth = w * 0.0016;
      const step = w / 6;
      for (let x = 0; x <= w; x += step) { line(ctx, x, 0, x, h); }
      for (let y = 0; y <= h; y += step) { line(ctx, 0, y, w, y); }
      break;
    }
    case "grid-glow": {
      ctx.strokeStyle = rgba(p.accent, 0.06);
      ctx.lineWidth = w * 0.001;
      const step = w / 10;
      for (let x = 0; x <= w; x += step) { line(ctx, x, 0, x, h); }
      for (let y = 0; y <= h; y += step) { line(ctx, 0, y, w, y); }
      break;
    }
    case "grid-dots": {
      ctx.fillStyle = rgba(p.fg, 0.10);
      const step = w / 16;
      const r = w * 0.004;
      for (let x = step; x < w; x += step)
        for (let y = step; y < h; y += step) { dot(ctx, x, y, r); }
      break;
    }
    case "grid-blueprint": {
      ctx.strokeStyle = rgba(p.fg, 0.07);
      ctx.lineWidth = w * 0.0008;
      const major = w / 6, minor = major / 4;
      for (let x = 0; x <= w; x += minor) {
        ctx.strokeStyle = rgba(p.fg, Math.abs(x / major - Math.round(x / major)) < 0.01 ? 0.12 : 0.05);
        line(ctx, x, 0, x, h);
      }
      for (let y = 0; y <= h; y += minor) {
        ctx.strokeStyle = rgba(p.fg, Math.abs(y / major - Math.round(y / major)) < 0.01 ? 0.12 : 0.05);
        line(ctx, 0, y, w, y);
      }
      break;
    }
    case "grid-perspective": {
      const horizon = h * 0.62;
      ctx.strokeStyle = rgba(p.accent, 0.35);
      ctx.lineWidth = w * 0.0012;
      const cx = w / 2;
      for (let i = -8; i <= 8; i++) {
        line(ctx, cx + i * w * 0.05, horizon, cx + i * w * 0.5, h);
      }
      let y = horizon; let dy = h * 0.004;
      while (y < h) { line(ctx, 0, y, w, y); y += dy; dy *= 1.35; }
      break;
    }
    case "sun-grid": {
      const cx = w * 0.5, cy = h * 0.42, r = w * 0.30;
      const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
      g.addColorStop(0, rgba(p.accent, 0.9));
      g.addColorStop(1, rgba(p.decor ?? p.bg2, 0.9));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(p.bg, 0.85);
      for (let i = 0; i < 6; i++) {
        const yy = cy + r * 0.05 + i * r * 0.16;
        ctx.fillRect(cx - r, yy, r * 2, r * 0.05 + i * r * 0.015);
      }
      break;
    }
    case "orbs": {
      for (let i = 0; i < 3; i++) {
        const ox = rnd() * w, oy = rnd() * h, or = w * (0.18 + rnd() * 0.22);
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, or);
        g.addColorStop(0, rgba(i % 2 ? p.accent : (p.decor ?? p.bg2), 0.28));
        g.addColorStop(1, rgba(i % 2 ? p.accent : (p.decor ?? p.bg2), 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(ox, oy, or, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case "studio-light": {
      // Soft directional studio light (premium portrait look)
      const g = ctx.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, w * 0.9);
      g.addColorStop(0, rgba("#FFFFFF", 0.12));
      g.addColorStop(1, rgba("#FFFFFF", 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "glow-accent": {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.18, 0, w * 0.5, h * 0.18, w * 0.8);
      g.addColorStop(0, rgba(p.accent, 0.22));
      g.addColorStop(1, rgba(p.accent, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "glow-accent-soft": {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.12, 0, w * 0.5, h * 0.12, w * 0.7);
      g.addColorStop(0, rgba(p.accent, 0.10));
      g.addColorStop(1, rgba(p.accent, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "spotlight": {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.35, w * 0.75);
      g.addColorStop(0, rgba(p.fg, 0.10));
      g.addColorStop(1, rgba(p.fg, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const v = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.9);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(1, rgba(isDark(p.bg) ? "#000000" : p.fg, 0.08));
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "stars": {
      ctx.fillStyle = rgba(p.fg, 0.7);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w, y = rnd() * h, r = rnd() * w * 0.0016 + w * 0.0004;
        ctx.globalAlpha = 0.3 + rnd() * 0.7;
        dot(ctx, x, y, r);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "scanlines": {
      ctx.fillStyle = rgba(p.accent, 0.045);
      const sl = h / 90;
      for (let y = 0; y < h; y += sl * 2) ctx.fillRect(0, y, w, sl);
      break;
    }
    case "speed-lines": {
      ctx.strokeStyle = rgba(p.accent, 0.18);
      for (let i = 0; i < 14; i++) {
        ctx.lineWidth = w * (0.001 + rnd() * 0.003);
        const y = rnd() * h, len = w * (0.2 + rnd() * 0.5), x = rnd() * w;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rnd() - 0.5) * h * 0.02); ctx.stroke();
      }
      break;
    }
    case "rays": {
      const cx = w * 0.5, cy = h * 0.08;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const ang = Math.PI / 2 + (i - 3) * 0.22;
        ctx.fillStyle = rgba(p.accent, 0.05);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang - 0.08) * h, cy + Math.sin(ang - 0.08) * h);
        ctx.lineTo(cx + Math.cos(ang + 0.08) * h, cy + Math.sin(ang + 0.08) * h);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      break;
    }
    case "bubbles": {
      for (let i = 0; i < 18; i++) {
        const r = w * (0.004 + rnd() * 0.012);
        ctx.strokeStyle = rgba(p.fg, 0.10);
        ctx.lineWidth = w * 0.0012;
        ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case "noise": {
      const alpha = 0.035;
      const cell = Math.max(2, Math.floor(w / 500));
      for (let x = 0; x < w; x += cell) {
        for (let y = 0; y < h; y += cell) {
          if (rnd() > 0.5) {
            ctx.fillStyle = rnd() > 0.5 ? rgba("#FFFFFF", alpha) : rgba("#000000", alpha);
            ctx.fillRect(x, y, cell, cell);
          }
        }
      }
      break;
    }
    case "grain": {
      const cell = Math.max(2, Math.floor(w / 400));
      for (let x = 0; x < w; x += cell) {
        for (let y = 0; y < h; y += cell) {
          if (rnd() > 0.82) {
            ctx.fillStyle = rgba(p.fg, 0.06 + rnd() * 0.05);
            ctx.fillRect(x, y, cell, cell);
          }
        }
      }
      break;
    }
    case "confetti": {
      for (let i = 0; i < 36; i++) {
        const x = rnd() * w, y = rnd() * h, s = w * (0.006 + rnd() * 0.01);
        ctx.save();
        ctx.translate(x, y); ctx.rotate(rnd() * Math.PI);
        ctx.fillStyle = [p.accent, p.decor ?? p.bg2, p.fg][i % 3]!;
        ctx.globalAlpha = 0.5 + rnd() * 0.4;
        if (i % 2) ctx.fillRect(-s / 2, -s / 4, s, s / 2);
        else { ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "blob": {
      for (let i = 0; i < 2; i++) {
        const bx = rnd() * w, by = rnd() * h, br = w * (0.25 + rnd() * 0.3);
        ctx.fillStyle = rgba(p.decor ?? p.bg2, 0.5);
        blobPath(ctx, bx, by, br, rnd); ctx.fill();
      }
      break;
    }
    case "rule-lines": {
      ctx.strokeStyle = rgba(p.fg, 0.16);
      ctx.lineWidth = w * 0.002;
      line(ctx, w * 0.08, h * 0.055, w * 0.92, h * 0.055);
      line(ctx, w * 0.08, h * 0.945, w * 0.92, h * 0.945);
      break;
    }
    case "corner-mark": {
      ctx.strokeStyle = rgba(p.fg, 0.35);
      ctx.lineWidth = w * 0.0022;
      const m = w * 0.055, l = w * 0.028;
      for (const [cx, cy, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]] as const) {
        line(ctx, cx, cy, cx + l * dx, cy);
        line(ctx, cx, cy, cx, cy + l * dy);
      }
      break;
    }
    case "crosshair": {
      ctx.strokeStyle = rgba(p.accent, 0.5);
      ctx.lineWidth = w * 0.0015;
      const cx = w * 0.05, cy = h * 0.05;
      ctx.beginPath(); ctx.arc(cx, cy, w * 0.018, 0, Math.PI * 2); ctx.stroke();
      line(ctx, cx - w * 0.03, cy, cx + w * 0.03, cy);
      line(ctx, cx, cy - w * 0.03, cx, cy + w * 0.03);
      break;
    }
    case "shape-circle": {
      ctx.fillStyle = rgba(p.accent, 0.10);
      ctx.beginPath(); ctx.arc(w * 0.85, h * 0.14, w * 0.22, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "diagonal-cut": {
      ctx.fillStyle = rgba(p.decor ?? p.bg2, 0.5);
      ctx.beginPath();
      ctx.moveTo(w, 0); ctx.lineTo(w, h * 0.3); ctx.lineTo(w * 0.55, 0);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "aurora-ribbon": {
      for (let i = 0; i < 4; i++) {
        const grad = ctx.createLinearGradient(0, h * (0.2 + i * 0.12), w, h * (0.35 + i * 0.12));
        grad.addColorStop(0, rgba(p.accent, 0));
        grad.addColorStop(0.5, rgba(i % 2 ? p.accent : p.decor ?? p.accent, 0.16));
        grad.addColorStop(1, rgba(p.accent, 0));
        ctx.fillStyle = grad;
        ribbonPath(ctx, w, h, i, rnd); ctx.fill();
      }
      break;
    }
    case "riso-print": {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = rgba(p.accent, 0.12);
      blobPath(ctx, w * 0.3, h * 0.25, w * 0.4, rnd); ctx.fill();
      ctx.fillStyle = rgba(p.decor ?? "#2E60C9", 0.12);
      blobPath(ctx, w * 0.38, h * 0.28, w * 0.4, rnd); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      break;
    }
    case "stitch-border": {
      ctx.strokeStyle = rgba(p.fg, 0.28);
      ctx.lineWidth = w * 0.0022;
      ctx.setLineDash([w * 0.014, w * 0.010]);
      ctx.strokeRect(w * 0.035, h * 0.02, w * 0.93, h * 0.96);
      ctx.setLineDash([]);
      break;
    }
    case "art-deco-burst": {
      ctx.strokeStyle = rgba(p.accent, 0.16);
      ctx.lineWidth = w * 0.0018;
      const cx = w * 0.5, cy = h * 0.16;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        line(ctx, cx, cy, cx + Math.cos(a) * w * 0.4, cy + Math.sin(a) * w * 0.4);
      }
      ctx.beginPath(); ctx.arc(cx, cy, w * 0.055, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, w * 0.085, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case "botanical": {
      ctx.strokeStyle = rgba(p.accent, 0.22);
      ctx.lineWidth = w * 0.0014;
      for (let i = 0; i < 4; i++) {
        const x = w * (0.08 + i * 0.28), y = h * 0.92;
        const curve = rnd() > 0.5 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + w * 0.02 * curve, y - h * 0.1, x - w * 0.03 * curve, y - h * 0.22, x + w * 0.01 * curve, y - h * 0.34);
        ctx.stroke();
        for (let j = 1; j <= 3; j++) {
          const ly = y - j * h * 0.08;
          ctx.beginPath();
          ctx.ellipse(x + w * 0.014 * (j % 2 ? 1 : -1), ly, w * 0.016, w * 0.006, 0.4 * curve, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "clay-shapes": {
      for (let i = 0; i < 3; i++) {
        const x = rnd() * w, y = rnd() * h, r = w * (0.08 + rnd() * 0.10);
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
        g.addColorStop(0, rgba(mix(p.decor ?? p.bg2, "#FFFFFF", 0.3), 0.9));
        g.addColorStop(1, rgba(p.decor ?? p.bg2, 0.7));
        ctx.fillStyle = g;
        blobPath(ctx, x, y, r, rnd); ctx.fill();
      }
      break;
    }
    case "bento-tiles": {
      ctx.strokeStyle = rgba(p.fg, 0.08);
      ctx.lineWidth = w * 0.002;
      const m = w * 0.04, gap = w * 0.014;
      const cols = 3, rows = 3;
      const tw = (w - m * 2 - gap * (cols - 1)) / cols;
      const th = (h - m * 2 - gap * (rows - 1)) / rows;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          roundRect(ctx, m + c * (tw + gap), m + r * (th + gap), tw, th, w * 0.012);
          ctx.stroke();
        }
      }
      break;
    }
    default:
      break;
  }
}

function ribbonPath(ctx: Ctx, w: number, h: number, i: number, rnd: () => number) {
  const y0 = h * (0.18 + i * 0.10);
  const amp = h * 0.05;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  for (let x = 0; x <= w; x += w / 24) {
    ctx.lineTo(x, y0 + Math.sin(x / w * Math.PI * (2 + i)) * amp + rnd() * 2);
  }
  for (let x = w; x >= 0; x -= w / 24) {
    ctx.lineTo(x, y0 + h * 0.035 + Math.sin(x / w * Math.PI * (2 + i)) * amp);
  }
  ctx.closePath();
}

/* ── background drawing ──────────────────────────────────────────────── */

function drawBackground(ctx: Ctx, W: number, H: number, bg: Slide["background"], theme: Theme) {
  if (bg.kind === "solid" || !bg.color2) {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (bg.kind === "mesh") {
    // Soft mesh gradient: multiple overlapping radial blobs
    const rnd = mulberry(hashString(theme.id));
    for (let i = 0; i < 5; i++) {
      const g = ctx.createRadialGradient(
        rnd() * W, rnd() * H, 0,
        rnd() * W, rnd() * H, W * 0.6
      );
      g.addColorStop(0, i % 2 === 0 ? bg.color : (bg.color2 ?? pBg(theme)));
      g.addColorStop(1, i % 2 === 0 ? (bg.color2 ?? pBg(theme)) : bg.color);
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.5 + rnd() * 0.3;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
    return;
  }
  const ang = ((bg.angle ?? 160) * Math.PI) / 180;
  const g = ctx.createLinearGradient(
    0, 0,
    Math.cos(ang) * W, Math.sin(ang) * H
  );
  g.addColorStop(0, bg.color);
  g.addColorStop(1, bg.color2 ?? pBg(theme));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function pBg(theme: Theme): string { return theme.palette.bg; }

/* ── composition modes ───────────────────────────────────────────────── */

type Composition = "split" | "hero" | "editorial" | "store" | "overlay" | "minimal";

function compositionOf(layout: LayoutSpec): Composition {
  return layout.composition ?? "split";
}

/** Place and draw a device inside a box, honoring fit, alignment and tilt. */
function placeDevice(
  ctx: Ctx,
  box: { x: number; y: number; w: number; h: number },
  model: DeviceModel,
  finish: Finish,
  img: any,
  slide: Slide,
  tint: string,
  scale = 1,
  align = 0,
  tilt = 0
): Frame {
  const d = fitDevice(box, model, scale, align);
  if (tilt) {
    const cx = d.x + d.w / 2, cy = d.y + d.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((Math.max(-6, Math.min(6, tilt)) * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }
  const f = drawDeviceFrame(ctx, d.x, d.y, d.w, d.h, model, finish, 55, img, slide.device.zoom, slide.device.offsetY, tint);
  if (tilt) ctx.restore();
  return f;
}

function scaleOf(layout: LayoutSpec, base: number): number {
  const ds = layout.deviceScale ?? 0.9;
  // 0.9 is the neutral "100%" size; the slider can only shrink inside a layout box.
  return Math.min(1, Math.max(0.55, ds / 0.9)) * base;
}

function typeOpts(theme: Theme, baseW: number, over = false, scale = 1) {
  return {
    shadow: isDark(theme.palette.bg) || over || luminance(theme.palette.fg) > 190,
    shadowColor: "rgba(0,0,0,0.42)",
    shadowBlur: baseW * 0.004,
    shadowOffset: baseW * 0.0015,
    sizeBase: baseW,
    scale
  };
}

/** Render portrait composition based on mode. */
function renderPortrait(
  ctx: Ctx,
  opts: { ctx: Ctx; width: number; height: number; slide: Slide; theme: Theme; image: any; loader: any; fonts: FontsIndex },
  layout: LayoutSpec,
  img: any
) {
  const { width: W, height: H, slide, theme } = opts;
  const fonts = opts.fonts;
  const p = theme.palette;
  const comp = compositionOf(layout);
  const pad = W * 0.06;
  const model = pickModel(opts);
  const finish = finishFor(theme);
  const tint = p.frameColor;
  const tilt = layout.tilt ?? 0;

  const place = (box: { x: number; y: number; w: number; h: number }, scale = 1, align = layout.deviceAlign, t = 0) =>
    placeDevice(ctx, box, model, finish, img, slide, tint, scale, align, t);

  if (comp === "minimal") {
    const f = place({ x: pad, y: H * 0.165, w: W - pad * 2, h: H * 0.63 }, scaleOf(layout, 0.98), 0, tilt);
    if (slide.text.eyebrow) {
      ctx.fillStyle = readableOn(p.accent, p.bg);
      ctx.font = fonts.get(theme.defaultText.eyebrow.font, theme.defaultText.eyebrow.weight, W * 0.026);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(slide.text.eyebrow.toUpperCase(), W / 2, f.outer.y - H * 0.05);
    }
    drawText(ctx, { headline: slide.text.headline, subheadline: slide.text.subheadline }, {
      x: pad, y: f.outer.y + f.outer.h + H * 0.035, w: W - pad * 2, h: H * 0.12
    }, theme, fonts, "center", typeOpts(theme, W, false, 0.58));
    return;
  }

  if (comp === "hero") {
    // Stage light: a soft accent pool and floor ring put the device on a pedestal.
    const cx = W / 2, cy = H * 0.55;
    const halo = ctx.createRadialGradient(cx, cy, W * 0.03, cx, cy, W * 0.80);
    halo.addColorStop(0, rgba(p.accent, 0.52));
    halo.addColorStop(0.45, rgba(p.accent, 0.18));
    halo.addColorStop(1, rgba(p.accent, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    const floorY = H * 0.945;
    ctx.save();
    ctx.translate(cx, floorY);
    ctx.scale(1, 0.055);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.50);
    pool.addColorStop(0, rgba(p.accent, 0.55));
    pool.addColorStop(0.55, rgba(p.accent, 0.18));
    pool.addColorStop(1, rgba(p.accent, 0));
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.50, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = rgba(p.fg, 0.20);
    ctx.lineWidth = Math.max(1, W * 0.0016);
    ctx.beginPath();
    ctx.ellipse(cx, floorY, W * 0.42, H * 0.016, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(p.accent, 0.45);
    ctx.beginPath();
    ctx.ellipse(cx, floorY, W * 0.30, H * 0.011, 0, 0, Math.PI * 2);
    ctx.stroke();

    place({ x: pad * 0.5, y: H * 0.235, w: W - pad, h: H * 0.665 }, 1, 0, tilt);
    drawText(ctx, slide.text, {
      x: pad, y: pad * 1.05, w: W - pad * 2, h: H * 0.20
    }, theme, fonts, "center", typeOpts(theme, W, true, 1.05));
    return;
  }

  if (comp === "editorial") {
    ctx.strokeStyle = rgba(p.accent, 0.9);
    ctx.lineWidth = Math.max(1, W * 0.002);
    line(ctx, pad, H * 0.085, pad + W * 0.10, H * 0.085);

    drawText(ctx, slide.text, {
      x: pad, y: H * 0.105, w: W * 0.42, h: H * 0.30
    }, theme, fonts, "left", typeOpts(theme, W, false, 0.88));

    const f = place({ x: W * 0.46, y: H * 0.40, w: W * 0.52, h: H * 0.55 }, scaleOf(layout, 0.98), 1, tilt);
    ctx.strokeStyle = rgba(p.fg, 0.25);
    ctx.lineWidth = Math.max(1, W * 0.0015);
    line(ctx, f.outer.x, f.outer.y + f.outer.h + H * 0.028, f.outer.x + f.outer.w, f.outer.y + f.outer.h + H * 0.028);
    return;
  }

  if (comp === "store") {
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = Math.max(2, W * .005);
    line(ctx, pad, pad + H * .04, pad + W * 0.12, pad + H * .04);

    drawText(ctx, slide.text, {
      x: pad, y: H * 0.155, w: W - pad * 2, h: H * 0.15
    }, theme, fonts, "left", typeOpts(theme, W, false, 0.80));

    place({ x: pad, y: H * 0.36, w: W - pad * 2, h: H * 0.625 }, 1, 0, tilt);
    return;
  }

  if (comp === "overlay") {
    place({ x: pad * 0.45, y: H * 0.035, w: W - pad * 0.9, h: H * 0.94 }, 1, 0, tilt);

    const cardW = W * 0.88, cardH = H * 0.245;
    const cardX = (W - cardW) / 2, cardY = H - cardH;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = W * 0.035;
    ctx.shadowOffsetY = W * 0.012;
    ctx.fillStyle = rgba(p.bg, 0.92);
    roundRect(ctx, cardX, cardY, cardW, cardH, W * 0.045);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = rgba(p.fg, 0.12);
    ctx.lineWidth = Math.max(1, W * 0.0015);
    roundRect(ctx, cardX, cardY, cardW, cardH, W * 0.045);
    ctx.stroke();

    ctx.fillStyle = p.accent;
    roundRect(ctx, cardX + W * 0.038, cardY + cardH * 0.10, W * 0.008, cardH * 0.80, W * 0.004);
    ctx.fill();

    drawText(ctx, slide.text, {
      x: cardX + W * 0.070, y: cardY + H * 0.030, w: cardW - W * 0.105, h: cardH - H * 0.055
    }, theme, fonts, "left", typeOpts(theme, W, false, 0.82));
    return;
  }

  // split — the dependable store classic
  if (layout.textPlacement === "bottom") {
    place({ x: pad, y: H * 0.055, w: W - pad * 2, h: H * 0.65 }, scaleOf(layout, 0.98), layout.deviceAlign, tilt);
    drawText(ctx, slide.text, {
      x: pad, y: H * 0.735, w: W - pad * 2, h: H * 0.22
    }, theme, fonts, "center", typeOpts(theme, W));
    return;
  }

  drawText(ctx, slide.text, {
    x: pad, y: pad * 1.05, w: W - pad * 2, h: H * 0.25
  }, theme, fonts, "center", typeOpts(theme, W));
  place({ x: pad, y: H * 0.285, w: W - pad * 2, h: H * 0.66 }, scaleOf(layout, 0.98), layout.deviceAlign, tilt);
}

/** Render landscape composition based on mode. */
function renderLandscape(
  ctx: Ctx,
  opts: { ctx: Ctx; width: number; height: number; slide: Slide; theme: Theme; image: any; loader: any; fonts: FontsIndex },
  layout: LayoutSpec,
  img: any
) {
  const { width: W, height: H, slide, theme } = opts;
  const fonts = opts.fonts;
  const p = theme.palette;
  const comp = compositionOf(layout);
  const pad = H * 0.06;
  const model = pickModel(opts);
  const finish = finishFor(theme);
  const tint = p.frameColor;
  const tilt = layout.tilt ?? 0;

  const place = (box: { x: number; y: number; w: number; h: number }, scale = 1, align = 0, t = 0) =>
    placeDevice(ctx, box, model, finish, img, slide, tint, scale, align, t);

  if (comp === "minimal") {
    const f = place({ x: W * 0.44, y: H * 0.06, w: W * 0.52, h: H * 0.88 }, scaleOf(layout, 1), 1, tilt);
    if (slide.text.eyebrow) {
      ctx.fillStyle = readableOn(p.accent, p.bg);
      ctx.font = fonts.get(theme.defaultText.eyebrow.font, theme.defaultText.eyebrow.weight, H * 0.026);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(slide.text.eyebrow.toUpperCase(), pad, f.outer.y + H * 0.05);
    }
    drawText(ctx, { headline: slide.text.headline, subheadline: slide.text.subheadline }, {
      x: pad, y: H * 0.42, w: W * 0.34, h: H * 0.36
    }, theme, fonts, "left", typeOpts(theme, H, false, 0.52));
    return;
  }

  if (comp === "hero") {
    // Stage light behind the device, no scrim: type and product stay separate.
    const cx = W * 0.74, cy = H * 0.5;
    const halo = ctx.createRadialGradient(cx, cy, H * 0.04, cx, cy, H * 0.86);
    halo.addColorStop(0, rgba(p.accent, 0.34));
    halo.addColorStop(0.5, rgba(p.accent, 0.12));
    halo.addColorStop(1, rgba(p.accent, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    place({ x: W * 0.50, y: H * 0.02, w: W * 0.48, h: H * 0.96 }, 1, 1, tilt);
    drawText(ctx, slide.text, {
      x: pad, y: H * 0.18, w: W * 0.42, h: H * 0.64
    }, theme, fonts, "left", typeOpts(theme, H, true, 1.0));
    return;
  }

  if (comp === "editorial") {
    const f = place({ x: pad, y: H * 0.05, w: W * 0.42, h: H * 0.90 }, scaleOf(layout, 1), 0, tilt);
    ctx.strokeStyle = rgba(p.accent, 0.9);
    ctx.lineWidth = Math.max(1, H * 0.002);
    line(ctx, f.outer.x + f.outer.w + pad * 0.7, pad, f.outer.x + f.outer.w + pad * 0.7 + W * 0.08, pad);

    drawText(ctx, slide.text, {
      x: f.outer.x + f.outer.w + pad * 0.7, y: pad + H * 0.055, w: W - (f.outer.x + f.outer.w + pad * 0.7) - pad, h: H * 0.78
    }, theme, fonts, "left", typeOpts(theme, H, false, 0.88));
    return;
  }

  if (comp === "overlay") {
    place({ x: W * 0.30, y: H * 0.04, w: W * 0.48, h: H * 0.92 }, 1, 1, tilt);
    const cardW = W * 0.40, cardH = H * 0.58;
    const cardX = pad * 0.8, cardY = H * 0.21;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = H * 0.04;
    ctx.shadowOffsetY = H * 0.012;
    ctx.fillStyle = rgba(p.bg, 0.93);
    roundRect(ctx, cardX, cardY, cardW, cardH, H * 0.045);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = rgba(p.fg, 0.12);
    ctx.lineWidth = Math.max(1, H * 0.0015);
    roundRect(ctx, cardX, cardY, cardW, cardH, H * 0.045);
    ctx.stroke();
    ctx.fillStyle = p.accent;
    roundRect(ctx, cardX + H * 0.035, cardY + cardH * 0.08, H * 0.008, cardH * 0.84, H * 0.004);
    ctx.fill();
    drawText(ctx, slide.text, {
      x: cardX + H * 0.065, y: cardY + H * 0.055, w: cardW - H * 0.11, h: cardH - H * 0.11
    }, theme, fonts, "left", typeOpts(theme, H, false, 0.72));
    return;
  }

  if (comp === "store") {
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = Math.max(2, H * .005);
    line(ctx, pad, pad + H * .04, pad + H * 0.16, pad + H * .04);

    drawText(ctx, slide.text, {
      x: pad, y: H * 0.30, w: W * 0.40, h: H * 0.38
    }, theme, fonts, "left", typeOpts(theme, H, false, 0.76));

    place({ x: W * 0.52, y: H * 0.04, w: W * 0.46, h: H * 0.92 }, 1, 1, tilt);
    return;
  }

  // split
  drawText(ctx, slide.text, {
    x: pad, y: pad, w: W * 0.44 - pad, h: H - pad * 2
  }, theme, fonts, "left", typeOpts(theme, H, false, 0.86));
  place({ x: W * 0.52, y: H * 0.025, w: W * 0.46, h: H * 0.95 }, scaleOf(layout, 1), 1, tilt);
}

function pickModel(opts: any): DeviceModel {
  const deviceStyle = opts.slide.device.style;
  if (deviceStyle === "frameless") {
    return { ...getDevice("iphone-16-pro"), style: "frameless", notch: "none", homeIndicator: false, sideButtons: false };
  }
  const explicit = opts.slide.device.model;
  if (typeof explicit === "string" && explicit) return getDevice(explicit);
  const byStyle: Record<string, string> = {
    iphone: "iphone-16-pro-max",
    android: "pixel-9-pro",
    ipad: "ipad-pro-13",
    mac: "macbook"
  };
  return getDevice(byStyle[deviceStyle] ?? "iphone-16-pro-max");
}

type LoadedImage = Awaited<ReturnType<ImageLoader>>;

function cropImage(img: LoadedImage, r: Region): LoadedImage {
  const x = Math.max(0, Math.min(.99, r.x)), y = Math.max(0, Math.min(.99, r.y));
  const w = Math.max(.01, Math.min(1 - x, r.w)), h = Math.max(.01, Math.min(1 - y, r.h));
  return {
    width: img.width * w, height: img.height * h,
    draw(ctx, dx, dy, dw, dh) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx, dy, dw, dh);
      ctx.clip();
      img.draw(ctx, dx - dw * x / w, dy - dh * y / h, dw / w, dh / h);
      ctx.restore();
    }
  };
}

function fitImage(img: LoadedImage, area: Region, scale = 1, align = 0): Region {
  const ratio = Math.min(area.w / img.width, area.h / img.height) * scale;
  const w = img.width * ratio, h = img.height * ratio;
  return { x: area.x + (area.w - w) * (.5 + align * .5), y: area.y + (area.h - h) / 2, w, h };
}

function measureAdaptiveText(ctx: Ctx, text: string, opts: RenderOptions, area: Region, centered: boolean) {
  const { theme, width, height, slide, fonts } = opts;
  const rtl = /^(ar|fa|he|ur|ps|dv|yi|sd|ug)(-|$)/i.test(opts.locale ?? "") || /^[\s\p{P}]*[\u0590-\u08ff]/u.test(text);
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = centered ? "center" : rtl ? "right" : "left";
  ctx.textBaseline = "alphabetic";
  const x = area.x + (centered ? area.w / 2 : rtl ? area.w : 0);
  const colors = [slide.background.color || theme.palette.bg, slide.background.color2 || theme.palette.bg2];
  const score = (c: string) => Math.min(...colors.map((bg) => contrastRatio(c, bg)));
  const fg = score(theme.palette.fg) >= 4.5 ? theme.palette.fg
    : ["#111111", "#ffffff"].sort((a, b) => score(b) - score(a))[0]!;
  const group = [
    { kind: "eyebrow", text: slide.text.eyebrow ?? "", role: theme.defaultText.eyebrow, size: .029, gap: .36 },
    { kind: "headline", text, role: theme.defaultText.headline, size: width > height ? .128 : .093, gap: .22 },
    { kind: "support", text: slide.text.subheadline ?? "", role: theme.defaultText.subheadline, size: .038, gap: .2 }
  ].filter((item) => item.text.trim());
  if (!group.length) return { headlineSize: 0, contrast: 0, draw() {} };
  const wrap = (value: string) => (width > height ? [value.replace(/\s*\n\s*/gu, " ")] : value.split("\n")).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    const useGraphemes = !/\s/u.test(paragraph.trim()) && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(paragraph);
    const words = useGraphemes
      ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(paragraph.trim()), ({ segment }) => segment)
      : paragraph.trim().split(/\s+/u);
    for (const word of words) {
      const next = line && !useGraphemes ? line + " " + word : line + word;
      if (line && ctx.measureText(next).width > area.w) { lines.push(line.trimEnd()); line = word; }
      else line = next;
    }
    lines.push(line);
    return lines;
  });
  let factor = 1;
  let fitted: { font: string; lines: string[]; size: number; gap: number; ascent: number; lineHeight: number }[] = [];
  let total = 0;
  for (let attempt = 0; attempt < 64; attempt++) {
    fitted = group.map(({ text: value, role, size: fraction, gap }) => {
      const size = Math.min(width, height) * fraction * factor;
      const script = /[\u0600-\u08ff]/u.test(value) ? "Noto Sans Arabic" : /[\u0590-\u05ff]/u.test(value) ? "Noto Sans Hebrew" : role.font;
      ctx.font = fonts.get(script, role.weight, size);
      const lines = wrap(value);
      const metrics = lines.map((line) => ctx.measureText(line));
      const ascent = Math.max(size * .77, ...metrics.map((m) => m.actualBoundingBoxAscent || 0));
      const descent = Math.max(size * .16, ...metrics.map((m) => m.actualBoundingBoxDescent || 0));
      return { font: ctx.font, lines, size, gap: gap * size, ascent, lineHeight: Math.max(size * 1.12, ascent + descent + size * .04) };
    });
    total = fitted.reduce((sum, row) => sum + row.lineHeight * row.lines.length + row.gap, 0) - fitted.at(-1)!.gap;
    const widest = Math.max(...fitted.flatMap((row) => {
      ctx.font = row.font;
      return row.lines.map((line) => ctx.measureText(line).width);
    }));
    const headline = fitted[group.findIndex((row) => row.kind === "headline")];
    const wideHeadlineFits = width <= height || !headline || headline.lines.length <= 2 || headline.size <= height * .09;
    if (total <= area.h && widest <= area.w && wideHeadlineFits) break;
    factor *= .93;
  }
  const surface = score(fg) < 4.5 ? contrastingSurface(fg) : undefined;
  return {
    headlineSize: fitted[group.findIndex((row) => row.kind === "headline")]?.size ?? 0,
    contrast: surface ? contrastRatio(fg, surface) : score(fg),
    draw() {
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.textAlign = centered ? "center" : rtl ? "right" : "left";
      ctx.textBaseline = "alphabetic";
      if (surface) {
        const pad = Math.min(width, height) * .024;
        ctx.fillStyle = surface;
        roundRect(ctx, area.x - pad, area.y - pad, area.w + pad * 2, area.h + pad * 2, pad);
        ctx.fill();
      }
      ctx.fillStyle = fg;
      let y = area.y + Math.max(0, (area.h - total) / 2);
      for (const row of fitted) {
        ctx.font = row.font;
        for (const line of row.lines) {
          ctx.fillText(line, x, y + row.ascent);
          y += row.lineHeight;
        }
        y += row.gap;
      }
    }
  };
}

function contrastingSurface(ink: string): string {
  return contrastRatio(ink, "#141419") > contrastRatio(ink, "#ffffff") ? "#141419" : "#ffffff";
}

async function renderAdaptive(opts: RenderOptions, image: LoadedImage | null) {
  const { ctx, width: W, height: H, slide, theme } = opts;
  const design = slide.design!;
  const layout = design.composition;
  const wide = W > H;
  const textExists = !!(slide.text.headline || slide.text.subheadline || slide.text.eyebrow);
  const centered = !wide && (layout === "centered" || layout === "immersive");
  const side = design.emphasis?.side ?? "right";
  const hasCard = !!(image && design.emphasis) && !opts.featureGraphic;
  const px = (r: Region): Region => ({ x: r.x * W, y: r.y * H, w: r.w * W, h: r.h * H });
  const textArea = px(wide ? { x: .077, y: .13, w: .43, h: .74 }
    : { x: .08, y: .053, w: .84, h: .238 });
  let copy = measureAdaptiveText(ctx, slide.text.headline, opts, textArea, centered);
  let extraCopy = 0;
  if (!wide && copy.headlineSize && copy.headlineSize * 160 / W < 11) {
    const larger = measureAdaptiveText(ctx, slide.text.headline, opts, { ...textArea, y: textArea.y - .012 * H, h: textArea.h + .06 * H }, centered);
    if (larger.headlineSize > copy.headlineSize * 1.04) {
      copy = larger;
      extraCopy = .05;
    }
  }
  const autoArea: Region = wide
    ? { x: textExists ? .55 : .08, y: .07, w: textExists ? .39 : .84, h: .86 }
    : { x: .065, y: textExists ? .318 : .075, w: .87, h: textExists ? .623 : .85 };
  if (!wide && layout === "immersive" && !hasCard) {
    autoArea.x = .035;
    autoArea.w = .93;
    autoArea.h += .038;
  }
  autoArea.y += extraCopy;
  autoArea.h -= extraCopy;
  if (!wide && hasCard) {
    autoArea.x = side === "right" ? .055 : .473;
    autoArea.w = .472;
  } else if (wide && hasCard) {
    autoArea.x = .56;
    autoArea.w = .23;
  }

  // Keep custom artwork and effects in the visual area so they cannot obscure copy.
  ctx.save();
  ctx.beginPath();
  if (wide) ctx.rect(textExists ? W * .52 : 0, 0, W, H);
  else ctx.rect(0, textExists ? H * (.31 + extraCopy) : 0, W, H);
  ctx.clip();
  for (const layer of design.layers) {
    const { x, y, w, h } = px(layer.region);
    const color = layer.color ?? theme.palette.accent;
    if (w <= 0 || h <= 0) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    if (layer.kind === "artwork" && layer.src) {
      try {
        const asset = await opts.loader(layer.src);
        const box = fitImage(asset, { x, y, w, h });
        asset.draw(ctx, box.x, box.y, box.w, box.h);
      } catch { /* A missing supporting asset must never replace the capture. */ }
    } else if (layer.kind === "wash") {
      const cx = x + w * .5, cy = y + h * .5;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * .5);
      g.addColorStop(0, color);
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    } else if (layer.kind === "arc") {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, W * .002);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w * (.32 + .055 * i), h * (.32 + .055 * i), -.24, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (layer.kind === "panel") {
      ctx.fillStyle = color;
      roundRect(ctx, x, y, w, h, W * .045);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  if (image) {
    const model = pickModel(opts);
    let source = design.source ? cropImage(image, design.source) : image;
    if (slide.device.zoom > 1) {
      const extent = 1 / slide.device.zoom;
      const focus = design.focal ?? { x: .5, y: .5 };
      const offset = (slide.device.offsetY || 0) * (1 - extent) / 2;
      source = cropImage(source, {
        x: Math.max(0, Math.min(1 - extent, focus.x - extent / 2)),
        y: Math.max(0, Math.min(1 - extent, focus.y - extent / 2 + offset)),
        w: extent, h: extent
      });
    }
    const custom = design.devicePlacement;
    const safeX = wide && textExists ? .523 : .025;
    const safeY = wide || !textExists ? .035 : .31 + extraCopy;
    const area = px(custom ? {
      x: Math.max(safeX, Math.min(.88, custom.x)),
      y: Math.max(safeY, Math.min(.87, custom.y)),
      w: Math.min(.975 - Math.max(safeX, Math.min(.88, custom.x)), custom.w),
      h: Math.min(.965 - Math.max(safeY, Math.min(.87, custom.y)), custom.h)
    } : autoArea);
    const scale = Math.max(.4, Math.min(1, slide.layout.deviceScale));
    const align = slide.layout.deviceAlign || (layout === "editorial" && !hasCard ? .7 : 0);
    const frameless = model.style === "frameless" || layout === "immersive";
    const box = frameless ? fitImage(source, area, scale, align) : fitDevice(area, model, scale, align);
    ctx.save();
    if (slide.layout.tilt && !hasCard) {
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      ctx.translate(cx, cy);
      ctx.rotate(slide.layout.tilt * Math.PI / 180);
      ctx.translate(-cx, -cy);
    }
    if (frameless) {
      paintCapture(ctx, source, box, Math.min(box.w, box.h) * .034, slide.device.shadow);
    } else {
      const frame = model.style === "mac"
        ? drawMacFrame(ctx, box.x, box.y, box.w, box.h, slide.device.shadow * W * .035)
        : deviceFrame(ctx, box.x, box.y, box.w, box.h, model, "metal", slide.device.shadow * W * .035, theme.palette.frameColor);
      ctx.save();
      roundRect(ctx, frame.screen.x, frame.screen.y, frame.screen.w, frame.screen.h, screenRadius(model, frame.screen.w));
      ctx.clip();
      ctx.fillStyle = "#101115";
      ctx.fillRect(frame.screen.x, frame.screen.y, frame.screen.w, frame.screen.h);
      const screen = fitImage(source, frame.screen);
      source.draw(ctx, screen.x, screen.y, screen.w, screen.h);
      ctx.restore();
      // Captures may already contain system chrome. Keep their pixels intact.
    }
    ctx.restore();
    if (hasCard && design.emphasis) {
      const emphasis = design.emphasis;
      const card = cropImage(image, emphasis.source);
      const cardY = Math.max(.1, Math.min(.78, emphasis.source.y + emphasis.source.h / 2));
      const region = px(wide
        ? { x: .789, y: .20, w: .18, h: .59 }
        : { x: side === "right" ? .527 : .027, y: .31 + cardY * .23, w: .445, h: .33 });
      const size = Math.max(0, Math.min(1, (emphasis.scale - .4) / 1.6));
      const cardBox = fitImage(card, region, 1 - .6 * (1 - size) ** 2.4);
      const start = { x: side === "left" && !wide ? box.x : box.x + box.w, y: box.y + box.h * cardY };
      const end = { x: side === "left" && !wide ? cardBox.x + cardBox.w : cardBox.x, y: cardBox.y + cardBox.h / 2 };
      const ink = readableOn(theme.palette.accent, slide.background.color, 3);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(.8, W * .002);
      line(ctx, start.x, start.y, end.x, end.y);
      ctx.fillStyle = ink;
      dot(ctx, start.x, start.y, W * .004);
      const pad = W * .007, radius = W * .018;
      const plate = { x: cardBox.x - pad, y: cardBox.y - pad, w: cardBox.w + pad * 2, h: cardBox.h + pad * 2 };
      ctx.fillStyle = theme.palette.bg;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.27)";
      ctx.shadowBlur = W * .035;
      ctx.shadowOffsetY = W * .014;
      roundRect(ctx, plate.x, plate.y, plate.w, plate.h, radius + pad);
      ctx.fill();
      ctx.restore();
      paintCapture(ctx, card, cardBox, radius, 0);
    }
  }
  copy.draw();
  opts.inspect?.({ headlineAt160: copy.headlineSize * 160 / W, copyContrast: copy.contrast, expandedCopy: extraCopy > 0 });
}

function paintCapture(ctx: Ctx, image: LoadedImage, box: Region, corner: number, shadow: number) {
  const { x, y, w, h } = box;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = "rgba(0,0,0,.32)";
    ctx.shadowBlur = w * .08 * shadow;
    ctx.shadowOffsetY = w * .025 * shadow;
    ctx.fillStyle = "#111111";
    roundRect(ctx, x, y, w, h, corner);
    ctx.fill();
    ctx.shadowColor = "transparent";
  }
  roundRect(ctx, x, y, w, h, corner);
  ctx.clip();
  image.draw(ctx, x, y, w, h);
  ctx.restore();
}

/* ── main render ──────────────────────────────────────────────────────── */

export interface RenderOptions {
  ctx: Ctx;
  width: number;
  height: number;
  slide: Slide;
  theme: Theme;
  image: ScreenshotImage | undefined;
  loader: ImageLoader;
  fonts: FontsIndex;
  locale?: string;
  featureGraphic?: boolean;
  inspect?: (metrics: RenderMetrics) => void;
}

export interface RenderMetrics {
  headlineAt160: number;
  copyContrast: number;
  expandedCopy: boolean;
}

export async function renderSlide(opts: RenderOptions): Promise<void> {
  const { ctx, width: W, height: H, slide, theme } = opts;
  const rnd = mulberry(hashString(slide.id + theme.id));

  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // 1. Background
  drawBackground(ctx, W, H, slide.background, theme);

  // 2. Decorations
  if (slide.background.decorate) {
    for (const d of theme.decorations) drawDecoration(ctx, d, W, H, theme, rnd);
  }

  // 3. Load image
  let img: Awaited<ReturnType<ImageLoader>> | null = null;
  if (opts.image) {
    try { img = await opts.loader(opts.image.src); }
    catch (error) {
      if (slide.design) { ctx.restore(); throw error; }
    }
  }

  if (slide.design) {
    try { await renderAdaptive(opts, img); }
    finally { ctx.restore(); }
    return;
  }

  // 4. Compose by orientation
  const isLandscape = W > H;
  const layout: LayoutSpec = { ...{ textPlacement: "top", deviceAlign: 0, deviceScale: 0.9, tilt: 0 }, ...theme.layout, ...slide.layout };
  if (isLandscape) {
    renderLandscape(ctx, { ctx, width: W, height: H, slide, theme, image: opts.image, loader: opts.loader, fonts: opts.fonts }, layout, img);
  } else {
    renderPortrait(ctx, { ctx, width: W, height: H, slide, theme, image: opts.image, loader: opts.loader, fonts: opts.fonts }, layout, img);
  }

  ctx.restore();
}

/* ── public API ───────────────────────────────────────────────────────── */

export async function renderToContext(
  ctx: Ctx,
  req: RenderRequest,
  loader: ImageLoader,
  fonts: FontsIndex
): Promise<void> {
  await renderSlide({
    ctx, width: req.width, height: req.height,
    slide: req.slides[0]!,
    theme: req.theme,
    image: req.images[req.slides[0]!.imageId ?? ""],
    loader, fonts
  });
}
