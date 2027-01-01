import * as z from "zod/v4";
import { ADAPTIVE_LAYOUTS } from "./auto-design.js";
import { EXPORT_TARGETS } from "./specs.js";

const hex = z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
const fraction = z.number().min(0).max(1);
const region = z.object({ x: fraction, y: fraction, w: fraction.positive(), h: fraction.positive() })
  .describe("Normalized x, y, width and height, relative to the original capture or output as specified");
const artworkRegion = z.object({ x: z.number().min(-2).max(2), y: z.number().min(-2).max(2), w: z.number().positive().max(3), h: z.number().positive().max(3) });
export const targetId = z.string().refine((value) => EXPORT_TARGETS.some((t) => t.id === value), "Unknown store size");
export const deviceFields = z.object({
  style: z.enum(["iphone", "android", "ipad", "mac", "frameless"]),
  model: z.string().optional(),
  zoom: z.number().min(1).max(3),
  offsetY: z.number().min(-1).max(1),
  shadow: z.number().min(0).max(2)
});
export const layoutFields = z.object({
  composition: z.enum(["split", "hero", "editorial", "store", "overlay", "minimal"]).optional(),
  textPlacement: z.enum(["top", "bottom", "left", "right", "center-overlay", "behind"]),
  deviceAlign: z.number().min(-1).max(1),
  deviceScale: z.number().min(.4).max(1),
  tilt: z.number().min(-15).max(15)
});
export const backgroundFields = z.object({
  kind: z.enum(["solid", "gradient", "mesh", "auto"]),
  color: hex,
  color2: hex.optional(),
  angle: z.number().min(0).max(360).optional(),
  decorate: z.boolean()
});
const layer = z.object({
  kind: z.enum(["wash", "panel", "arc", "artwork"]),
  region: artworkRegion,
  color: hex.optional(),
  opacity: fraction,
  src: z.string().optional().describe("Local image path or encoded data URL")
});
const slideDirection = z.object({
  composition: z.enum(ADAPTIVE_LAYOUTS),
  source: region.optional().describe("Crop in original capture coordinates"),
  focal: z.object({ x: fraction, y: fraction }).optional().describe("Zoom focal point"),
  layers: z.array(layer).max(20),
  emphasis: z.object({ source: region, side: z.enum(["left", "right"]), scale: z.number().min(.4).max(2) }).optional(),
  devicePlacement: region.optional().describe("Device bounding area in output coordinates")
});
export const slideDesignSchema = slideDirection.extend({
  purpose: z.string(),
  evidence: z.string().optional(),
  edited: z.boolean().optional(),
  targets: z.record(targetId, slideDirection.partial().extend({ device: deviceFields.partial().optional() })).optional()
});
export const directionSchema = z.object({
  description: z.string().optional(),
  audience: z.string().optional(),
  iconId: z.string().optional(),
  tone: z.enum(["auto", "light", "dark"]).optional(),
  firstBenefit: z.string().optional(),
  locale: z.string().min(2).max(64),
  targets: z.array(targetId).max(20),
  palette: z.object({
    bg: hex, bg2: hex, fg: hex, fgMuted: hex, accent: hex, onAccent: hex, frameColor: hex, decor: hex.optional()
  }),
  fonts: z.object({ headline: z.string(), body: z.string(), accent: z.string() }),
  headlineWeight: z.number().min(100).max(900)
});
const screenshot = z.object({
  id: z.string(), name: z.string(), src: z.string(),
  width: z.number().int().nonnegative(), height: z.number().int().nonnegative(),
  previewSrc: z.string().optional(), example: z.boolean().optional()
});
export const projectSchema = z.object({
  schema: z.literal(1), name: z.string(), themeId: z.string(), createdAt: z.string(),
  direction: directionSchema.optional(),
  images: z.array(screenshot),
  slides: z.array(z.object({
    id: z.string(), imageId: z.string().optional(),
    text: z.object({ headline: z.string(), subheadline: z.string().optional(), eyebrow: z.string().optional() }),
    background: backgroundFields, layout: layoutFields, device: deviceFields, design: slideDesignSchema.optional()
  })).min(1)
});
export const evidenceSchema = z.object({
  imageId: z.string(),
  headline: z.string().optional(),
  subheadline: z.string().optional(),
  purpose: z.string().optional(),
  evidence: z.string().optional().describe("Visible UI text or supplied product facts that support this slide"),
  role: z.enum(["lead", "support", "brand", "exclude"]).optional(),
  region: region.optional().describe("Authentic screenshot region to lift into a floating card"),
  visual: z.enum(["photographic", "detailed", "quiet"]).optional()
});
