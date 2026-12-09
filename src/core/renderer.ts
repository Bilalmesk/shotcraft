/**
 * ShotCraft renderer — isomorphic canvas engine.
 *
 * Works with any Canvas2D context: browser, @napi-rs/canvas (Node), skia-canvas.
 * No DOM APIs are touched here. Fonts are loaded by the host before render.
 */

import type {
  Slide, Theme, ScreenshotImage, RenderRequest, LayoutSpec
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

/* ── deterministic pseudo-random (stable exports across runs) ────────── */

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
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

/** Browser image loader using the DOM Image API. */
export function browserImageLoader(): ImageLoader {
  const cache = new Map<string, HTMLImageElement>();
  return async (src) => {
    let img = cache.get(src);
    if (!img) {
      img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((res, rej) => {
        img!.onload = () => res();
        img!.onerror = () => rej(new Error(`Image failed to load: ${src}`));
        img!.src = src;
      });
      cache.set(src, img);
    }
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, x, y, w, h) => ctx.drawImage(img!, x, y, w, h)
    };
  };
}

/* ── decorations ─────────────────────────────────────────────────────── */

function drawDecoration(ctx: Ctx, kind: string, w: number, h: number, theme: Theme, rnd: () => number) {
  const p = theme.palette;
  switch (kind) {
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
      // Retro perspective floor grid
      const horizon = h * 0.62;
      ctx.strokeStyle = rgba(p.accent, 0.35);
      ctx.lineWidth = w * 0.0012;
      const cx = w / 2;
      for (let i = -8; i <= 8; i++) {
        line(ctx, cx + i * w * 0.05, horizon, cx + i * w * 0.5, h);
      }
      let y = horizon;
      let dy = h * 0.004;
      while (y < h) { line(ctx, 0, y, w, y); y += dy; dy *= 1.35; }
      break;
    }
    case "sun-grid": {
      // Big retro sun
      const cx = w * 0.5, cy = h * 0.42, r = w * 0.30;
      const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
      g.addColorStop(0, rgba(p.accent, 0.9));
      g.addColorStop(1, rgba(p.decor ?? p.bg2, 0.9));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      // Sun slats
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
      // Vignette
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
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y + (rnd() - 0.5) * h * 0.02);
        ctx.stroke();
      }
      break;
    }
    case "rays": {
      const cx = w * 0.5, cy = h * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const ang = Math.PI / 2 + (i - 3) * 0.22;
        ctx.fillStyle = rgba(p.accent, 0.05);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang - 0.08) * h, cy + Math.sin(ang - 0.08) * h);
        ctx.lineTo(cx + Math.cos(ang + 0.08) * h, cy + Math.sin(ang + 0.08) * h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case "bubbles": {
      for (let i = 0; i < 18; i++) {
        const r = w * (0.004 + rnd() * 0.012);
        ctx.strokeStyle = rgba(p.fg, 0.10);
        ctx.lineWidth = w * 0.0012;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "noise": {
      // Procedural grain, subtle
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
        ctx.translate(x, y);
        ctx.rotate(rnd() * Math.PI);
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
        blobPath(ctx, bx, by, br, rnd);
        ctx.fill();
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
      ctx.beginPath();
      ctx.arc(w * 0.85, h * 0.14, w * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "diagonal-cut": {
      ctx.fillStyle = rgba(p.decor ?? p.bg2, 0.5);
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w, h * 0.3);
      ctx.lineTo(w * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "aurora-ribbon": {
      for (let i = 0; i < 4; i++) {
        const grad = ctx.createLinearGradient(0, h * (0.2 + i * 0.12), w, h * (0.35 + i * 0.12));
        grad.addColorStop(0, rgba(p.accent, 0));
        grad.addColorStop(0.5, rgba(i % 2 ? p.accent : p.decor ?? p.accent, 0.16));
        grad.addColorStop(1, rgba(p.accent, 0));
        ctx.fillStyle = grad;
        ribbonPath(ctx, w, h, i, rnd);
        ctx.fill();
      }
      break;
    }
    case "riso-print": {
      // Two misregistered color plates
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
        // leaves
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
        blobPath(ctx, x, y, r, rnd);
        ctx.fill();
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

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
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

/* ── device frame drawing ─────────────────────────────────────────────── */

interface Frame {
  outer: { x: number; y: number; w: number; h: number };
  screen: { x: number; y: number; w: number; h: number };
  model: DeviceModel;
}

/** Filled pill / circle helpers used for island, lens, earpiece, buttons. */
function pill(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, Math.min(w, h) / 2);
  ctx.fill();
}
function circle(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw one physical device body (distinct silhouette per model). */
function deviceFrame(ctx: Ctx, x: number, y: number, w: number, h: number, model: DeviceModel, shadow: number): Frame {
  const bezel = w * model.bezel;
  const sx = x + bezel, sy = y + bezel;
  const sw = w - bezel * 2, sh = h - bezel * 2;
  const corner = sw * model.corner;

  // Outer drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = shadow * 1.2;
  ctx.shadowOffsetY = shadow * 0.3;
  ctx.fillStyle = model.bodyColor;
  roundRect(ctx, x, y, w, h, corner);
  ctx.fill();
  ctx.restore();

  // Subtle bezel ring inside the body
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = Math.max(1, w * 0.0015);
  roundRect(ctx, x + w * 0.003, y + w * 0.003, w - w * 0.006, h - w * 0.006, corner * 0.95);
  ctx.stroke();

  // Side buttons (iPhone: mute + 2 volume left, power right; iPad: volume + power)
  if (model.sideButtons) {
    const bw = w * 0.012;
    const bx = model.bodyColor === "#242424" ? x - bw : x - bw * 0.9;
    // Left stack (mute / volume)
    pill(ctx, bx, y + h * 0.195, bw, h * 0.038, "rgba(0,0,0,0.35)");
    pill(ctx, bx, y + h * 0.265, bw, h * 0.075, "rgba(0,0,0,0.35)");
    pill(ctx, bx, y + h * 0.365, bw, h * 0.072, "rgba(0,0,0,0.35)");
    // Right power button (longer)
    pill(ctx, x + w - bw * 1.05, y + h * 0.30, bw * 1.15, h * 0.115, "rgba(0,0,0,0.35)");
  }

  return { outer: { x, y, w, h }, screen: { x: sx, y: sy, w: sw, h: sh }, model };
}

function drawScreenContent(
  ctx: Ctx,
  frame: Frame,
  img: { width: number; height: number; draw: (ctx: Ctx, x: number, y: number, w: number, h: number) => void } | null,
  zoom: number,
  offsetY: number
) {  const { x, y, w, h } = frame.screen;
  const model = frame.model;
  const corner = w * model.corner;

  ctx.save();
  roundRect(ctx, x, y, w, h, corner);
  ctx.clip();
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(x, y, w, h);

  if (img) {
    const scale = Math.max(w / img.width, h / img.height) * zoom;
    const dw = img.width * scale, dh = img.height * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2 + offsetY * (dh - h) / 2;
    img.draw(ctx, dx, dy, dw, dh);
  }
  ctx.restore();
}

/** Draw the top-of-screen cutout: Dynamic Island / punch-hole / classic notch. */
function drawNotch(ctx: Ctx, frame: Frame, _theme?: Theme) {
  const { x, y, w, h } = frame.screen;
  const m = frame.model;

  if (m.notch === "dynamic-island") {
    // Earpiece speaker slit above the island
    const ew = w * m.earpieceW, eh = w * m.earpieceH;
    pill(ctx, x + w / 2 - ew / 2, y + h * m.islandTop - h * 0.018, ew, eh, "#000");

    // Dynamic Island pill
    const iw = w * m.islandW, ih = w * m.islandH;
    const ix = x + w / 2 - iw / 2, iy = y + h * m.islandTop;
    pill(ctx, ix, iy, iw, ih, "#000");

    // Camera / Face-ID lens dot (right side of island, ~85% across, ~50% down)
    circle(ctx, ix + iw * 0.845, iy + ih * 0.5, iw * 0.085, "#111");

    // Proximity / sensor dots (left side of island)
    circle(ctx, ix + iw * 0.16, iy + ih * 0.5, iw * 0.04, "#0a0a0a");
    circle(ctx, ix + iw * 0.22, iy + ih * 0.62, iw * 0.03, "#0a0a0a");
  } else if (m.notch === "punch-hole") {
    // Centered punch-hole camera at top
    const r = w * 0.018;
    circle(ctx, x + w / 2, y + h * 0.022 + r, r, "#000");
  } else if (m.notch === "notch") {
    // Classic Face ID notch (iPhone 16 / Face ID era): wide top cutout
    const nw = w * 0.36, nh = h * 0.055;
    const cx = x + w / 2 - nw / 2, cy = y;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.moveTo(cx, cy + nh);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + nw, cy);
    ctx.lineTo(cx + nw, cy + nh);
    // rounded bottom corners of notch
    ctx.arcTo(cx + nw * 0.72, cy + nh, cx + w / 2, cy + nh + nh * 0.35, nw * 0.18);
    ctx.arcTo(cx + w / 2 * 0.28, cy + nh, cx, cy + nh, nw * 0.18);
    ctx.closePath();
    ctx.fill();
    // Earpiece inside notch
    const ew = w * m.earpieceW, eh = w * m.earpieceH;
    pill(ctx, x + w / 2 - ew / 2, cy + nh * 0.22, ew, eh, "#000");
  }

  // Home indicator pill at bottom (iOS gesture bar / Android nav pill)
  if (m.homeIndicator && m.platform === "ios") {
    const hw = w * 0.28, hh = h * 0.009;
    pill(ctx, x + w / 2 - hw / 2, y + h - h * 0.034, hw, hh, "#444");
  } else if (m.homeIndicator && m.platform === "android") {
    const hw = w * 0.16, hh = h * 0.006;
    pill(ctx, x + w / 2 - hw / 2, y + h - h * 0.026, hw, hh, "#333");
  }
}

function drawMacFrame(ctx: Ctx, x: number, y: number, w: number, h: number, _theme: Theme, shadow: number): Frame {
  // Screen body (dark space gray)
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = shadow;
  ctx.shadowOffsetY = shadow * 0.3;
  ctx.fillStyle = "#1a1a1c";
  roundRect(ctx, x, y, w, h * 0.90, w * 0.012);
  ctx.fill();
  ctx.restore();

  const screen = { x: x + w * 0.012, y: y + h * 0.012, w: w - w * 0.024, h: h * 0.86 - h * 0.012 };

  // Base / keyboard deck
  ctx.fillStyle = "#c8c9ce";
  roundRect(ctx, x - w * 0.03, y + h * 0.90, w * 1.06, h * 0.035, w * 0.008);
  ctx.fill();

  // MacBook notch at top center of screen
  const nw = w * 0.12, nh = h * 0.024;
  const cx = x + w / 2 - nw / 2;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.moveTo(cx, screen.y + nh);
  ctx.lineTo(cx, screen.y);
  ctx.lineTo(cx + nw, screen.y);
  ctx.lineTo(cx + nw, screen.y + nh);
  ctx.arcTo(cx + nw * 0.6, screen.y + nh, cx + w / 2, screen.y + nh + nh * 0.3, nw * 0.12);
  ctx.arcTo(cx + nw * 0.4, screen.y + nh, cx, screen.y + nh, nw * 0.12);
  ctx.closePath();
  ctx.fill();

  return { outer: { x, y, w, h }, screen, model: getDevice("macbook") };
}

/* ── text layout ──────────────────────────────────────────────────────── */

interface TextBlock {
  eyebrow?: string;
  headline: string;
  subheadline?: string;
}

function drawText(
  ctx: Ctx,
  text: TextBlock,
  region: { x: number; y: number; w: number; h: number },
  theme: Theme,
  fonts: FontsIndex,
  align: "left" | "center"
) {
  const p = theme.palette;
  const dt = theme.defaultText;
  const W = region.w;
  const sizes = {
    headline: W * 0.085,
    sub: W * 0.034,
    eyebrow: W * 0.022
  };
  const alignX = align === "center" ? region.x + W / 2 : region.x;
  ctx.textAlign = align === "center" ? "center" : "left";
  ctx.textBaseline = "top";

  let y = region.y;

  // Eyebrow
  if (text.eyebrow) {
    ctx.fillStyle = p.accent;
    ctx.font = fonts.get(dt.eyebrow.font, dt.eyebrow.weight, sizes.eyebrow);
    const es = text.eyebrow.toUpperCase();
    letterSpacingText(ctx, es, dt.eyebrow.letterSpacing, alignX, y, align);
    y += sizes.eyebrow * 1.9;
  }

  // Headline — wrap to fit
  ctx.fillStyle = p.fg;
  ctx.font = fonts.get(dt.headline.font, dt.headline.weight, sizes.headline);
  const hl = dt.headline.case === "upper" ? text.headline.toUpperCase() : text.headline;
  const lines = wrapText(ctx, hl, W);
  for (const ln of lines) {
    letterSpacingText(ctx, ln, dt.headline.letterSpacing, alignX, y, align);
    y += sizes.headline * 1.14;
  }
  y += sizes.headline * 0.14;

  // Subheadline
  if (text.subheadline) {
    ctx.fillStyle = p.fgMuted;
    ctx.font = fonts.get(dt.subheadline.font, dt.subheadline.weight, sizes.sub);
    for (const ln of wrapText(ctx, text.subheadline, W)) {
      letterSpacingText(ctx, ln, dt.subheadline.letterSpacing, alignX, y, align);
      y += sizes.sub * 1.4;
    }
  }
}

function wrapText(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const attempt = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(attempt).width > maxWidth && cur) {
      lines.push(cur);
      cur = word;
    } else cur = attempt;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

/** Manual letter spacing — canvas has none natively. */
function letterSpacingText(ctx: Ctx, text: string, spacing: number, x: number, y: number, align: "left" | "center") {
  if (!spacing) {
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

function parseFontSizePx(font: string): number {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? parseFloat(m[1]!) : 16;
}

function measureSpaced(ctx: Ctx, text: string, gap: number): number {
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + gap;
  return w;
}

function defaultLayout(): LayoutSpec {
  return { textPlacement: "top", deviceAlign: 0, deviceScale: 0.9, tilt: 0 };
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

  // 3. Image
  let img: Awaited<ReturnType<ImageLoader>> | null = null;
  if (opts.image) {
    try { img = await opts.loader(opts.image.src); } catch { img = null; }
  }

  const layout: LayoutSpec = { ...defaultLayout(), ...theme.layout, ...slide.layout };

  // 4. Layout compose
  const isLandscape = W > H;
  if (isLandscape) {
    renderLandscape(ctx, opts, layout, img);
  } else {
    renderPortrait(ctx, opts, layout, img);
  }

  ctx.restore();
}

function drawBackground(ctx: Ctx, W: number, H: number, bg: Slide["background"], _theme: Theme) {
  if (bg.kind === "solid" || !bg.color2) {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const ang = ((bg.angle ?? 160) * Math.PI) / 180;
  const g = ctx.createLinearGradient(
    0, 0,
    Math.cos(ang) * W, Math.sin(ang) * H
  );
  g.addColorStop(0, bg.color);
  g.addColorStop(1, bg.color2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function renderPortrait(
  ctx: Ctx,
  opts: RenderOptions,
  layout: LayoutSpec,
  img: Awaited<ReturnType<ImageLoader>> | null
) {
  const { width: W, height: H, slide, theme } = opts;
  const fonts = opts.fonts;
  const model = pickModel(opts);
  const pad = W * 0.07;
  const textFrac = 0.34;
  const textTop = slide.text.headline || slide.text.subheadline || slide.text.eyebrow;

  const placement = layout.textPlacement;

  if (placement === "center-overlay" || placement === "behind") {
    // Device fills the frame, text overlays or sits behind
    drawDevice(ctx, opts, model, pad, pad, W - pad * 2, H - pad * 2, img, layout, "center");
    if (textTop) {
      // Overlay text at top with scrim
      const scrimH = H * 0.30;
      const g = ctx.createLinearGradient(0, 0, 0, scrimH);
      g.addColorStop(0, rgba(isDark(theme.palette.bg) ? "#000000" : "#FFFFFF", 0.55));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, scrimH);
      drawText(ctx, slide.text, { x: pad, y: pad, w: W - pad * 2, h: scrimH - pad }, theme, fonts, "left");
    }
    return;
  }

  // Standard: text block then device
  const textRegion = { x: pad, y: pad, w: W - pad * 2, h: H * textFrac };
  const deviceArea = { x: pad, y: pad + H * (textFrac + 0.02), w: W - pad * 2, h: H - pad * 2 - H * (textFrac + 0.02) };

  if (placement === "bottom") {
    const devArea = { x: pad, y: pad, w: W - pad * 2, h: H * (1 - textFrac - 0.06) };
    drawDevice(ctx, opts, model, devArea.x, devArea.y, devArea.w, devArea.h, img, layout, "top");
    drawText(ctx, slide.text, { x: pad, y: devArea.y + devArea.h + H * 0.03, w: W - pad * 2, h: H * textFrac * 0.8 }, theme, fonts, alignFor(layout));
    return;
  }

  drawText(ctx, slide.text, textRegion, theme, fonts, alignFor(layout));
  drawDevice(ctx, opts, model, deviceArea.x, deviceArea.y, deviceArea.w, deviceArea.h, img, layout, "bottom");
}

function renderLandscape(
  ctx: Ctx,
  opts: RenderOptions,
  layout: LayoutSpec,
  img: Awaited<ReturnType<ImageLoader>> | null
) {
  const { width: W, height: H, slide, theme } = opts;
  const fonts = opts.fonts;
  const model = pickModel(opts);
  const pad = H * 0.07;

  const half = W * 0.46;
  const textCol = { x: pad, y: pad, w: half - pad * 1.5, h: H - pad * 2 };

  if (layout.textPlacement === "right" || (layout.textPlacement === "top" && W > H * 1.2)) {
    // Text left, device right (landscape default)
    drawText(ctx, slide.text, textCol, theme, fonts, "left");
    const deviceArea = { x: W * 0.52, y: pad, w: W * 0.44, h: H - pad * 2 };
    drawDevice(ctx, opts, model, deviceArea.x, deviceArea.y, deviceArea.w, deviceArea.h, img, layout, "left");
    return;
  }
  if (layout.textPlacement === "left") {
    const deviceArea = { x: pad, y: pad, w: W * 0.44, h: H - pad * 2 };
    drawDevice(ctx, opts, model, deviceArea.x, deviceArea.y, deviceArea.w, deviceArea.h, img, layout, "right");
    drawText(ctx, slide.text, { x: W * 0.52, y: pad, w: half - pad, h: H - pad * 2 }, theme, fonts, "left");
    return;
  }
  // fallback: text top
  drawText(ctx, slide.text, { x: pad, y: pad, w: W - pad * 2, h: H * 0.3 }, theme, fonts, "left");
  drawDevice(ctx, opts, model, pad, H * 0.34, W - pad * 2, H * 0.62, img, layout, "top");
}

function alignFor(layout: LayoutSpec): "left" | "center" {
  return layout.deviceAlign < -0.3 ? "left" : "center";
}

function pickModel(opts: RenderOptions): DeviceModel {
  const deviceStyle = opts.slide.device.style;
  const byStyle: Record<string, string> = {
    iphone: "iphone-16-pro",
    android: "pixel-9",
    ipad: "ipad-pro-13",
    mac: "macbook",
    frameless: "iphone-16-pro"
  };
  return getDevice(byStyle[deviceStyle] ?? "iphone-16-pro");
}

function drawDevice(
  ctx: Ctx,
  opts: RenderOptions,
  model: DeviceModel,
  x: number, y: number, w: number, h: number,
  img: Awaited<ReturnType<ImageLoader>> | null,
  layout: LayoutSpec,
  anchor: string
) {
  if (!img) {
    // Placeholder device
    ctx.fillStyle = rgba(opts.theme.palette.fg, 0.08);
    roundRect(ctx, x, y, w, h, w * 0.08);
    ctx.fill();
    return;
  }
  // Scale device to fit and apply deviceScale
  const scale = layout.deviceScale;
  let dw = w * scale, dh = h * scale;
  // Preserve aspect
  const targetAspect = model.aspect;
  if (dw / dh > targetAspect) { dw = dh * targetAspect; } else { dh = dw / targetAspect; }

  let dx = x + (w - dw) / 2;
  let dy = y + (h - dh) / 2;
  if (anchor === "top") dy = y;
  if (anchor === "bottom") dy = y + h - dh;

  // Align
  dx += layout.deviceAlign * w * 0.35;

  ctx.save();
  if (layout.tilt) {
    const cx = dx + dw / 2, cy = dy + dh / 2;
    ctx.translate(cx, cy);
    ctx.rotate((layout.tilt * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (model.style === "mac") {
    const f = drawMacFrame(ctx, dx, dy, dw, dh, opts.theme, (dw / 1000) * model.shadowPx);
    drawScreenContent(ctx, f, img, opts.slide.device.zoom, opts.slide.device.offsetY);
  } else if (model.style === "frameless") {
    ctx.save();
    roundRect(ctx, dx, dy, dw, dh, dw * 0.06);
    ctx.clip();
    drawScreenContent(ctx, { outer: { x: dx, y: dy, w: dw, h: dh }, screen: { x: dx, y: dy, w: dw, h: dh }, model }, img, opts.slide.device.zoom, opts.slide.device.offsetY);
    ctx.restore();
  } else {
    const f = deviceFrame(ctx, dx, dy, dw, dh, model, (dw / 1000) * model.shadowPx);
    drawScreenContent(ctx, f, img, opts.slide.device.zoom, opts.slide.device.offsetY);
    drawNotch(ctx, f, opts.theme);
  }
  ctx.restore();
}

/* ── public API ───────────────────────────────────────────────────────── */

/** Render a full request to a context (used by web + MCP + CLI). */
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
