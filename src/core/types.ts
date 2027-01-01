/**
 * ShotCraft — shared type system.
 * One contract for the web app, the MCP server, and the CLI.
 */

export type Platform = "ios" | "android" | "mac" | "tv";
export type Orientation = "portrait" | "landscape";

/** A single app screen uploaded by the user. */
export interface ScreenshotImage {
  /** Opaque identifier. */
  id: string;
  /** Display name. */
  name: string;
  /** data: URL or file path — anything the canvas can consume. */
  src: string;
  width: number;
  height: number;
  /** Reduced local copy used only in Studio previews. */
  previewSrc?: string;
  example?: boolean;
}

/** Slide-level text content. */
export interface SlideText {
  /** Large attention line ("Track every train, live"). */
  headline: string;
  /** Supporting line under the headline. */
  subheadline?: string;
  /** Small label above the headline ("FEATURED IN"). */
  eyebrow?: string;
}

export type BackgroundKind = "solid" | "gradient" | "mesh" | "auto";

export interface BackgroundSpec {
  kind: BackgroundKind;
  /** Hex color; meaning depends on kind (solid base / gradient start). */
  color: string;
  /** Gradient end color. */
  color2?: string;
  /** Gradient angle in degrees. */
  angle?: number;
  /** Theme-defined decoration when true. */
  decorate: boolean;
}

export type DeviceStyle =
  | "iphone"       // Dynamic Island, flat bezel
  | "android"      // punch-hole camera
  | "ipad"
  | "mac"
  | "frameless";   // no device chrome, rounded corners only

export interface DeviceSpec {
  style: DeviceStyle;
  /** Optional exact model id from the device catalog (e.g. "iphone-16-pro-max"). */
  model?: string;
  /** 0..2, screen glow/shadow intensity. */
  shadow: number;
  /** Screenshot zoom inside the device (1 = fit). */
  zoom: number;
  /** 0..1 vertical pan of the screenshot content. */
  offsetY: number;
}

export interface LayoutSpec {
  /** Text placement relative to the device. */
  textPlacement: "top" | "bottom" | "left" | "right" | "center-overlay" | "behind";
  /** Device horizontal alignment: -1 (left) .. 1 (right). */
  deviceAlign: number;
  /** Device scale: 0.5..1.0 of available space. */
  deviceScale: number;
  /** Device tilt in degrees (perspective feel). */
  tilt: number;
  /** Composition mode: split | hero | editorial | store | overlay | minimal. */
  composition?: "split" | "hero" | "editorial" | "store" | "overlay" | "minimal";
}

export interface Slide {
  id: string;
  /** Reference to a ScreenshotImage.id, or empty for a text-only slide. */
  imageId?: string;
  text: SlideText;
  background: BackgroundSpec;
  device: DeviceSpec;
  layout: LayoutSpec;
  /** Adaptive composition data. Older projects continue using the theme renderer. */
  design?: SlideDesign;
}

/** Screenshot or canvas coordinates, expressed as fractions of width and height. */
export interface Region { x: number; y: number; w: number; h: number }

export interface BackgroundLayer {
  kind: "wash" | "panel" | "arc" | "artwork";
  region: Region;
  color?: string;
  opacity: number;
  /** Optional local supporting artwork. Never used as a replacement for the UI. */
  src?: string;
}

export type AdaptiveLayout = "centered" | "feature" | "immersive" | "editorial";

export interface SlideDirection {
  composition: AdaptiveLayout;
  source?: Region;
  focal?: { x: number; y: number };
  layers: BackgroundLayer[];
  emphasis?: { source: Region; side: "left" | "right"; scale: number };
  devicePlacement?: Region;
}

export interface SlideDesign extends SlideDirection {
  purpose: string;
  evidence?: string;
  /** User controls remain intact when running Auto Design again. */
  edited?: boolean;
  targets?: Record<string, Partial<SlideDirection> & { device?: Partial<DeviceSpec> }>;
}

export interface CreativeDirection {
  description?: string;
  audience?: string;
  iconId?: string;
  tone?: "auto" | "light" | "dark";
  firstBenefit?: string;
  locale: string;
  targets: string[];
  palette: ThemePalette;
  fonts: ThemeFonts;
  headlineWeight: number;
}

/** Design tokens for a theme — the only visual inputs the renderer needs. */
export interface ThemePalette {
  bg: string;
  bg2: string;
  fg: string;
  fgMuted: string;
  accent: string;
  onAccent: string;
  frameColor: string;
  /** Secondary decorative hue. */
  decor?: string;
}

export type ThemeVibe =
  | "minimal" | "bold" | "gradient" | "dark" | "playful"
  | "editorial" | "retro" | "corporate" | "pastel" | "neon";

export interface Theme {
  id: string;
  name: string;
  vibe: ThemeVibe;
  /** One-line picker description. */
  blurb: string;
  palette: ThemePalette;
  defaultText: ThemeTextRole;
  fonts: ThemeFonts;
  /** Layout defaults the theme recommends. */
  layout: Partial<LayoutSpec>;
  /** Background renderer decorations this theme wants (e.g. ["grid","glow"]). */
  decorations: string[];
  /** Suggested default background for slides using this theme. */
  background: BackgroundSpec;
  /** CSS/canvas font stacks for the picker preview. */
  previewGradient: string;
}

export interface ThemeTextRole {
  headline: { font: string; weight: number; letterSpacing: number; case: "none" | "upper" };
  subheadline: { font: string; weight: number; letterSpacing: number };
  eyebrow: { font: string; weight: number; letterSpacing: number; case: "none" | "upper" };
}

export interface ThemeFonts {
  headline: string;
  body: string;
  accent: string;
}

export interface ExportTarget {
  id: string;
  platform: Platform;
  label: string;
  width: number;
  height: number;
  orientation: Orientation;
  /** True when store submission requires this size. */
  required: boolean;
  note?: string;
}

export interface ProjectFile {
  schema: 1;
  name: string;
  themeId: string;
  slides: Slide[];
  images: ScreenshotImage[];
  createdAt: string;
  direction?: CreativeDirection;
}

export interface RenderRequest {
  /** Slide list. */
  slides: Slide[];
  /** Image lookup by id. */
  images: Record<string, ScreenshotImage>;
  theme: Theme;
  /** Canvas export width in px. */
  width: number;
  height: number;
  /** UI scale multiplier — 1 for crisp export. */
  scale?: number;
  /** Optional overrides applied on top of the theme. */
  overrides?: Partial<Slide>;
}
