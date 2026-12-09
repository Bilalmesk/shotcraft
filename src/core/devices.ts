import type { Platform } from "./types.js";

/**
 * Device frame catalog. Ratios derived from public device specifications.
 * Fractions are normalized against the screen rect (0..1).
 */

export interface DeviceModel {
  id: string;
  name: string;
  platform: Platform;
  /** Screen aspect ratio (w/h) the captured screenshot should match. */
  aspect: number;
  /** Corner radius as a fraction of screen width. */
  corner: number;
  /** Bezel thickness as a fraction of screen width. */
  bezel: number;
  /** Notch/camera style. */
  notch: "dynamic-island" | "punch-hole" | "none";
  /** Notch width as a fraction of screen width. */
  notchWidth: number;
  /** Notch height as a fraction of screen height. */
  notchHeight: number;
  /** Status bar height as a fraction of screen height. */
  statusBar: number;
  /** Outer shadow blur (px at 1000px screen width). */
  shadowPx: number;
  /** Frame style the renderer should use. */
  style: "iphone" | "android" | "ipad" | "mac" | "frameless";
}

export const DEVICES: Record<string, DeviceModel> = {
  "iphone-16-pro": {
    id: "iphone-16-pro",
    name: "iPhone 16 Pro",
    platform: "ios",
    aspect: 1206 / 2622,
    corner: 0.085,
    bezel: 0.030,
    notch: "dynamic-island",
    notchWidth: 0.30,
    notchHeight: 0.011,
    statusBar: 0.042,
    shadowPx: 60,
    style: "iphone"
  },
  "iphone-se": {
    id: "iphone-se",
    name: "iPhone SE",
    platform: "ios",
    aspect: 750 / 1334,
    corner: 0.0,
    bezel: 0.045,
    notch: "none",
    notchWidth: 0,
    notchHeight: 0,
    statusBar: 0.030,
    shadowPx: 40,
    style: "iphone"
  },
  "pixel-9": {
    id: "pixel-9",
    name: "Pixel 9",
    platform: "android",
    aspect: 1080 / 2400,
    corner: 0.075,
    bezel: 0.024,
    notch: "punch-hole",
    notchWidth: 0.085,
    notchHeight: 0.016,
    statusBar: 0.033,
    shadowPx: 55,
    style: "android"
  },
  "galaxy-s25": {
    id: "galaxy-s25",
    name: "Galaxy S25",
    platform: "android",
    aspect: 1080 / 2340,
    corner: 0.078,
    bezel: 0.020,
    notch: "punch-hole",
    notchWidth: 0.08,
    notchHeight: 0.014,
    statusBar: 0.030,
    shadowPx: 50,
    style: "android"
  },
  "ipad-pro-13": {
    id: "ipad-pro-13",
    name: "iPad Pro 13″",
    platform: "ios",
    aspect: 2064 / 2752,
    corner: 0.045,
    bezel: 0.030,
    notch: "none",
    notchWidth: 0,
    notchHeight: 0,
    statusBar: 0.026,
    shadowPx: 70,
    style: "ipad"
  },
  macbook: {
    id: "macbook",
    name: "MacBook",
    platform: "mac",
    aspect: 2880 / 1800,
    corner: 0.0,
    bezel: 0.008,
    notch: "none",
    notchWidth: 0,
    notchHeight: 0,
    statusBar: 0.0,
    shadowPx: 80,
    style: "mac"
  }
};

export function getDevice(id: string): DeviceModel {
  return DEVICES[id] ?? DEVICES["iphone-16-pro"]!;
}
