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
  /** Screen corner radius as a fraction of screen width (defaults to corner × 0.85). */
  screenCorner?: number;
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

  /* ── physical hardware details (front view) ── */
  /** Edge profile: flat straight sides or rounded slab. */
  frameStyle: "flat" | "rounded";
  /** Action button (iPhone 15 Pro+), left side above volume. */
  actionButton: boolean;
  /** Camera Control button (iPhone 16 series), right side below power. */
  cameraControl: boolean;
  /** Antenna band seams on the metal frame. */
  antennaBands: boolean;
  /** Bottom speaker / mic grille holes. */
  speakerGrille: boolean;
  /** Which side volume rocker lives on. */
  volumeSide: "left" | "right";
  /** Which side the power / sleep button lives on. */
  powerSide: "left" | "right" | "top";
  /** Home button (iPhone SE). Radius fraction of outer width, 0 = none. */
  homeButton: number;
  /** Top/bottom chin proportion for old-school phones (SE). */
  chin: number;
}

export const DEVICES: Record<string, DeviceModel> = {
  /* ──────── iPhone 16 Pro Max — 6.9″ (required App Store size) ──────── */
  "iphone-16-pro-max": {
    id: "iphone-16-pro-max",
    name: "iPhone 16 Pro Max",
    platform: "ios",
    aspect: 77.6 / 163.0,       // real body ratio
    screenAspect: 1320 / 2868,  // 440 × 956 pt @3x
    corner: 0.148,
    screenCorner: 0.128,              // ~11.5 mm body radius
    bezel: 0.022,
    notch: "dynamic-island",
    islandW: 0.284, islandH: 0.0377,  // 125 × 36 pt
    islandTop: 0.0125,
    earpieceW: 0.19, earpieceH: 0.0026,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 70,
    style: "iphone",
    bodyColor: "#8f939a",
    frameStyle: "flat",
    actionButton: true,
    cameraControl: true,
    antennaBands: true,
    speakerGrille: true,
    volumeSide: "left",
    powerSide: "right",
    homeButton: 0,
    chin: 0
  },

  /* ──────── iPhone 16 Pro — 6.3″ ──────── */
  "iphone-16-pro": {
    id: "iphone-16-pro",
    name: "iPhone 16 Pro",
    platform: "ios",
    aspect: 71.5 / 149.6,
    screenAspect: 1206 / 2622,   // 402 × 874 pt @3x
    corner: 0.148,
    screenCorner: 0.128,
    bezel: 0.023,
    notch: "dynamic-island",
    islandW: 0.284, islandH: 0.038,
    islandTop: 0.0125,
    earpieceW: 0.19, earpieceH: 0.0026,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 60,
    style: "iphone",
    bodyColor: "#8f939a",
    frameStyle: "flat",
    actionButton: true,
    cameraControl: true,
    antennaBands: true,
    speakerGrille: true,
    volumeSide: "left",
    powerSide: "right",
    homeButton: 0,
    chin: 0
  },

  /* ──────── iPhone 16 — 6.1″ (Dynamic Island, aluminum) ──────── */
  "iphone-16": {
    id: "iphone-16",
    name: "iPhone 16",
    platform: "ios",
    aspect: 71.6 / 147.6,
    screenAspect: 1179 / 2556,   // 393 × 852 pt @3x
    corner: 0.138,
    screenCorner: 0.122,
    bezel: 0.026,
    notch: "dynamic-island",
    islandW: 0.30, islandH: 0.042,
    islandTop: 0.014,
    earpieceW: 0.20, earpieceH: 0.0028,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 55,
    style: "iphone",
    bodyColor: "#a6abb2",
    frameStyle: "flat",
    actionButton: true,
    cameraControl: true,
    antennaBands: true,
    speakerGrille: true,
    volumeSide: "left",
    powerSide: "right",
    homeButton: 0,
    chin: 0
  },

  /* ──────── iPhone SE (3rd gen) — home button, thick bezels ──────── */
  "iphone-se": {
    id: "iphone-se",
    name: "iPhone SE",
    platform: "ios",
    aspect: 67.3 / 138.4,
    screenAspect: 750 / 1334,
    corner: 0.075,
    screenCorner: 0.020,              // rounded slab edges
    bezel: 0.064,
    notch: "none",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.24, earpieceH: 0.004,
    sideButtons: true,
    homeIndicator: false,
    shadowPx: 40,
    style: "iphone",
    bodyColor: "#62666c",
    frameStyle: "rounded",
    actionButton: false,
    cameraControl: false,
    antennaBands: false,
    speakerGrille: true,
    volumeSide: "left",
    powerSide: "right",
    homeButton: 0.070,
    chin: 0.123
  },

  /* ──────── Pixel 9 Pro — 6.3″, centered punch-hole ──────── */
  "pixel-9-pro": {
    id: "pixel-9-pro",
    name: "Pixel 9 Pro",
    platform: "android",
    aspect: 72.0 / 152.8,
    screenAspect: 1280 / 2856,
    corner: 0.145,
    screenCorner: 0.136,
    bezel: 0.018,
    notch: "punch-hole",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 55,
    style: "android",
    bodyColor: "#6d727a",
    frameStyle: "flat",
    actionButton: false,
    cameraControl: false,
    antennaBands: false,
    speakerGrille: true,
    volumeSide: "right",
    powerSide: "right",
    homeButton: 0,
    chin: 0
  },

  /* ──────── Pixel 9 — 6.3″ ──────── */
  "pixel-9": {
    id: "pixel-9",
    name: "Pixel 9",
    platform: "android",
    aspect: 72.0 / 152.8,
    screenAspect: 1080 / 2424,
    corner: 0.142,
    screenCorner: 0.133,
    bezel: 0.020,
    notch: "punch-hole",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 50,
    style: "android",
    bodyColor: "#767b83",
    frameStyle: "flat",
    actionButton: false,
    cameraControl: false,
    antennaBands: false,
    speakerGrille: true,
    volumeSide: "right",
    powerSide: "right",
    homeButton: 0,
    chin: 0
  },

  /* ──────── Galaxy S25 — 6.2″, punch-hole ──────── */
  "galaxy-s25": {
    id: "galaxy-s25",
    name: "Galaxy S25",
    platform: "android",
    aspect: 70.5 / 146.9,
    screenAspect: 1080 / 2340,
    corner: 0.070,
    screenCorner: 0.064,
    bezel: 0.015,
    notch: "punch-hole",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 50,
    style: "android",
    bodyColor: "#7b8087",
    frameStyle: "flat",
    actionButton: false,
    cameraControl: false,
    antennaBands: false,
    speakerGrille: true,
    volumeSide: "right",
    powerSide: "right",
    homeButton: 0,
    chin: 0
  },

  /* ──────── iPad Pro 13″ — required iPad size ──────── */
  "ipad-pro-13": {
    id: "ipad-pro-13",
    name: "iPad Pro 13″",
    platform: "ios",
    aspect: 2064 / 2752,
    screenAspect: 2064 / 2752,
    corner: 0.045,
    screenCorner: 0.020,
    bezel: 0.028,
    notch: "none",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: true,
    homeIndicator: true,
    shadowPx: 80,
    style: "ipad",
    bodyColor: "#8a8f96",
    frameStyle: "flat",
    actionButton: false,
    cameraControl: false,
    antennaBands: true,
    speakerGrille: true,
    volumeSide: "right",
    powerSide: "top",
    homeButton: 0,
    chin: 0
  },

  /* ──────── MacBook 14/16 — notch at top, keyboard base ──────── */
  macbook: {
    id: "macbook",
    name: "MacBook",
    platform: "mac",
    aspect: 1.29,
    screenAspect: 3024 / 1964,
    corner: 0.010,
    bezel: 0.006,
    notch: "notch",
    islandW: 0.0, islandH: 0.0,
    islandTop: 0.0,
    earpieceW: 0.0, earpieceH: 0.0,
    sideButtons: false,
    homeIndicator: false,
    shadowPx: 90,
    style: "mac",
    bodyColor: "#2a2a2d",
    frameStyle: "rounded",
    actionButton: false,
    cameraControl: false,
    antennaBands: false,
    speakerGrille: true,
    volumeSide: "right",
    powerSide: "top",
    homeButton: 0,
    chin: 0
  }
};

export function getDevice(id: string): DeviceModel {
  return DEVICES[id] ?? DEVICES["iphone-16-pro"]!;
}

export function getDevicesByPlatform(platform: Platform): DeviceModel[] {
  return Object.values(DEVICES).filter((d) => d.platform === platform);
}
