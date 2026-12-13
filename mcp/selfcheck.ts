/**
 * Self-check: renders a small matrix of themes and sizes and verifies the
 * output is a valid, non-blank PNG. Used by CI and humans.
 */

import { renderToPng, registerFonts } from "../src/node/host.js";
import { ADDITIONAL_THEMES, THEMES } from "../src/core/themes.js";
import type { Slide } from "../src/core/types.js";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

function sampleSlide(headline: string, eyebrow: string): Slide {
  return {
    id: "check_" + headline,
    text: { headline, eyebrow, subheadline: "A short supporting line." },
    background: { kind: "gradient", color: "#000000", color2: "#111111", decorate: true },
    device: { style: "iphone", shadow: 1, zoom: 1, offsetY: 0 },
    layout: { textPlacement: "top", deviceAlign: 0, deviceScale: 0.9, tilt: 0 }
  };
}

async function main() {
  const reg = registerFonts();
  console.log("Fonts:", reg.ok ? reg.dir : "NOT FOUND (text will use fallback)");

  let failures = 0;
  const newIds = new Set(ADDITIONAL_THEMES.map((theme) => theme.id));
  const subset = [...THEMES.slice(0, 6), ...THEMES.filter((theme) => newIds.has(theme.id))];
  for (const theme of subset) {
    for (const [w, h, label] of [[1320, 2868, "iphone-6.9"], [1080, 1920, "play-phone"], [1024, 500, "feature"]] as const) {
      const png = await renderToPng({
        slide: { ...sampleSlide("Track every train, live", "NEW"), background: { ...theme.background } },
        theme,
        width: w, height: h
      });
      const okMagic = png.subarray(0, 4).equals(PNG_MAGIC);
      const notBlank = png.length > 5000;
      const exactRgb = png.readUInt32BE(16) === w && png.readUInt32BE(20) === h && png[24] === 8 && png[25] === 2;
      const status = okMagic && notBlank && exactRgb ? "ok " : "FAIL";
      if (status === "FAIL") failures++;
      console.log(`[${status}] ${theme.id.padEnd(18)} ${label.padEnd(14)} ${w}×${h}  ${(png.length / 1024).toFixed(0)}KB`);
    }
  }

  console.log(`\n${subset.length * 3} renders, ${failures} failures.`);
  if (failures > 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
