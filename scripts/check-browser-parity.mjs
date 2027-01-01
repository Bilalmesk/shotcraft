import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import JSZip from "jszip";

const root = resolve(process.argv[2] ?? "test-output/auto-design");
const dims = { "play-phone": [1080, 1920], "iphone-6.9": [1320, 2868], "play-feature": [1024, 500] };
const apps = ["pine-ledger", "fieldnote", "stillroom"];

function verifyPng(bytes, target) {
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], dims[target]);
  assert.equal(bytes[24], 8, "expected 8-bit");
  assert.equal(bytes[25], 2, "expected RGB without alpha");
}

async function pixels(data, width) {
  const img = await loadImage(data);
  const height = Math.round(width * img.height / img.width);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}

function compare(a, b) {
  assert.equal(a.length, b.length);
  let absolute = 0;
  let different = 0;
  for (let i = 0; i < a.length; i += 4) {
    const r = Math.abs(a[i] - b[i]);
    const g = Math.abs(a[i + 1] - b[i + 1]);
    const bDelta = Math.abs(a[i + 2] - b[i + 2]);
    absolute += r + g + bDelta;
    if (Math.max(r, g, bDelta) > 30) different++;
  }
  return { mean: absolute / (a.length * .75), changed: different / (a.length / 4) };
}

let files = 0;
for (const app of apps) {
  const dir = join(root, app);
  const browser = await JSZip.loadAsync(await readFile(join(dir, "studio.zip")));
  const mcp = await JSZip.loadAsync(await readFile(join(dir, "exports", "screenshots.zip")));
  const collect = (zip) => Object.values(zip.files).filter((entry) => !entry.dir)
    .sort((a, b) => a.name.localeCompare(b.name));
  const studioEntries = collect(browser);
  const mcpEntries = collect(mcp);
  assert.deepEqual(studioEntries.map((f) => f.name.match(/^([^/]+\/\d+).*\.png$/)?.[1]),
    mcpEntries.map((f) => f.name.match(/^([^/]+\/\d+).*\.png$/)?.[1]));
  for (const [i, entry] of studioEntries.entries()) {
    const target = entry.name.split("/")[0];
    const [a, b] = await Promise.all([entry.async("nodebuffer"), mcpEntries[i].async("nodebuffer")]);
    verifyPng(a, target);
    verifyPng(b, target);
    for (const width of [160, dims[target][0]]) {
      const [left, right] = await Promise.all([pixels(a, width), pixels(b, width)]);
      const { mean, changed } = compare(left, right);
      console.log(`${app} ${entry.name} @ ${width}px · mean RGB difference ${mean.toFixed(2)}/255 · ${(changed * 100).toFixed(2)}% above 30`);
      assert.ok(mean < 3 && changed < .05, `Unusually different composition: ${app}/${entry.name}`);
    }
    files++;
  }
}
console.log(`${files} matching RGB PNGs across Studio and MCP at full size and thumbnail size.`);
