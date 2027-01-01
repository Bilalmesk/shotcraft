import { createDesign, forTarget, projectTheme, targetSlides } from "../core/auto-design.js";
import { getTheme } from "../core/themes.js";
import { EXPORT_TARGETS, findTarget } from "../core/specs.js";
import type { CreativeDirection, ProjectFile, ScreenshotImage } from "../core/types.js";
import { analyzeImage, fileToImage } from "./images.js";
import { paintPreview } from "./preview.js";
import { downloadBlob, renderToBlob } from "./render-browser.js";
import type { Store } from "./store.js";
import { toast } from "./toast.js";
import { el, slug } from "./util.js";
import { field, icon, openModal, select } from "./ui.js";

const imageAccept = "image/png,image/jpeg,image/webp";

function control<T extends HTMLInputElement | HTMLTextAreaElement>(tag: "input" | "textarea", name: string, attrs: Record<string, string> = {}) {
  return el(tag, { name, class: tag === "textarea" ? "textarea" : "input", ...attrs }) as T;
}

export function openAutoDesign(store: Store) {
  const { project, targetId } = store.get();
  const existing = project.direction;
  const captures = control<HTMLInputElement>("input", "screenshots", { type: "file", accept: imageAccept, multiple: "" });
  const iconInput = control<HTMLInputElement>("input", "icon", { type: "file", accept: imageAccept });
  const name = control<HTMLInputElement>("input", "appName", { value: project.name === "My app" ? "" : project.name });
  const previousHeadline = project.slides[0]?.text.headline;
  const retainedBenefit = existing && previousHeadline !== project.name ? previousHeadline : undefined;
  const benefit = control<HTMLInputElement>("input", "benefit", { maxlength: "140", value: existing?.firstBenefit ?? retainedBenefit ?? "" });
  const description = control<HTMLTextAreaElement>("textarea", "description", { rows: "2", maxlength: "420" });
  description.value = existing?.description ?? "";
  const locale = control<HTMLInputElement>("input", "locale", { value: existing?.locale ?? "en", maxlength: "40", autocapitalize: "none", spellcheck: "false" });
  const count = control<HTMLInputElement>("input", "count", { type: "number", min: "1", max: "10", placeholder: "Automatic" });
  const tone = select([
    { value: "auto", label: "Match the app" },
    { value: "light", label: "Light backdrop" },
    { value: "dark", label: "Dark backdrop" }
  ], existing?.tone ?? "auto", () => {});
  tone.name = "tone";
  const selected = new Set(existing?.targets ?? [targetId === "play-feature" ? "play-phone" : targetId]);
  const targets = el("fieldset", { class: "design-targets" }, el("legend", {}, "Store formats"));
  for (const t of EXPORT_TARGETS) {
    const input = el("input", { name: "target", type: "checkbox", value: t.id }) as HTMLInputElement;
    input.checked = selected.has(t.id);
    input.addEventListener("change", () => input.checked ? selected.add(t.id) : selected.delete(t.id));
    targets.append(el("label", { class: "check" }, input, t.label));
  }
  const countAvailable = project.images.filter((img) => !img.example && img.id !== existing?.iconId).length;
  if (countAvailable === 0) captures.required = true;
  const status = el("p", { role: "status", class: "hint" }, countAvailable ? `${countAvailable} local captures available.` : "Choose or drop screenshots onto the file picker.");
  const run = el("button", { class: "btn primary", type: "submit" }, icon("wand", 16), "Generate design") as HTMLButtonElement;
  const form = el("form", { class: "design-form", "aria-label": "Auto Design settings" },
    field("Screenshots", captures),
    el("div", { class: "design-fields" }, field("App name", name), field("App icon (optional)", iconInput)),
    field("Product description (optional)", description),
    field("Main benefit (optional)", benefit),
    el("div", { class: "design-fields" }, field("Language tag", locale), field("Screenshot count", count)),
    field("Backdrop tone", tone),
    targets,
    status,
    el("div", { class: "design-footer" }, run));
  const modal = openModal("Auto Design", "Create a coordinated set from your captures. All processing stays on this device.", form, null, { wide: true });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    run.disabled = true;
    status.textContent = "Analyzing screenshots and composing the set…";
    try {
      if (!selected.size) throw new Error("Choose at least one store format.");
      const newImages = await Promise.all(Array.from(captures.files ?? [], fileToImage));
      const newIcon = iconInput.files?.[0] ? await fileToImage(iconInput.files[0]) : undefined;
      const appName = name.value.trim() || project.name;
      const images = [...project.images.filter((item) => !item.example && (item.id !== existing?.iconId || !newIcon)), ...newImages];
      if (newIcon) images.push(newIcon);
      const analyses = Object.fromEntries(await Promise.all(images.map(async (image) => [image.id, await analyzeImage(image)] as const)));
      const generated = createDesign({ ...project, name: appName, images }, analyses, {
        description: description.value.trim() || undefined,
        firstBenefit: benefit.value.trim(),
        tone: tone.value as CreativeDirection["tone"],
        locale: locale.value.trim() || "en",
        count: count.value ? Number(count.value) : undefined,
        iconId: newIcon?.id ?? existing?.iconId,
        targets: [...selected]
      });
      if (!modal.root.isConnected) return;
      store.update({ project: generated, activeSlide: 0, targetId: [...selected][0], showGuides: false });
      modal.close();
      toast(`${generated.slides.length} slide${generated.slides.length === 1 ? "" : "s"} designed`);
    } catch (error) {
      status.textContent = (error as Error).message;
      run.disabled = false;
    }
  });
}

export function saveEditableProject(project: ProjectFile) {
  const data = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  downloadBlob(data, `${slug(project.name)}.shotcraft.json`);
}

const embedded = /^data:image\/(?:png|jpeg|webp|avif|gif);base64,/i;

export async function openEditableProject(store: Store, file: File) {
  const { projectSchema } = await import("../core/design-schema.js");
  const project = projectSchema.parse(JSON.parse(await file.text()));
  const sources = project.images.flatMap(({ src, previewSrc }) => previewSrc ? [src, previewSrc] : [src]);
  for (const slide of project.slides) {
    const layers = [slide.design?.layers, ...Object.values(slide.design?.targets ?? {}).map((target) => target.layers)];
    for (const layer of layers.flatMap((items) => items ?? [])) if (layer.src) sources.push(layer.src);
  }
  if (sources.some((src) => !embedded.test(src))) throw new Error("This project references external files. Save a project with embedded images to open it in Studio.");
  store.update({ project, activeSlide: 0, targetId: project.direction?.targets[0] ?? store.get().targetId, showGuides: false });
}

export function openDeck(store: Store) {
  const state = store.get();
  const target = findTarget(state.targetId);
  if (!target) return;
  const grid = el("div", { class: "design-deck" });
  const modal = openModal("Review set", `${target.label} · 160px-wide previews`, grid, null, { wide: true });
  for (const [i, slide] of targetSlides(state.project, target).entries()) {
    const canvas = el("canvas") as HTMLCanvasElement;
    const button = el("button", { type: "button", class: "design-review-item" },
      canvas, el("span", {}, slide.text.headline || `Slide ${i + 1}`));
    button.addEventListener("click", () => {
      store.update({ activeSlide: i });
      modal.close();
    });
    grid.append(button);
    void paintPreview(canvas, state, i, Math.round(160 * Math.max(target.height / target.width, 1)))
      .catch((error) => toast((error as Error).message, true));
  }
}

export async function openFullPreview(store: Store) {
  const { project, targetId, activeSlide } = store.get();
  const target = findTarget(targetId);
  if (!target) return;
  const slides = targetSlides(project, target);
  const slide = slides[activeSlide] ?? slides[0];
  if (!slide) return;
  const loading = el("p", { role: "status" }, "Rendering full resolution…");
  const body = el("div", { class: "design-full" }, loading);
  let url: string | undefined;
  const modal = openModal("Full-resolution preview", `${target.width} × ${target.height} · scroll to inspect the original pixels`, body, null,
    { wide: true, onClose: () => { if (url) URL.revokeObjectURL(url); } });
  try {
    const blob = await renderToBlob({
      slide: forTarget(slide, target), theme: projectTheme(project, getTheme(project.themeId)),
      width: target.width, height: target.height, imageSrc: project.images.find((img: ScreenshotImage) => img.id === slide.imageId)?.src,
      locale: project.direction?.locale, featureGraphic: target.id === "play-feature"
    });
    if (!modal.root.isConnected) return;
    url = URL.createObjectURL(blob);
    body.replaceChildren(el("img", { src: url, width: String(target.width), height: String(target.height), alt: slide.text.headline || "Store screenshot" }));
  } catch (error) {
    loading.textContent = (error as Error).message;
  }
}
