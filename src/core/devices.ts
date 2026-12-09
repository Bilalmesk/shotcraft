import type { Platform } from "./types.js";

/**
 * Device frame catalog.
 *
 * Every model carries the real published silhouette so iOS and Android frames
 * are visually distinct (not the same rounded rectangle with a different notch).
 *
 * Dimensions are fractions of the outer frame so a single model draws at any size.
 * Absolute reference px come from published specs (Apple HIG / MockMe device registry
 * / Google spec sheets), checked Dec 2026.
 */

export interface DeviceModel {
  id: string;
  name: string;
  platform: Platform;
  /** Outer frame aspect ratio w/h (device body). */
  aspect: number;
  /** Screen aspect ratio w/h (the captured screenshot should match this). */
  screenAspect: number;
  /** Corner radius as a fraction of outer width. */
  corner: number;
  /** Bezel thickness as a fraction of outer width. */
  bezel: number;
  /** Notch/camera style. */
  notch: "dynamic-island" | "punch-hole" | "notch" | "none";
  /** Dynamic Island pill: width fraction of screen width, height fraction of screen height. */
  islandW: number;
  islandH: number;
  /** Island top inset as fraction of screen height. */
  islandTop: number;
  /** Earpiece slit: width & height fractions of screen width. */
  earpieceW: number;
  earpieceH: number;
  /** Side buttons drawn on left/right outside the frame. */
  sideButtons: boolean;
  /** Home indicator pill at bottom (iOS without home button). */
  homeIndicator: boolean;
  /** Shadow blur (px at 1000px screen width). */
  shadowPx: number;
  /** Frame style the renderer should use. */
  style: "iphone" | "android" | "ipad" | "mac" | "frameless";
  /** Tint color of the device body (titanium/obsidian etc.). */
  bodyColor: string;
}

export const DEVICES: Record<string, DeviceModel> = {
  /* ──────── iPhone 16 Pro Max — 6.9″ (required App Store size) ──────── */
  "iphone-16-pro-max": {
    id: "iphone-16-pro-max",
    name: "iPhone 16 Pro Max",
    platform: "ios",
    aspect: 1320 / 2868,   // 460 px wide body at 3x → 440×956 pt
    screenAspect: 440 / 956,
    corner: 0.141,         // 186 px corner radius / 1320 px width
    bezel: 0.022,
    notch: "dynamic-island",
    islandW: 0.285, islandH: 0.038,   // 376 × 110 px island
    islandTop: 0.034,
    earpieceW: 0.194, earpieceH: 0.0028,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 70,
    style: "iphone",
    bodyColor: "#353535"
  },

  /* ──────── iPhone 16 Pro — 6.3″ ──────── */
  "iphone-16-pro": {
    id: "iphone-16-pro",
    name: "iPhone 16 Pro",
    platform: "ios",
    aspect: 1206 / 2622,
    screenAspect: 402 / 874,
    corner: 0.136,         // 55 px / 402 px (CSS) scaled; larger than std iPhone
    bezel: 0.024,
    notch: "dynamic-island",
    islandW: 0.30, islandH: 0.042,   // ~126 × 37 px island
    islandTop: 0.034,
    earpieceW: 0.194, earpieceH: 0.0028,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 60,
    style: "iphone",
    bodyColor: "#3a3a3a"
  },

  /* ──────── iPhone 16 — 6.1″ (notch era, flat edges) ──────── */
  "iphone-16": {
    id: "iphone-16",
    name: "iPhone 16",
    platform: "ios",
    aspect: 390 / 844,
    screenAspect: 390 / 844,
    corner: 0.120,         // 47 px / 390 px
    bezel: 0.028,
    notch: "notch",        // classic Face ID notch (not island)
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.22, earpieceH: 0.003,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 55,
    style: "iphone",
    bodyColor: "#444444"
  },

  /* ──────── iPhone SE — home button, no notch ──────── */
  "iphone-se": {
    id: "iphone-se",
    name: "iPhone SE",
    platform: "ios",
    aspect: 750 / 1334,
    screenAspect: 750 / 1334,
    corner: 0.0,
    bezel: 0.055,          // thick chin/forehead bezels
    notch: "none",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.28, earpieceH: 0.004,
    sideButtons: false,
    homeIndicator: false,
    shadowPx: 40,
    style: "iphone",
    bodyColor: "#505050"
  },

  /* ──────── Pixel 9 Pro — 6.3″, centered punch-hole ──────── */
  "pixel-9-pro": {
    id: "pixel-9-pro",
    name: "Pixel 9 Pro",
    platform: "android",
    aspect: 1280 / 2856,
    screenAspect: 1280 / 2856,
    corner: 0.120,         // 154 px / 1280 px
    bezel: 0.018,
    notch: "punch-hole",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: false,    // buttons on frame side drawn subtly
    homeIndicator: true,   // Android gesture pill
    shadowPx: 55,
    style: "android",
    bodyColor: "#2a2a2a"
  },

  /* ──────── Pixel 9 — 6.3″ ──────── */
  "pixel-9": {
    id: "pixel-9",
    name: "Pixel 9",
    platform: "android",
    aspect: 1080 / 2424,
    screenAspect: 1080 / 2424,
    corner: 0.109,         // 42 px / 393 px CSS
    bezel: 0.020,
    notch: "punch-hole",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: false,
    homeIndicator: true,
    shadowPx: 50,
    style: "android",
    bodyColor: "#2c2c2c"
  },

  /* ──────── Galaxy S25 — 6.2″, punch-hole ──────── */
  "galaxy-s25": {
    id: "galaxy-s25",
    name: "Galaxy S25",
    platform: "android",
    aspect: 1080 / 2340,
    screenAspect: 1080 / 2340,
    corner: 0.116,         // 48 px / 412 px CSS
    bezel: 0.016,
    notch: "punch-hole",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: false,
    homeIndicator: true,
    shadowPx: 50,
    style: "android",
    bodyColor: "#262626"
  },

  /* ──────── iPad Pro 13″ — required iPad size ──────── */
  "ipad-pro-13": {
    id: "ipad-pro-13",
    name: "iPad Pro 13″",
    platform: "ios",
    aspect: 2064 / 2752,
    screenAspect: 2064 / 2752,
    corner: 0.045,         // iPad corners are gentler
    bezel: 0.028,
    notch: "none",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: true,     // volume + power on side
    homeIndicator: false,
    shadowPx: 80,
    style: "ipad",
    bodyColor: "#3d3d3d"
  },

  /* ──────── MacBook 14/16 — notch at top, keyboard base ──────── */
  macbook: {
    id: "macbook",
    name: "MacBook",
    platform: "mac",
    aspect: 3024 / 1964,
    screenAspect: 3024 / 1874,
    corner: 0.008,
    bezel: 0.006,
    notch: "notch",        // MacBook notch at top center
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: false,
    homeIndicator: false,
    shadowPx: 90,
    style: "mac",
    bodyColor: "#242424"
  }
};

export function getDevice(id: string): DeviceModel {
  return DEVICES[id] ?? DEVICES["iphone-16-pro"]!;
}

export function getDevicesByPlatform(platform: Platform): DeviceModel[] {
  return Object.values(DEVICES).filter((d) => d.platform === platform);
}
