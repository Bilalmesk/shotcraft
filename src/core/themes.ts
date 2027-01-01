import type { Theme, ThemeVibe, ThemePalette } from "./types.js";

/**
 * ShotCraft theme catalog.
 *
 * Each theme is parametric: palette + typography + layout defaults +
 * decorations. The renderer composes them, so a theme is pure data —
 * no drawing code here.
 */

const T = (
  id: string,
  name: string,
  vibe: ThemeVibe,
  blurb: string,
  palette: ThemePalette,
  decorations: string[],
  layout: Partial<Theme["layout"]>,
  fonts: Theme["fonts"],
  headlineCase: "none" | "upper" = "none",
  background?: Partial<Theme["background"]>
): Theme => ({
  id,
  name,
  vibe,
  blurb,
  palette,
  decorations,
  layout,
  fonts,
  defaultText: {
    headline: { font: fonts.headline, weight: 700, letterSpacing: -0.02, case: headlineCase },
    subheadline: { font: fonts.body, weight: 400, letterSpacing: 0 },
    eyebrow: { font: fonts.accent, weight: 600, letterSpacing: 0.14, case: "upper" }
  },
  background: {
    kind: "gradient",
    color: palette.bg,
    color2: palette.bg2,
    angle: 160,
    decorate: true,
    ...background
  },
  previewGradient: `linear-gradient(135deg, ${palette.bg} 0%, ${palette.bg2} 100%)`
});

/* ────────────────────────────────────────────────────────────────────
 * MINIMAL / CLEAN
 * ──────────────────────────────────────────────────────────────────── */

const minimalLight = T(
  "aurora-clean",
  "Aurora Clean",
  "minimal",
  "Gallery-white space, ink text, hairline grid. For portfolios and pro tools.",
  { bg: "#FAFAF8", bg2: "#F1F2EE", fg: "#141414", fgMuted: "#6B6B66", accent: "#0F62FE", onAccent: "#FFFFFF", frameColor: "#1A1A1A", decor: "#E4E4DF" },
  ["grid-fine", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.92, deviceAlign: 0 },
  { headline: "Inter", body: "Inter", accent: "JetBrains Mono" }
);

const paper = T(
  "paper-edit",
  "Paper Edit",
  "minimal",
  "Warm off-white paper stock with editorial type. Reads like a magazine.",
  { bg: "#F7F3EC", bg2: "#EFE9DE", fg: "#26211B", fgMuted: "#7A7263", accent: "#B4552D", onAccent: "#FFF8F2", frameColor: "#26211B", decor: "#E2D9C8" },
  ["grid-fine", "corner-mark"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Playfair Display", body: "Inter", accent: "JetBrains Mono" }
);

const swiss = T(
  "swiss-grid",
  "Swiss Grid",
  "minimal",
  "International Typographic Style: grid-visible, red accent, Helvetica energy.",
  { bg: "#FFFFFF", bg2: "#F4F4F2", fg: "#111111", fgMuted: "#666666", accent: "#E4002B", onAccent: "#FFFFFF", frameColor: "#111111", decor: "#DDDDDD" },
  ["grid-bold", "crosshair"],
  { textPlacement: "left", deviceScale: 0.88, deviceAlign: 0.4 },
  { headline: "Inter", body: "Inter", accent: "Archivo Black" },
  "upper"
);

const japandi = T(
  "japandi-quiet",
  "Japandi Quiet",
  "minimal",
  "Quiet Japandi: warm greys, generous space, one moss accent.",
  { bg: "#EDEAE4", bg2: "#E3DFD6", fg: "#33302B", fgMuted: "#8C8779", accent: "#74876F", onAccent: "#FFFFFF", frameColor: "#33302B", decor: "#D6D1C4" },
  ["grid-fine"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Inter", body: "Inter", accent: "Inter" }
);

const blueprint = T(
  "blueprint",
  "Blueprint",
  "minimal",
  "Drafting-table blue with measurement marks. Great for dev tools.",
  { bg: "#0E2A47", bg2: "#12385C", fg: "#E8F1FA", fgMuted: "#8FA9C4", accent: "#5CC8FF", onAccent: "#06263F", frameColor: "#E8F1FA", decor: "#1D4B77" },
  ["grid-blueprint", "corner-mark", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "JetBrains Mono", body: "Inter", accent: "JetBrains Mono" }
);

const galleryDark = T(
  "gallery-dark",
  "Gallery Dark",
  "minimal",
  "Museum charcoal with spotlight. Your UI is the exhibit.",
  { bg: "#131313", bg2: "#1D1D1D", fg: "#F5F5F5", fgMuted: "#9A9A9A", accent: "#F5F5F5", onAccent: "#111111", frameColor: "#F5F5F5", decor: "#262626" },
  ["spotlight"],
  { textPlacement: "top", deviceScale: 0.92 },
  { headline: "Inter", body: "Inter", accent: "JetBrains Mono" }
);

/* ────────────────────────────────────────────────────────────────────
 * DARK / NEON / TECH
 * ──────────────────────────────────────────────────────────────────── */

const midnight = T(
  "midnight-pro",
  "Midnight Pro",
  "dark",
  "Deep space blue with electric cyan. Power-user apps and AI tools.",
  { bg: "#0B1020", bg2: "#131A33", fg: "#F0F4FF", fgMuted: "#8C96B8", accent: "#22D3EE", onAccent: "#0B1020", frameColor: "#1E2749", decor: "#1A2244" },
  ["grid-glow", "glow-accent", "orbs"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
);

const matrix = T(
  "terminal-green",
  "Terminal",
  "dark",
  "Hacker terminal: phosphor green scanlines on near-black.",
  { bg: "#050807", bg2: "#0A0F0C", fg: "#C9F7D4", fgMuted: "#5F8F6B", accent: "#34D399", onAccent: "#04120A", frameColor: "#0F2417", decor: "#0D3320" },
  ["grid-glow", "scanlines", "glow-accent"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "JetBrains Mono", body: "JetBrains Mono", accent: "JetBrains Mono" }
);

const neonNight = T(
  "neon-athletic",
  "Neon Athletic",
  "neon",
  "Volt-lime on black, motion streaks. Fitness and sports tech.",
  { bg: "#0A0A0B", bg2: "#151517", fg: "#F8FFF8", fgMuted: "#9BA3A0", accent: "#CFFF04", onAccent: "#0A0A0B", frameColor: "#F8FFF8", decor: "#2A2E12" },
  ["speed-lines", "glow-accent", "grid-dots"],
  { textPlacement: "top", deviceScale: 0.92, tilt: -3 },
  { headline: "Archivo Black", body: "Inter", accent: "Space Grotesk" },
  "upper"
);

const vaporwave = T(
  "vaporwave",
  "Vaporwave",
  "neon",
  "Retro-future sunset: magenta to cyan on indigo night.",
  { bg: "#1A0B2E", bg2: "#2D1B69", fg: "#F6E7FF", fgMuted: "#B79CDB", accent: "#FF2E97", onAccent: "#FFFFFF", frameColor: "#F6E7FF", decor: "#7A3BE0" },
  ["grid-perspective", "sun-grid", "glow-accent"],
  { textPlacement: "top", deviceScale: 0.9, tilt: -2 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
);

const carbon = T(
  "carbon-fiber",
  "Carbon",
  "dark",
  "Gunmetal with machined detail. Automotive and performance apps.",
  { bg: "#101214", bg2: "#181C20", fg: "#E7EAEE", fgMuted: "#878E96", accent: "#FF5A1F", onAccent: "#141414", frameColor: "#2A2F36", decor: "#1F242A" },
  ["diagonal-cut", "grid-dots"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Archivo Black", body: "Inter", accent: "Space Grotesk" }
);

const glassmorphism = T(
  "liquid-glass",
  "Liquid Glass",
  "dark",
  "Aurora gradients behind frosted glass. Premium iOS-native feel.",
  { bg: "#0F172A", bg2: "#1E1B4B", fg: "#F8FAFF", fgMuted: "#A5B0CE", accent: "#818CF8", onAccent: "#0F172A", frameColor: "#E2E8F0", decor: "#4338CA" },
  ["orbs", "noise", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Inter", body: "Inter", accent: "Inter" }
);

const obsidian = T(
  "obsidian-ink",
  "Obsidian Ink",
  "dark",
  "Pure black with a single white-hot accent. OLED-maximal.",
  { bg: "#000000", bg2: "#0E0E10", fg: "#FAFAFA", fgMuted: "#8F8F94", accent: "#FF4D00", onAccent: "#FFFFFF", frameColor: "#2E2E33", decor: "#1C1C20" },
  ["spotlight", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.92 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
);

const deepPurple = T(
  "deep-purple",
  "Deep Purple",
  "dark",
  "Cosmic violet with soft starfield. Music and creator apps.",
  { bg: "#150A29", bg2: "#241253", fg: "#F3EBFF", fgMuted: "#A793CC", accent: "#A78BFA", onAccent: "#1E1040", frameColor: "#F3EBFF", decor: "#3B2A6B" },
  ["stars", "orbs", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
);

/* ────────────────────────────────────────────────────────────────────
 * GRADIENT / VIBRANT
 * ──────────────────────────────────────────────────────────────────── */

const sunset = T(
  "sunset-gradient",
  "Sunset",
  "gradient",
  "Golden-hour coral to violet. Lifestyle, social, travel.",
  { bg: "#FF5F6D", bg2: "#9F5BFF", fg: "#FFFFFF", fgMuted: "#FFE3E6", accent: "#FFD166", onAccent: "#7A2E4A", frameColor: "#FFFFFF", decor: "#FF8A5C" },
  ["orbs", "noise", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Poppins", body: "Poppins", accent: "Poppins" }
);

const ocean = T(
  "ocean-deep",
  "Ocean Deep",
  "gradient",
  "Teal-to-navy depth with light rays. Fintech, health, wellness.",
  { bg: "#0E4C6B", bg2: "#062A44", fg: "#EAF7FF", fgMuted: "#9CC4DA", accent: "#2DD4BF", onAccent: "#04302E", frameColor: "#EAF7FF", decor: "#125B80" },
  ["rays", "bubbles", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
);

const candyPop = T(
  "candy-pop",
  "Candy Pop",
  "playful",
  "Bubblegum pink with confetti dots. Gen-Z social and casual games.",
  { bg: "#FF70A6", bg2: "#FFD670", fg: "#3D1D2E", fgMuted: "#8C5A73", accent: "#FFFFFF", onAccent: "#E23E7C", frameColor: "#3D1D2E", decor: "#FFB3C6" },
  ["confetti", "blob", "grid-dots"],
  { textPlacement: "top", deviceScale: 0.88, tilt: 2 },
  { headline: "Poppins", body: "Poppins", accent: "Poppins" }
);

const mint = T(
  "mint-fresh",
  "Mint Fresh",
  "pastel",
  "Mint to sky pastel wash. Health, budgeting, habit apps.",
  { bg: "#D5F3EE", bg2: "#C2E8FF", fg: "#0E3A34", fgMuted: "#4F7A72", accent: "#0EA5A4", onAccent: "#FFFFFF", frameColor: "#0E3A34", decor: "#A9E5DA" },
  ["blob", "grid-dots", "noise"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Poppins", body: "Inter", accent: "Poppins" }
);

const peachy = T(
  "peachy-soft",
  "Peachy",
  "pastel",
  "Warm peach and apricot softness. Couples, journals, gifts.",
  { bg: "#FFE8D6", bg2: "#FFD6BA", fg: "#5A2E2E", fgMuted: "#9C6B5D", accent: "#E85D75", onAccent: "#FFF6F0", frameColor: "#5A2E2E", decor: "#FFCBA4" },
  ["blob", "confetti"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Caveat", body: "Inter", accent: "Caveat" }
);

const lavender = T(
  "lavender-haze",
  "Lavender Haze",
  "pastel",
  "Dreamy lavender to periwinkle. Sleep, meditation, self-care.",
  { bg: "#E6E0FF", bg2: "#D4C5F5", fg: "#2D2A45", fgMuted: "#6E6893", accent: "#7C5CDB", onAccent: "#FFFFFF", frameColor: "#2D2A45", decor: "#C5B3F0" },
  ["orbs", "noise", "stars"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Poppins", body: "Inter", accent: "Caveat" }
);

const tropical = T(
  "tropical-punch",
  "Tropical Punch",
  "playful",
  "Palm-lime and pool-blue with cutout shapes. Events and travel.",
  { bg: "#0FA3B1", bg2: "#0B8E9E", fg: "#FFFFFF", fgMuted: "#CFF4F8", accent: "#FFD447", onAccent: "#0A5D66", frameColor: "#FFFFFF", decor: "#12B5C4" },
  ["blob", "speed-lines", "confetti"],
  { textPlacement: "top", deviceScale: 0.9, tilt: -2 },
  { headline: "Archivo Black", body: "Poppins", accent: "Poppins" },
  "upper"
);

const ember = T(
  "ember",
  "Ember",
  "gradient",
  "Smoldering orange to deep red. Bold launches and gaming.",
  { bg: "#3D0B0B", bg2: "#7A1616", fg: "#FFF4EC", fgMuted: "#E0AFA3", accent: "#FF7A00", onAccent: "#2B0700", frameColor: "#FFF4EC", decor: "#8F2B12" },
  ["rays", "noise", "glow-accent"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Archivo Black", body: "Inter", accent: "Space Grotesk" },
  "upper"
);

/* ────────────────────────────────────────────────────────────────────
 * EDITORIAL / MAGAZINE
 * ──────────────────────────────────────────────────────────────────── */

const magazine = T(
  "magazine-cover",
  "Magazine Cover",
  "editorial",
  "Vogue-grade serif masthead with kicker lines. Food, fashion, reading.",
  { bg: "#F5F0E6", bg2: "#EAE2D2", fg: "#1C1814", fgMuted: "#6E655A", accent: "#8B2F2F", onAccent: "#FFF9F0", frameColor: "#1C1814", decor: "#DCD2BE" },
  ["rule-lines", "corner-mark"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Playfair Display", body: "Inter", accent: "Inter" },
  "upper"
);

const editorialDark = T(
  "after-hours",
  "After Hours",
  "editorial",
  "Late-night editorial: near-black with cream type and thin rules.",
  { bg: "#0D0C0A", bg2: "#191613", fg: "#F2EFE6", fgMuted: "#A39B8C", accent: "#D3A554", onAccent: "#1A1408", frameColor: "#F2EFE6", decor: "#2A2522" },
  ["rule-lines", "spotlight"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Playfair Display", body: "Inter", accent: "JetBrains Mono" },
  "upper"
);

const riso = T(
  "riso-zine",
  "Riso Zine",
  "retro",
  "Two-ink risograph print: pink and blue misregistration.",
  { bg: "#F6F1E7", bg2: "#EFE7D8", fg: "#1F1B16", fgMuted: "#71695C", accent: "#FF4A6E", onAccent: "#FFF3F5", frameColor: "#1F1B16", decor: "#2E60C9" },
  ["riso-print", "grain", "rule-lines"],
  { textPlacement: "top", deviceScale: 0.9, tilt: -1.5 },
  { headline: "Archivo Black", body: "Inter", accent: "Caveat" }
);

const vintageTravel = T(
  "vintage-travel",
  "Vintage Travel",
  "retro",
  "1930s travel-poster palette with chisel type. Maps and road trips.",
  { bg: "#E9DCC3", bg2: "#DCC9A3", fg: "#3E2F1C", fgMuted: "#82704F", accent: "#C15B31", onAccent: "#FFF6E5", frameColor: "#3E2F1C", decor: "#A89565" },
  ["art-deco-burst", "rule-lines", "grain"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Playfair Display", body: "Inter", accent: "Archivo Black" },
  "upper"
);

const swissPoster = T(
  "poster-bold",
  "Poster Bold",
  "bold",
  "Oversized Archivo Black on flat color. Reads at thumbnail size.",
  { bg: "#FFDE59", bg2: "#FFC93C", fg: "#1A1004", fgMuted: "#7A5B1D", accent: "#1A1004", onAccent: "#FFDE59", frameColor: "#1A1004", decor: "#F0B429" },
  ["shape-circle", "rule-lines"],
  { textPlacement: "top", deviceScale: 0.86 },
  { headline: "Archivo Black", body: "Inter", accent: "Archivo Black" },
  "upper"
);

const bento = T(
  "bento-grid",
  "Bento Grid",
  "bold",
  "Apple-keynote bento tiles. Feature-dense products.",
  { bg: "#F4F4F5", bg2: "#EBEBEF", fg: "#111113", fgMuted: "#6E6E76", accent: "#0071E3", onAccent: "#FFFFFF", frameColor: "#111113", decor: "#DEDEE3" },
  ["bento-tiles"],
  { textPlacement: "top", deviceScale: 0.88 },
  { headline: "Inter", body: "Inter", accent: "JetBrains Mono" }
);

const bigType = T(
  "big-balance",
  "Big Balance",
  "bold",
  "Bank-grade large numerals, split composition. Fintech.",
  { bg: "#101418", bg2: "#161C22", fg: "#F4F7FA", fgMuted: "#8B96A3", accent: "#4ADE80", onAccent: "#052E16", frameColor: "#F4F7FA", decor: "#1F2937" },
  ["rule-lines", "grid-fine"],
  { textPlacement: "top", deviceScale: 0.88 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" },
  "upper"
);

/* ────────────────────────────────────────────────────────────────────
 * CORPORATE / TRUST
 * ──────────────────────────────────────────────────────────────────── */

const corporateBlue = T(
  "corporate-blue",
  "Corporate Blue",
  "corporate",
  "Bank-grade navy with steel accents. Finance and B2B SaaS.",
  { bg: "#0A1F33", bg2: "#102E4C", fg: "#EAF2FA", fgMuted: "#8DA6BC", accent: "#3B82F6", onAccent: "#FFFFFF", frameColor: "#EAF2FA", decor: "#16395C" },
  ["grid-fine", "rule-lines"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Inter", body: "Inter", accent: "Inter" }
);

const softClay = T(
  "soft-clay",
  "Soft Clay",
  "pastel",
  "Squishy clay textures in warm neutrals. Wellness and kids.",
  { bg: "#F2E8DE", bg2: "#E9D9CB", fg: "#4A3B31", fgMuted: "#8F7E6D", accent: "#D96C4F", onAccent: "#FFF5EE", frameColor: "#4A3B31", decor: "#DCC7B2" },
  ["blob", "clay-shapes"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Poppins", body: "Poppins", accent: "Poppins" }
);

const toybox = T(
  "toybox-primary",
  "Toybox",
  "playful",
  "Primary colors and chunky shapes. Kids and learning apps.",
  { bg: "#FFF4E0", bg2: "#FFE8C2", fg: "#173B4D", fgMuted: "#5F7E8E", accent: "#FF6B35", onAccent: "#FFFFFF", frameColor: "#173B4D", decor: "#4ECDC4" },
  ["confetti", "shape-circle", "blob"],
  { textPlacement: "top", deviceScale: 0.88, tilt: 1.5 },
  { headline: "Poppins", body: "Poppins", accent: "Caveat" }
);

const gridTech = T(
  "grid-tech",
  "Grid Tech",
  "corporate",
  "Structured dashboard energy. Analytics and productivity.",
  { bg: "#F6F7F9", bg2: "#ECEDF1", fg: "#15181D", fgMuted: "#686E7A", accent: "#6D28D9", onAccent: "#FFFFFF", frameColor: "#15181D", decor: "#DDE0E6" },
  ["grid-bold", "bento-tiles"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Inter", body: "Inter", accent: "JetBrains Mono" }
);

const craft = T(
  "craft-paper",
  "Craft Paper",
  "retro",
  "Kraft-paper warmth with stitched borders. Handmade and local.",
  { bg: "#E5D5BD", bg2: "#D9C5A5", fg: "#3C2F1E", fgMuted: "#7D6C50", accent: "#A0522D", onAccent: "#FFF4E3", frameColor: "#3C2F1E", decor: "#C8B088" },
  ["grain", "stitch-border", "rule-lines"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Caveat", body: "Inter", accent: "Caveat" }
);

const duotone = T(
  "duotone-blue",
  "Duotone Blue",
  "gradient",
  "Single-hue duotone wash over everything. Photo-led products.",
  { bg: "#1B3A5C", bg2: "#2C5F8A", fg: "#F0F7FF", fgMuted: "#A7C3DC", accent: "#7FD1FF", onAccent: "#0E2A47", frameColor: "#F0F7FF", decor: "#3E6E9E" },
  ["noise", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Archivo Black", body: "Inter", accent: "Space Grotesk" },
  "upper"
);

const matcha = T(
  "matcha",
  "Matcha",
  "pastel",
  "Green-tea calm with botanical line art. Focus and mindfulness.",
  { bg: "#EAF2E4", bg2: "#DCE8D3", fg: "#24331F", fgMuted: "#6F8069", accent: "#5C8A4E", onAccent: "#FFFFFF", frameColor: "#24331F", decor: "#C7DABC" },
  ["botanical", "grid-fine"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Playfair Display", body: "Inter", accent: "Caveat" }
);

const royal = T(
  "royal",
  "Royal",
  "dark",
  "Regal navy and gold leaf. Luxury and membership apps.",
  { bg: "#101B2E", bg2: "#1A2A45", fg: "#F5EEDC", fgMuted: "#B3A683", accent: "#D4AF37", onAccent: "#1A1408", frameColor: "#F5EEDC", decor: "#24395C" },
  ["rule-lines", "corner-mark", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Playfair Display", body: "Inter", accent: "Archivo Black" },
  "upper"
);

const aurora = T(
  "aurora",
  "Aurora",
  "gradient",
  "Northern-lights ribbon over midnight. Weather and ambient apps.",
  { bg: "#071722", bg2: "#0D2B3A", fg: "#EAF9FF", fgMuted: "#93B8C4", accent: "#4FE3C1", onAccent: "#042220", frameColor: "#EAF9FF", decor: "#134E5E" },
  ["aurora-ribbon", "stars", "glow-accent-soft"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
);

const desert = T(
  "desert-dusk",
  "Desert Dusk",
  "gradient",
  "Terracotta canyon at dusk. Travel and outdoor apps.",
  { bg: "#4A2C1F", bg2: "#7A4426", fg: "#FFF2E4", fgMuted: "#D8AE93", accent: "#FFB25E", onAccent: "#3D1F0E", frameColor: "#FFF2E4", decor: "#8F5430" },
  ["rays", "noise", "orbs"],
  { textPlacement: "top", deviceScale: 0.9 },
  { headline: "Archivo Black", body: "Inter", accent: "Caveat" },
  "upper"
);

/**
 * Composition curation.
 *
 * The same engine can frame a device six ways; each theme picks the frame
 * that suits its voice. Minimal themes breathe, editorial themes set type,
 * hero themes push the device into the canvas edge, overlays float a caption.
 */
const COMPOSITIONS: Record<string, NonNullable<Theme["layout"]["composition"]>> = {
  "aurora-clean": "minimal",
  "paper-edit": "editorial",
  "swiss-grid": "editorial",
  "japandi-quiet": "minimal",
  "blueprint": "split",
  "gallery-dark": "minimal",
  "midnight-pro": "hero",
  "terminal-green": "overlay",
  "neon-athletic": "hero",
  "vaporwave": "hero",
  "carbon-fiber": "split",
  "liquid-glass": "overlay",
  "obsidian-ink": "minimal",
  "deep-purple": "hero",
  "sunset-gradient": "hero",
  "ocean-deep": "overlay",
  "candy-pop": "hero",
  "mint-fresh": "minimal",
  "peachy-soft": "editorial",
  "lavender-haze": "overlay",
  "tropical-punch": "hero",
  "ember": "hero",
  "magazine-cover": "editorial",
  "after-hours": "editorial",
  "riso-zine": "editorial",
  "vintage-travel": "split",
  "poster-bold": "hero",
  "bento-grid": "split",
  "big-balance": "split",
  "corporate-blue": "split",
  "soft-clay": "minimal",
  "toybox-primary": "hero",
  "grid-tech": "split",
  "craft-paper": "editorial",
  "duotone-blue": "hero",
  "matcha": "minimal",
  "royal": "editorial",
  "aurora": "overlay",
  "desert-dusk": "hero"
};

export const STUDIO_THEMES = [
  T(
    "tidal-ink", "Tidal Ink", "dark",
    "Deep petrol with flowing cyan lines for audio and analytics.",
    { bg: "#042632", bg2: "#08111F", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#13E4D7", onAccent: "#101219", frameColor: "#171921", decor: "#106475" },
    ["tidal-lines", "stars"],
    { composition: "hero", deviceScale: 0.98, tilt: 4 },
    { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "apricot-hills", "Apricot Hills", "pastel",
    "Layered apricot hills and book type for travel journals.",
    { bg: "#FFF2D5", bg2: "#F9BC97", fg: "#161821", fgMuted: "#413C48", accent: "#D05839", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#FFF1BC" },
    ["terraces", "grain"],
    { composition: "editorial", deviceScale: 0.88, tilt: -4 },
    { headline: "Playfair Display", body: "Inter", accent: "Space Grotesk" }
  ),
  T(
    "volt-sprint", "Volt Sprint", "bold",
    "Acid yellow racing stripes for sport and training.",
    { bg: "#DFFF32", bg2: "#AEF340", fg: "#161821", fgMuted: "#413C48", accent: "#165332", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#FFFFFF" },
    ["race-stripes", "grid-dots"],
    { composition: "hero", deviceScale: 0.98, tilt: 8 },
    { headline: "Archivo Black", body: "Inter", accent: "JetBrains Mono" }, "upper"
  ),
  T(
    "lunar-club", "Lunar Club", "neon",
    "Violet orbital rings for music and nightlife.",
    { bg: "#241449", bg2: "#09081B", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#E675FF", onAccent: "#101219", frameColor: "#171921", decor: "#945AFF" },
    ["eclipse", "stars"],
    { composition: "split", deviceScale: 0.88, tilt: -6 },
    { headline: "Poppins", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "field-notes", "Field Notes", "editorial",
    "Evergreen ink and fine contours for maps and hiking.",
    { bg: "#EEF1D9", bg2: "#C3D8B7", fg: "#161821", fgMuted: "#413C48", accent: "#28694A", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#558842" },
    ["tidal-lines", "corner-mark"],
    { composition: "editorial", deviceScale: 0.88, tilt: 0 },
    { headline: "Playfair Display", body: "Inter", accent: "Space Grotesk" }
  ),
  T(
    "cherry-cola", "Cherry Cola", "retro",
    "Cream lettering over cherry red bands for food and drink.",
    { bg: "#970E32", bg2: "#540E22", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#FFBB73", onAccent: "#101219", frameColor: "#171921", decor: "#FFDE91" },
    ["race-stripes", "grain"],
    { composition: "hero", deviceScale: 0.98, tilt: -8 },
    { headline: "Archivo Black", body: "Inter", accent: "JetBrains Mono" }, "upper"
  ),
  T(
    "polar-glass", "Polar Glass", "minimal",
    "Icy concentric circles for focused productivity tools.",
    { bg: "#FAFCFF", bg2: "#DAECFF", fg: "#161821", fgMuted: "#413C48", accent: "#448EDD", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#6FBCEE" },
    ["eclipse"],
    { composition: "minimal", deviceScale: 0.88, tilt: 0 },
    { headline: "Inter", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "blue-hour", "Blue Hour", "gradient",
    "Distant blue ridges under a twilight sky for sleep apps.",
    { bg: "#302C75", bg2: "#101641", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#67B9FF", onAccent: "#101219", frameColor: "#171921", decor: "#5353DD" },
    ["terraces", "stars"],
    { composition: "overlay", deviceScale: 0.88, tilt: 0 },
    { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "saffron-sun", "Saffron Sun", "retro",
    "A burnt orange sun on mustard paper for vintage cameras.",
    { bg: "#FFE599", bg2: "#FFA74A", fg: "#161821", fgMuted: "#413C48", accent: "#BD341A", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#EA7437" },
    ["eclipse", "grain"],
    { composition: "split", deviceScale: 0.88, tilt: 5 },
    { headline: "Archivo Black", body: "Inter", accent: "JetBrains Mono" }, "upper"
  ),
  T(
    "rosewater", "Rosewater", "pastel",
    "Fine berry waves on blush for beauty and self-care.",
    { bg: "#FFF0FA", bg2: "#F7CAD9", fg: "#161821", fgMuted: "#413C48", accent: "#AF2763", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#E37A99" },
    ["tidal-lines"],
    { composition: "minimal", deviceScale: 0.88, tilt: -3 },
    { headline: "Poppins", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "pit-lane", "Pit Lane", "dark",
    "Signal orange on asphalt for mobility and motorsport.",
    { bg: "#181B21", bg2: "#06080A", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#FF621D", onAccent: "#101219", frameColor: "#171921", decor: "#505660" },
    ["race-stripes", "crosshair"],
    { composition: "hero", deviceScale: 0.98, tilt: 7 },
    { headline: "Archivo Black", body: "Inter", accent: "JetBrains Mono" }, "upper"
  ),
  T(
    "lagoon", "Lagoon", "playful",
    "Turquoise cut-paper waves for family and learning apps.",
    { bg: "#CCFFF3", bg2: "#64DBDA", fg: "#161821", fgMuted: "#413C48", accent: "#008DA4", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#FFFDC7" },
    ["terraces", "bubbles"],
    { composition: "split", deviceScale: 0.88, tilt: -5 },
    { headline: "Poppins", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "meridian", "Meridian", "corporate",
    "Precise blue contours for finance and infrastructure.",
    { bg: "#082664", bg2: "#031637", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#63D8FF", onAccent: "#101219", frameColor: "#171921", decor: "#2364BA" },
    ["tidal-lines", "grid-fine"],
    { composition: "split", deviceScale: 0.88, tilt: 0 },
    { headline: "Inter", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "mulberry-press", "Mulberry Press", "editorial",
    "Wine and copper with a sweeping horizon for culture and books.",
    { bg: "#410F32", bg2: "#220C24", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#FFA078", onAccent: "#101219", frameColor: "#171921", decor: "#A53870" },
    ["terraces", "grain"],
    { composition: "editorial", deviceScale: 0.88, tilt: 0 },
    { headline: "Playfair Display", body: "Inter", accent: "Space Grotesk" }
  ),
  T(
    "laser-lime", "Laser Lime", "neon",
    "Radiant green rings for gaming and developer tools.",
    { bg: "#06281F", bg2: "#030B0D", fg: "#FFFAEF", fgMuted: "#E4DFEA", accent: "#95FF3B", onAccent: "#101219", frameColor: "#171921", decor: "#389A44" },
    ["eclipse", "scanlines"],
    { composition: "overlay", deviceScale: 0.88, tilt: -4 },
    { headline: "JetBrains Mono", body: "Inter", accent: "JetBrains Mono" }
  ),
  T(
    "rocket-pop", "Rocket Pop", "bold",
    "Hot pink speed stripes for creators and social apps.",
    { bg: "#FFB9CA", bg2: "#FF83AD", fg: "#161821", fgMuted: "#413C48", accent: "#D60455", onAccent: "#FFFFFF", frameColor: "#171921", decor: "#FF6688" },
    ["race-stripes", "grid-dots"],
    { composition: "hero", deviceScale: 0.98, tilt: -7 },
    { headline: "Archivo Black", body: "Inter", accent: "JetBrains Mono" }, "upper"
  )
];

export const ADDITIONAL_THEMES: Theme[] = [
  T("ink-ochre", "Ink & Ochre", "editorial", "Warm ochre rules on midnight ink, with large editorial serif type.",
    { bg: "#1D1B20", bg2: "#332A28", fg: "#FFEFDA", fgMuted: "#D6BB9F", accent: "#E8A74F", onAccent: "#251909", frameColor: "#302521" },
    ["rule-lines", "grain"], { composition: "editorial", deviceScale: .95 }, { headline: "DM Serif Display", body: "Inter", accent: "JetBrains Mono" }),
  T("cobalt-signal", "Cobalt Signal", "bold", "Clear cobalt planes, oversized lettering, and lime wayfinding marks.",
    { bg: "#142979", bg2: "#243DA2", fg: "#FFFFFF", fgMuted: "#D9E5FF", accent: "#DAF77B", onAccent: "#182143", frameColor: "#101D4F" },
    ["diagonal-cut", "crosshair"], { composition: "hero", deviceScale: .91 }, { headline: "Archivo Black", body: "Inter", accent: "JetBrains Mono" }, "upper"),
  T("moss-archive", "Moss Archive", "minimal", "Moss and parchment with restrained botanical details and a quiet layout.",
    { bg: "#F2F2E6", bg2: "#E3E9D8", fg: "#182C22", fgMuted: "#456050", accent: "#3F634A", onAccent: "#F8FFEB", frameColor: "#2B4437" },
    ["botanical"], { composition: "minimal", deviceScale: .94 }, { headline: "Playfair Display", body: "Inter", accent: "Inter" }),
  T("rose-quartz", "Rose Quartz", "pastel", "Mineral pink, burgundy type, and a soft wash behind the capture.",
    { bg: "#F8EBF1", bg2: "#EBCDDC", fg: "#471B34", fgMuted: "#73445F", accent: "#AC3472", onAccent: "#FFFFFF", frameColor: "#562C4A" },
    ["glow-accent-soft", "bubbles"], { composition: "overlay", deviceScale: .93 }, { headline: "Poppins", body: "Inter", accent: "Inter" }),
  T("carbon-lime", "Carbon Lime", "neon", "Dark carbon with chartreuse motion lines and an athletic headline.",
    { bg: "#111715", bg2: "#233329", fg: "#F3F8F0", fgMuted: "#BBD0BC", accent: "#C9FE44", onAccent: "#172012", frameColor: "#405146" },
    ["speed-lines", "grid-glow"], { composition: "hero", deviceScale: .9 }, { headline: "Space Grotesk", body: "Inter", accent: "JetBrains Mono" }, "upper"),
  T("copper-hour", "Copper Hour", "gradient", "Deep aubergine fading into copper, with a soft horizon and warm serif.",
    { bg: "#301E30", bg2: "#65352A", fg: "#FFF0E3", fgMuted: "#F1CCB3", accent: "#FFAC73", onAccent: "#342022", frameColor: "#382725" },
    ["aurora-ribbon", "glow-accent-soft"], { composition: "editorial", deviceScale: .95 }, { headline: "DM Serif Display", body: "Inter", accent: "Inter" }),
  T("tide-pool", "Tide Pool", "playful", "Cool lagoon tones and rounded forms for bright, open compositions.",
    { bg: "#E0F5F0", bg2: "#B9EBE2", fg: "#173A42", fgMuted: "#355D63", accent: "#087E76", onAccent: "#FFFFFF", frameColor: "#1E4C4F" },
    ["clay-shapes", "bubbles"], { composition: "split", deviceScale: .92 }, { headline: "Poppins", body: "Inter", accent: "Space Grotesk" }),
  T("porcelain", "Porcelain", "corporate", "Cool white and navy with fine blue edges and a prominent device.",
    { bg: "#FAFCFF", bg2: "#E5EDF7", fg: "#14243B", fgMuted: "#445A73", accent: "#245DAA", onAccent: "#FFFFFF", frameColor: "#2B405D" },
    ["grid-fine", "corner-mark"], { composition: "store", deviceScale: .94 }, { headline: "Inter", body: "Inter", accent: "JetBrains Mono" })
];

/** Backgrounds that read better as a soft multi-point mesh than a linear ramp. */
const MESH_BG = new Set([
  "sunset-gradient", "ocean-deep", "liquid-glass", "deep-purple", "aurora",
  "lavender-haze", "mint-fresh", "candy-pop", "tropical-punch", "ember",
  "desert-dusk", "soft-clay", "peachy-soft", "vaporwave"
]);

/** Backgrounds that should stay flat and gallery-calm. */
const SOLID_BG = new Set([
  "aurora-clean", "swiss-grid", "gallery-dark", "poster-bold", "obsidian-ink",
  "carbon-fiber", "after-hours", "terminal-green", "midnight-pro", "blueprint"
]);

export const THEMES: Theme[] = [
  minimalLight, paper, swiss, japandi, blueprint, galleryDark,
  midnight, matrix, neonNight, vaporwave, carbon, glassmorphism, obsidian, deepPurple,
  sunset, ocean, candyPop, mint, peachy, lavender, tropical, ember,
  magazine, editorialDark, riso, vintageTravel, swissPoster, bento, bigType,
  corporateBlue, softClay, toybox, gridTech, craft, duotone, matcha, royal, aurora, desert,
  ...ADDITIONAL_THEMES, ...STUDIO_THEMES
].map((t): Theme => {
  const kind = MESH_BG.has(t.id) ? "mesh" : SOLID_BG.has(t.id) ? "solid" : t.background.kind;
  return {
    ...t,
    layout: { ...t.layout, composition: COMPOSITIONS[t.id] ?? t.layout.composition ?? "split" },
    background: kind === t.background.kind ? t.background : { ...t.background, kind },
    decorations: t.decorations.includes("studio-light") ? t.decorations : [...t.decorations, "studio-light"]
  };
});

export const THEMES_BY_ID: Record<string, Theme> = Object.fromEntries(
  THEMES.map((t) => [t.id, t])
);

export const THEME_VIBES: ThemeVibe[] = [
  "minimal", "bold", "gradient", "dark", "playful",
  "editorial", "retro", "corporate", "pastel", "neon"
];

export function getTheme(id: string): Theme {
  return THEMES_BY_ID[id] ?? THEMES[0]!;
}

export function themesByVibe(vibe: ThemeVibe): Theme[] {
  return THEMES.filter((t) => t.vibe === vibe);
}
