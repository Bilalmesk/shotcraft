import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import JSZip from "jszip";

const output = resolve(process.argv[2] ?? "test-output/auto-design");
const assets = join(output, "assets");
await mkdir(assets, { recursive: true });
const image = await loadImage(await readFile(process.argv[3] ?? join(assets, "lake.jpg")));
GlobalFonts.registerFromPath(resolve("public/fonts/Inter-Variable.ttf"), "Inter");
GlobalFonts.registerFromPath(resolve("public/fonts/DMSerifDisplay-Regular.ttf"), "DM Serif Display");
GlobalFonts.registerFromPath(resolve("public/fonts/NotoSansArabic-Variable.ttf"), "Noto Sans Arabic");

function text(ctx, value, x, y, size, fill, weight = 500, family = "Inter") {
  ctx.fillStyle = fill;
  ctx.font = `${weight} ${size}px "${family}"`;
  ctx.fillText(value, x, y);
}

function box(ctx, x, y, w, h, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function phone(background) {
  const canvas = createCanvas(900, 1950);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 900, 1950);
  return { canvas, ctx };
}

function bars(ctx, color, labels, active = 0) {
  text(ctx, "9:41", 60, 75, 32, color, 700);
  box(ctx, 770, 46, 65, 29, 11, color);
  for (const [i, label] of labels.entries()) {
    const x = 62 + i * 217;
    circle(ctx, x + 33, 1797, 12, color);
    text(ctx, label, x, 1855, 24, color, active === i ? 800 : 500);
  }
  box(ctx, 330, 1908, 240, 9, 5, color);
}

function pineLedger(activity = false) {
  const { canvas, ctx } = phone("#f2f3e9");
  const ink = "#17382a", muted = "#567467", mint = "#bde9a1";
  bars(ctx, ink, ["Overview", "Activity", "Budgets", "Profile"], Number(activity));
  text(ctx, "PINE LEDGER", 62, 171, 31, muted, 800);
  text(ctx, activity ? "Recent activity" : "Your spending", 62, 264, 68, ink, 800);
  text(ctx, "November 2026", 63, 333, 34, muted);
  if (!activity) {
    box(ctx, 59, 404, 782, 544, 39, "#214b37");
    text(ctx, "TOTAL THIS MONTH", 106, 493, 27, "#d1efbd", 700);
    text(ctx, "$1,284.30", 103, 605, 78, "#f7fff4", 800);
    for (const [i, val] of [124, 162, 144, 210, 176, 144, 236, 177, 204].entries()) {
      box(ctx, 106 + i * 77, 874 - val, 49, val, 12, i === 6 ? "#e5fa8d" : mint);
    }
    text(ctx, "Spending by category", 62, 1056, 41, ink, 750);
    for (const [i, row] of [["Groceries", "$426.00", "#d3f1a2"], ["Transport", "$228.70", "#b0dcab"], ["Dining", "$187.20", "#f2df97"], ["Subscriptions", "$78.40", "#d8e6cc"]].entries()) {
      const y = 1105 + i * 139;
      box(ctx, 59, y, 782, 117, 23, "#fcfdf7");
      circle(ctx, 113, y + 60, 22, row[2]);
      text(ctx, row[0], 157, y + 71, 33, ink, 650);
      text(ctx, row[1], 640, y + 71, 32, ink, 700);
    }
  } else {
    box(ctx, 59, 388, 782, 99, 23, "#e0eadb");
    text(ctx, "Search transactions", 94, 448, 31, muted);
    for (const [i, row] of [["Market Hall", "Groceries", "$62.40"], ["City Transit", "Transport", "$14.50"], ["North Bean", "Dining", "$9.80"], ["Paper & Pine", "Shopping", "$23.00"], ["Co-op Market", "Groceries", "$39.60"], ["Trail Cinema", "Entertainment", "$16.00"], ["Moss Studio", "Subscriptions", "$8.00"]].entries()) {
      const y = 536 + i * 166;
      box(ctx, 59, y, 782, 141, 29, "#fcfdf7");
      box(ctx, 94, y + 37, 69, 69, 20, i % 2 ? "#d6e9d1" : mint);
      text(ctx, row[0].slice(0, 1), 114, y + 82, 28, ink, 800);
      text(ctx, row[0], 201, y + 60, 35, ink, 750);
      text(ctx, row[1], 201, y + 109, 28, muted);
      text(ctx, row[2], 657, y + 81, 32, ink, 700);
    }
  }
  return canvas;
}

function fieldnote() {
  const { canvas, ctx } = phone("#222a20");
  ctx.fillStyle = "#253324";
  ctx.fillRect(0, 0, 900, 1950);
  const scale = Math.max(900 / image.width, 1590 / image.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 900, 1586);
  ctx.clip();
  ctx.drawImage(image, (900 - image.width * scale) / 2, 0, image.width * scale, image.height * scale);
  const shade = ctx.createLinearGradient(0, 0, 0, 1586);
  shade.addColorStop(0, "#1019129c");
  shade.addColorStop(.4, "#18221900");
  shade.addColorStop(1, "#152117f0");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 900, 1586);
  ctx.restore();
  text(ctx, "FIELDNOTE", 59, 169, 33, "#eff3da", 800);
  text(ctx, "SOUTH TYROL · ITALY", 62, 1188, 29, "#e5f3b4", 700);
  text(ctx, "Lago di Braies", 54, 1335, 101, "#ffffff", 400, "DM Serif Display");
  text(ctx, "Lakeside loop  ·  3.6 km", 62, 1426, 33, "#edf0dc", 550);
  box(ctx, 61, 1500, 778, 115, 58, "#d5df88");
  text(ctx, "View trail details", 284, 1572, 34, "#213222", 800);
  bars(ctx, "#f5f6e8", ["Discover", "Saved", "Map", "Profile"]);
  return canvas;
}

function stillroom() {
  const { canvas, ctx } = phone("#1d1729");
  bars(ctx, "#eae0f5", ["Today", "Sessions", "History", "Profile"]);
  text(ctx, "STILLROOM", 60, 174, 34, "#d9aaf5", 750);
  text(ctx, "Focus session", 57, 328, 77, "#faefff", 750);
  const glow = ctx.createRadialGradient(451, 858, 20, 451, 858, 420);
  glow.addColorStop(0, "#5c3b70");
  glow.addColorStop(1, "#241b32");
  circle(ctx, 449, 859, 356, glow);
  ctx.strokeStyle = "#d9aaf5";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(449, 859, 304, -Math.PI * .48, Math.PI * 1.05);
  ctx.stroke();
  ctx.textAlign = "center";
  text(ctx, "25:00", 449, 875, 153, "#faf0ff", 500);
  text(ctx, "FOCUS", 449, 956, 35, "#dfb9f2", 700);
  box(ctx, 125, 1310, 650, 123, 60, "#dfb7f7");
  text(ctx, "Start session", 450, 1387, 41, "#281c32", 800);
  text(ctx, "25 min focus   ·   5 min rest", 450, 1580, 31, "#d2bedf");
  return canvas;
}

function icon(inner, outer) {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext("2d");
  box(ctx, 0, 0, 256, 256, 0, outer);
  circle(ctx, 128, 128, 81, inner);
  circle(ctx, 148, 105, 44, outer);
  return canvas;
}

async function fixture(name, canvas) {
  const path = join(assets, name + ".png");
  await writeFile(path, canvas.toBuffer("image/png"));
  return path;
}

const examples = [
  {
    name: "Pine Ledger", slug: "pine-ledger", count: 2, locale: "en",
    paths: [await fixture("pine-overview", pineLedger()), await fixture("pine-activity", pineLedger(true))],
    iconPath: await fixture("pine-icon", icon("#365e42", "#e4f2d1")),
    evidence: [
      { imageId: "capture-1", role: "lead", visual: "detailed", purpose: "Understand spending", evidence: "Total this month and category totals", headline: "See where your\nmoney goes", region: { x: .07, y: .22, w: .86, h: .25 } },
      { imageId: "capture-2", role: "support", visual: "detailed", purpose: "Find a transaction", evidence: "Search transactions field above the activity list", headline: "Find any\ntransaction faster", subheadline: "Search a clean, categorized list." }
    ]
  },
  {
    name: "Fieldnote", slug: "fieldnote", count: 1, locale: "en",
    paths: [await fixture("fieldnote-trail", fieldnote())],
    iconPath: await fixture("fieldnote-icon", icon("#d5df88", "#253324")),
    evidence: [{ imageId: "capture-1", role: "lead", visual: "photographic", purpose: "Discover a trail", evidence: "Lago di Braies trail with a photo and distance", headline: "Find your next\nlakeside walk", subheadline: "Explore trails before you head out." }]
  },
  {
    name: "Stillroom", slug: "stillroom", count: 1, locale: "ar",
    paths: [await fixture("stillroom-timer", stillroom())],
    iconPath: await fixture("stillroom-icon", icon("#dfb7f7", "#241a31")),
    evidence: [{ imageId: "capture-1", role: "lead", visual: "quiet", purpose: "Begin a timed focus session", evidence: "The timer is set to 25 minutes", headline: "امنح عملك خمسًا وعشرين دقيقة\nمن التركيز", subheadline: "اضبط المؤقت وابدأ جلسة تركيز." }]
  }
];

function checkPng(bytes, width, height) {
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[24], bytes[25]], [width, height, 8, 2]);
  assert.ok(bytes.length > 5000, "render must exceed 5 KB");
}

async function comparison(paths, outputs, outPath) {
  const originals = await Promise.all(paths.map(async (path) => loadImage(await readFile(path))));
  const designs = await Promise.all(outputs.map(async (path) => loadImage(await readFile(path))));
  const columns = Math.max(paths.length, outputs.length);
  const canvas = createCanvas(columns * 180 + 28, 808);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#131821";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text(ctx, "SOURCE CAPTURES", 22, 30, 14, "#f0f5f6", 750);
  text(ctx, "DESIGNED · PLAY", 22, 461, 14, "#f0f5f6", 750);
  for (const [i, source] of originals.entries()) ctx.drawImage(source, 22 + i * 180, 49, 160, 160 * source.height / source.width);
  for (const [i, design] of designs.entries()) ctx.drawImage(design, 22 + i * 180, 480, 160, 160 * design.height / design.width);
  await writeFile(outPath, canvas.toBuffer("image/png"));
}

const server = spawn(process.execPath, ["mcp/dist/server.mjs"], { stdio: ["pipe", "pipe", "inherit"] });
const lines = createInterface({ input: server.stdout });
let messageId = 0;
const inflight = new Map();
lines.on("line", (line) => {
  const message = JSON.parse(line);
  inflight.get(message.id)?.(message);
});
async function rpc(method, params) {
  const id = ++messageId;
  const response = await new Promise((done, fail) => {
    const timeout = setTimeout(() => { inflight.delete(id); fail(new Error(`MCP timed out: ${method}`)); }, 90000);
    inflight.set(id, (message) => { clearTimeout(timeout); inflight.delete(id); done(message); });
    server.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
  assert.ok(!response.error, JSON.stringify(response.error));
  return response.result;
}
async function call(name, args, imageExpected = false) {
  const res = await rpc("tools/call", { name, arguments: args });
  assert.ok(!res.isError, JSON.stringify(res.content));
  if (imageExpected) assert.ok(res.content.some(({ type, mimeType }) => type === "image" && mimeType === "image/png"));
  return JSON.parse(res.content.find(({ type }) => type === "text").text);
}

try {
  await rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "shotcraft-demo", version: "1" } });
  server.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  const list = await rpc("tools/list", {});
  assert.ok(list.tools.some(({ name }) => name === "review_design"));
  const prompt = await rpc("prompts/get", { name: "design_store_screenshots", arguments: { app: "Pine Ledger" } });
  assert.match(prompt.messages[0].content.text, /inspect_captures/);
  const legacyPath = join(output, "legacy-smoke.png");
  const legacy = await rpc("tools/call", { name: "render_slide", arguments: {
    theme: "midnight-pro", headline: "Your spending", screenshotPath: examples[0].paths[0],
    layout: { composition: "store" },
    width: 540, height: 960, out: legacyPath
  } });
  assert.ok(!legacy.isError, JSON.stringify(legacy.content));
  checkPng(await readFile(legacyPath), 540, 960);
  const compositions = new Set();
  for (const { slug, ...example } of examples) {
    const dir = join(output, slug);
    const inspected = await call("inspect_captures", { paths: example.paths }, true);
    assert.equal(inspected.captures[0].id, "capture-1");
    const sizes = ["play-phone", "iphone-6.9", ...(slug === "pine-ledger" ? ["play-feature"] : [])];
    const plan = await call("auto_design", { ...example, sizes, outDir: join(dir, "initial") }, true);
    assert.equal(plan.slides.length, example.count);
    const revision = {
      id: plan.slides[0].id,
      layout: { deviceScale: slug === "fieldnote" ? 1 : .97 },
      ...(slug === "pine-ledger" ? { design: { emphasis: { ...plan.slides[0].design.emphasis, scale: 1.35 } } } : {}),
      ...(slug === "fieldnote" ? { design: { source: { x: 0, y: .135, w: 1, h: .71 } } } : {})
    };
    const refined = await call("review_design", { projectPath: plan.projectPath, outDir: dir, size: "play-phone", patches: [revision] }, true);
    assert.deepEqual(refined.slides.slice(1), plan.slides.slice(1));
    assert.equal(refined.checks.length, example.count);
    for (const { metrics } of refined.checks) {
      assert.ok(metrics.copyContrast >= 4.5, "marketing copy must clear 4.5:1 contrast");
      assert.ok(metrics.headlineAt160 >= 11, "headline must stay readable at thumbnail size");
    }
    compositions.add(refined.slides[0].design.composition);
    const exported = await call("generate_screenshots", { projectPath: refined.projectPath, outDir: join(dir, "exports") });
    assert.equal(exported.paths.length, example.count * 2 + Number(sizes.includes("play-feature")));
    const zip = await JSZip.loadAsync(await readFile(exported.zipPath));
    for (const path of exported.paths) {
      const filename = path.split(/[\\/]/).slice(-2).join("/");
      const target = sizes.find((size) => filename.startsWith(size + "/"));
      const dimensions = target === "play-phone" ? [1080, 1920] : target === "play-feature" ? [1024, 500] : [1320, 2868];
      const png = await readFile(path);
      checkPng(png, ...dimensions);
      assert.deepEqual(await zip.file(filename).async("nodebuffer"), png);
    }
    const first = join(dir, "02-full-resolution.png");
    await call("render_slide", { projectPath: refined.projectPath, size: "play-phone", out: first });
    assert.deepEqual(await readFile(first), await readFile(exported.paths[0]));
    const preview = join(dir, "inspect-slide.png");
    await call("render_slide", { projectPath: refined.projectPath, size: "play-phone", preview: true, out: preview }, true);
    await comparison(example.paths, exported.paths.filter((path) => /play-phone/.test(path)), join(dir, "before-after.png"));
    console.log(`${example.name} · ${refined.slides.map((slide) => slide.design.composition).join(", ")} · ${exported.paths.length} validated PNGs · ${refined.projectPath}`);
  }
  assert.equal(compositions.size, 3);
} finally {
  server.stdin.end();
  server.kill();
}
