import type { ExportTarget, Platform, Orientation } from "./types.js";

/**
 * Store-compliant export targets, verified against:
 *  - App Store Connect Help — Screenshot specifications (Dec 2026)
 *  - Google Play Console — Store listing graphics specs
 */

export const EXPORT_TARGETS: ExportTarget[] = [
  // ── iOS ────────────────────────────────────────────────────────────
  {
    id: "iphone-6.9",
    platform: "ios",
    label: "iPhone 6.9″",
    width: 1320,
    height: 2868,
    orientation: "portrait",
    required: true,
    note: "Required if app runs on iPhone. Auto-scales to 6.5″/6.1″."
  },
  {
    id: "iphone-6.9-1290",
    platform: "ios",
    label: "iPhone 6.9″ (alt)",
    width: 1290,
    height: 2796,
    orientation: "portrait",
    required: false,
    note: "Accepted 6.9″ size for 1290×2796 devices."
  },
  {
    id: "iphone-6.5",
    platform: "ios",
    label: "iPhone 6.5″",
    width: 1284,
    height: 2778,
    orientation: "portrait",
    required: false,
    note: "Only needed if no 6.9″ set provided."
  },
  {
    id: "ipad-13",
    platform: "ios",
    label: "iPad 13″",
    width: 2064,
    height: 2752,
    orientation: "portrait",
    required: true,
    note: "Required if app runs on iPad. Auto-scales to 12.9″/11″."
  },
  {
    id: "ipad-13-landscape",
    platform: "ios",
    label: "iPad 13″ landscape",
    width: 2752,
    height: 2064,
    orientation: "landscape",
    required: false,
    note: "Optional landscape set."
  },
  {
    id: "mac-16-10",
    platform: "mac",
    label: "Mac",
    width: 2880,
    height: 1800,
    orientation: "landscape",
    required: false,
    note: "Mac App Store, 16:10 window."
  },

  // ── Android / Google Play ──────────────────────────────────────────
  {
    id: "play-phone",
    platform: "android",
    label: "Play phone",
    width: 1080,
    height: 1920,
    orientation: "portrait",
    required: true,
    note: "Play Console phone screenshot. Min 320px, max 3840px on the long side."
  },
  {
    id: "play-phone-2k",
    platform: "android",
    label: "Play phone 2K",
    width: 1080,
    height: 2280,
    orientation: "portrait",
    required: false,
    note: "19:9 tall phone ratio, common for modern flagships."
  },
  {
    id: "play-7-portrait",
    platform: "android",
    label: "Play 7″ tablet",
    width: 1200,
    height: 1920,
    orientation: "portrait",
    required: false,
    note: "7-inch tablet set."
  },
  {
    id: "play-7-landscape",
    platform: "android",
    label: "Play 7″ landscape",
    width: 1920,
    height: 1200,
    orientation: "landscape",
    required: false
  },
  {
    id: "play-10-portrait",
    platform: "android",
    label: "Play 10″ tablet",
    width: 1600,
    height: 2560,
    orientation: "portrait",
    required: false,
    note: "10-inch tablet set."
  },
  {
    id: "play-10-landscape",
    platform: "android",
    label: "Play 10″ landscape",
    orientation: "landscape",
    width: 2560,
    height: 1600,
    required: false
  },
  {
    id: "play-feature",
    platform: "android",
    label: "Feature graphic",
    width: 1024,
    height: 500,
    orientation: "landscape",
    required: true,
    note: "Used for the Play Store feature banner and promo video still."
  }
];

export function targetsFor(platform: Platform): ExportTarget[] {
  return EXPORT_TARGETS.filter((t) => t.platform === platform);
}

export function findTarget(id: string): ExportTarget | undefined {
  return EXPORT_TARGETS.find((t) => t.id === id);
}

export function targetIdOf(platform: Platform, orientation: Orientation): string {
  const t = EXPORT_TARGETS.find((x) => x.platform === platform && x.orientation === orientation);
  return t ? t.id : EXPORT_TARGETS[0]!.id;
}
