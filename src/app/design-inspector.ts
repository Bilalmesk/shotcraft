import { ADAPTIVE_LAYOUTS, backgroundLayers, boundedRegion, FULL_REGION, forTarget } from "../core/auto-design.js";
import { findTarget } from "../core/specs.js";
import type { AdaptiveLayout, BackgroundLayer, Region, Slide, SlideDesign } from "../core/types.js";
import type { Store } from "./store.js";
import { fileToImage } from "./images.js";
import { toast } from "./toast.js";
import { checkbox, field, select } from "./ui.js";
import { el } from "./util.js";

const compositions = [
  { value: "centered", label: "Centered hero" },
  { value: "feature", label: "Feature detail" },
  { value: "immersive", label: "Immersive capture" },
  { value: "editorial", label: "Editorial offset" }
];
const names = [
  ["x", "Left"], ["y", "Top"], ["w", "Width"], ["h", "Height"]
] as const;

function decimal(value: number, min: number, max: number, change: (number: number) => void) {
  const input = el("input", { class: "input", type: "number", min: String(min), max: String(max), value: String(Number(value.toFixed(3))), step: ".01" }) as HTMLInputElement;
  input.addEventListener("change", () => {
    if (!input.validity.badInput && input.value) change(Math.max(min, Math.min(max, Number(input.value))));
  });
  return input;
}

function color(value: string, change: (hex: string) => void) {
  const input = el("input", { type: "color", value }) as HTMLInputElement;
  input.addEventListener("change", () => change(input.value));
  return input;
}

function detail(title: string, body: HTMLElement) {
  return el("details", { class: "design-detail" }, el("summary", {}, title), body);
}

function coordinates(region: Region, onChange: (value: Region) => void, canvasLayer = false) {
  const row = el("div", { class: "design-coordinates" });
  for (const [key, label] of names) {
    const axis = key === "x" || key === "y";
    row.append(field(label, decimal(region[key], axis ? (canvasLayer ? -2 : 0) : .01, canvasLayer ? (axis ? 2 : 3) : 1,
      (value) => onChange({ ...region, [key]: value }))));
  }
  return row;
}

export function paintAdaptiveDesign(root: HTMLElement, store: Store, slide: Slide) {
  const state = store.get();
  const direction = state.project.direction;
  const design = slide.design!;
  const set = (patch: Partial<SlideDesign>) => store.patchSlide((s) => ({ ...s, design: { ...s.design!, ...patch } }));
  const changeLayer = (index: number, patch: Partial<BackgroundLayer>) => set({
    layers: design.layers.map((layer, i) => i === index ? { ...layer, ...patch } : layer)
  });
  const bg = (patch: Partial<Slide["background"]>) => store.patchSlide((s) => ({ ...s, background: { ...s.background, ...patch } }));
  const alternate = el("button", { type: "button", class: "btn sm" }, "Try another composition");
  alternate.addEventListener("click", () => {
    const choices: readonly AdaptiveLayout[] = design.emphasis ? ADAPTIVE_LAYOUTS : ADAPTIVE_LAYOUTS.filter((value) => value !== "feature");
    const next = choices[(choices.indexOf(design.composition) + 1) % choices.length]!;
    const accent = direction?.palette.accent;
    const generated = accent && JSON.stringify(design.layers) === JSON.stringify(backgroundLayers(design.composition, accent, state.activeSlide));
    set({ composition: next, layers: generated ? backgroundLayers(next, accent, state.activeSlide) : design.layers });
  });
  const crop = design.source ?? FULL_REGION;
  const current = design.emphasis;
  const emphasis = current ?? { source: { x: .12, y: .26, w: .76, h: .23 }, scale: 1.2, side: "right" as const };
  const emphasisPanel = el("div", {},
    checkbox("Show authentic UI detail", !!current, (checked) => set({ emphasis: checked ? emphasis : undefined })));
  if (current) {
    emphasisPanel.append(
      coordinates(current.source, (source) => set({ emphasis: { ...current, source: boundedRegion(source) } })),
      field("Callout side", select([{ value: "left", label: "Left" }, { value: "right", label: "Right" }], current.side,
        (side) => set({ emphasis: { ...current, side: side as "left" | "right" } }))),
      field("Magnification", decimal(current.scale, .4, 2, (scale) => set({ emphasis: { ...current, scale } }))));
  }
  const cropPanel = el("div", {}, coordinates(crop, (region) => set({ source: boundedRegion(region) })));
  const resetCrop = el("button", { type: "button", class: "btn sm" }, "Reset crop");
  resetCrop.addEventListener("click", () => set({ source: undefined }));
  cropPanel.append(resetCrop);
  const focal = design.focal ?? { x: .5, y: .5 };
  cropPanel.append(el("div", { class: "design-fields" },
    field("Zoom focal X", decimal(focal.x, 0, 1, (x) => set({ focal: { ...focal, x } }))),
    field("Zoom focal Y", decimal(focal.y, 0, 1, (y) => set({ focal: { ...focal, y } })))));
  const backdrop = el("div", {},
    el("div", { class: "design-fields" },
      field("Background start", color(slide.background.color, (value) => bg({ color: value }))),
      field("Background end", color(slide.background.color2 ?? slide.background.color, (value) => bg({ color2: value, kind: "gradient" })))),
    field("Gradient angle", decimal(slide.background.angle ?? 125, 0, 360, (angle) => bg({ angle, kind: "gradient" }))));
  for (const [i, layer] of design.layers.entries()) {
    const remove = el("button", { class: "btn sm", type: "button" }, "Remove layer");
    remove.addEventListener("click", () => set({ layers: design.layers.filter((_, index) => index !== i) }));
    backdrop.append(detail(`Layer ${i + 1} · ${layer.kind}`, el("div", {},
      field("Layer shape", select(["wash", "panel", "arc", "artwork"].map((value) => ({ value, label: value })), layer.kind,
        (value) => changeLayer(i, { kind: value as BackgroundLayer["kind"] }))),
      ...(layer.kind === "artwork" ? [artworkInput((src) => changeLayer(i, { src }))] :
        [field("Layer color", color(layer.color ?? direction?.palette.accent ?? "#8388aa", (value) => changeLayer(i, { color: value })))]),
      field("Opacity", decimal(layer.opacity, 0, 1, (opacity) => changeLayer(i, { opacity }))),
      coordinates(layer.region, (region) => changeLayer(i, { region }), true),
      remove)));
  }
  const add = el("button", { type: "button", class: "btn sm" }, "Add background layer");
  add.addEventListener("click", () => set({ layers: [...design.layers, {
    kind: "panel", region: { x: .08, y: .4, w: .84, h: .5 }, opacity: .14
  }] }));
  backdrop.append(add);

  const target = findTarget(state.targetId);
  root.append(
    field("Composition", select(compositions, design.composition, (value) => set({ composition: value as AdaptiveLayout }))),
    alternate,
    detail("Background layers", backdrop),
    detail("Source crop and focal point", cropPanel),
    detail("Floating detail card", emphasisPanel)
  );
  if (direction) {
    const type = ["Inter", "Space Grotesk", "DM Serif Display", "Playfair Display", "Poppins", "Archivo Black", "JetBrains Mono"];
    const setFont = (role: "headline" | "body", value: string) => store.patchProject({
      direction: { ...direction, fonts: { ...direction.fonts, [role]: value },
        headlineWeight: role === "headline" ? ["Archivo Black", "DM Serif Display"].includes(value) ? 400 : 700 : direction.headlineWeight }
    });
    root.append(detail("Deck typography", el("div", {},
      field("Headline family", select(type.map((value) => ({ value, label: value })), direction.fonts.headline, (value) => setFont("headline", value))),
      field("Supporting family", select(type.map((value) => ({ value, label: value })), direction.fonts.body, (value) => setFont("body", value))),
      field("Headline weight", decimal(direction.headlineWeight, 100, 900, (value) => store.patchProject({
        direction: { ...direction, headlineWeight: Math.round(value / 100) * 100 }
      }))))));
  }
  if (target) {
    const format = design.targets?.[target.id];
    const targetPatch = (patch: NonNullable<SlideDesign["targets"]>[string]) =>
      set({ targets: { ...design.targets, [target.id]: { ...format, ...patch } } });
    const targetBox = format?.devicePlacement ?? design.devicePlacement;
    const reset = el("button", { type: "button", class: "btn sm" }, "Reset this format");
    reset.addEventListener("click", () => {
      const targets = { ...design.targets };
      delete targets[target.id];
      set({ targets });
    });
    root.append(detail(`${target.label} overrides`, el("div", {},
      field("Format composition", select([{ value: "", label: "Use slide composition" }, ...compositions], format?.composition ?? "",
        (value) => targetPatch({ composition: value ? value as AdaptiveLayout : undefined }))),
      field("Format device", select(["iphone", "android", "ipad", "mac", "frameless"].map((value) => ({ value, label: value })),
        forTarget(slide, target).device.style, (value) => targetPatch({ device: { style: value as Slide["device"]["style"], model: undefined } }))),
      checkbox("Position device manually", !!targetBox, (enabled) => targetPatch({
        devicePlacement: enabled ? { x: .08, y: .32, w: .84, h: .6 } : undefined
      })),
      ...(targetBox ? [coordinates(targetBox, (value) => targetPatch({ devicePlacement: boundedRegion(value) }))] : []),
      reset)));
  }
}

function artworkInput(onChange: (src: string) => void) {
  const input = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", class: "input" }) as HTMLInputElement;
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) void fileToImage(file).then((image) => onChange(image.src)).catch((error) => toast((error as Error).message, true));
  });
  return field("Supporting image", input);
}
