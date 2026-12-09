/** Render all device models side-by-side for visual QA (plain JS). */
import { renderToPng, registerFonts } from "../src/node/host.js";
import { DEVICES } from "../src/core/devices.js";
import { getTheme } from "../src/core/themes.js";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas } from "@napi-rs/canvas";

const W = 420, H = 960;

const baseSlide = {
  id: "qa-device",
  imageId: "img",
  text: { headline: "", eyebrow: "", subheadline: "" },
  background: { kind: "gradient", color: "#0b0c10", color2: "#111115", decorate: true },
  device: { style: "iphone", shadow: 1, zoom: 1, offsetY: 0 },
  layout: { textPlacement: "top", deviceAlign: 0, deviceScale: 0.85, tilt: 0 }
};

async function main() {
  registerFonts();
  const theme = getTheme("aurora-clean");
  const out = join(process.cwd(), "test-output", "devices");
  await mkdir(out, { recursive: true });

  for (const [id, model] of Object.entries(DEVICES)) {
    const screenW = 400;
    const screenH = Math.round(screenW / model.screenAspect);
    const c = createCanvas(screenW, screenH);
    const cx = c.getContext("2d");
    cx.fillStyle = model.bodyColor === "#242424" ? "#d0d0d0" : "#111111";
    cx.fillRect(0, 0, screenW, screenH);
    cx.strokeStyle = "#ffffff";
    cx.lineWidth = 4;
    cx.strokeRect(8, 8, screenW - 16, screenH - 16);
    cx.fillStyle = "#ffffff";
    cx.font = `bold ${Math.round(screenW / 16)}px sans-serif`;
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillText(model.name, screenW / 2, screenH / 2);

    const img = { id: "img_" + id, name: model.name, src: c.toDataURL("image/png"), width: screenW, height: screenH };
    const slide = { ...baseSlide, imageId: img.id };

    const png = await renderToPng({ slide, theme, width: W, height: H, image: img });
    await writeFile(join(out, id + ".png"), png);
    console.log("wrote " + id + ".png (" + model.name + ")");
  }
  console.log("done");
}

main().catch((e) => { console.error(e); process.exit(1); });
