/**
 * ShotCraft — app entry. Assembles header, slide rail, preview stage and
 * inspector, wires the store and re-renders on change.
 */

import "./styles.css";
import { getTheme, THEMES } from "./core/themes.js";
import { applyTheme } from "./core/project.js";
import { Store } from "./app/store.js";
import type { EditorState } from "./app/store.js";
import { loadFonts } from "./app/fonts.js";
import { buildInspector } from "./app/inspector.js";
import { renderStage, renderThumb } from "./app/preview.js";
import { openThemeGallery } from "./app/theme-gallery.js";
import { openExportDialog } from "./app/export-dialog.js";
import { getTarget, allTargets } from "./app/targets.js";
import { sampleImage } from "./app/images.js";
import { el, debounce } from "./app/util.js";
import { icon, openModal } from "./app/ui.js";
import { toast } from "./app/toast.js";
import { openAutoDesign, openDeck, openEditableProject, openFullPreview, saveEditableProject } from "./app/auto-design.js";
import { targetSlides } from "./core/auto-design.js";

const store = new Store();

/* Seed a sample image once so the studio is useful on first visit. */
if (store.get().project.images.length === 0) {
  const sample = sampleImage();
  const project = store.get().project;
  store.update({
    project: {
      ...project,
      images: [sample],
      slides: project.slides.map((s, i) => (i === 0 ? { ...s, imageId: sample.id } : s))
    }
  }, { persist: false });
}

const app = document.getElementById("app")!;

const schedule = debounce(() => { void refreshAll(); }, 60);

/* ── Header ────────────────────────────────────────────────────────── */

const nameInput = el("input", {
  class: "project-name", value: store.get().project.name, "aria-label": "Project name",
  spellcheck: "false"
}) as HTMLInputElement;
nameInput.addEventListener("input", () => store.patchProject({ name: nameInput.value }));

const themeBtn = el("button", { class: "btn", type: "button" }, icon("palette", 16), "Themes");
themeBtn.addEventListener("click", () => {
  openThemeGallery(store.get(), (id) => {
    store.patchProject(applyTheme(store.get().project, id));
    schedule();
    toast(`“${getTheme(id).name}” applied`);
  });
});

const exportBtn = el("button", { class: "btn primary", type: "button" }, icon("download", 16), "Export");
exportBtn.addEventListener("click", () => openExportDialog(store.get()));

const autoBtn = el("button", { class: "btn auto-design-button", type: "button" }, icon("wand", 16), "Auto Design");
autoBtn.addEventListener("click", () => openAutoDesign(store));
const fileMenuButton = el("button", { class: "btn", type: "button", popovertarget: "project-actions" }, icon("folder", 16), "Project");
const fileInput = el("input", { type: "file", accept: ".json,application/json", hidden: "" }) as HTMLInputElement;
const openProject = el("button", { class: "btn ghost", type: "button" }, "Open project…");
const saveProject = el("button", { class: "btn ghost", type: "button" }, "Save editable project");
const fileMenu = el("div", { popover: "auto", id: "project-actions", class: "project-actions" }, openProject, saveProject, fileInput);
openProject.addEventListener("click", () => { fileMenu.hidePopover(); fileInput.click(); });
saveProject.addEventListener("click", () => { fileMenu.hidePopover(); saveEditableProject(store.get().project); });
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try { await openEditableProject(store, file); toast("Project opened"); }
  catch (error) { toast((error as Error).message, true); }
  finally { fileInput.value = ""; }
});

const helpBtn = el("button", { class: "btn icon ghost", type: "button", "aria-label": "About ShotCraft", title: "About" });
helpBtn.append(icon("info", 17));
helpBtn.addEventListener("click", () => openAbout());

const header = el("header", { class: "header" },
  el("div", { class: "brand" },
    el("span", { class: "mark" }, "S"),
    el("span", {}, "ShotCraft"),
    el("span", { class: "ver" }, "v1")
  ),
  nameInput,
  el("div", { class: "header-spacer" }),
  el("div", { class: "header-actions" }, autoBtn, fileMenuButton, themeBtn, helpBtn, exportBtn),
  fileMenu
);

/* ── Slide rail ────────────────────────────────────────────────────── */

const railBody = el("div", { class: "panel-body" });
const slidesList = el("div", { class: "slides-list" });
railBody.append(slidesList);

const addBtn = el("button", { class: "btn", type: "button" }, icon("plus", 16), "Add slide");
addBtn.addEventListener("click", () => { store.addSlide(); schedule(); });

const railActions = el("div", { class: "rail-actions" }, addBtn);
const rail = el("aside", { class: "panel left" },
  el("div", { class: "panel-head" },
    el("span", { class: "panel-title" }, "Screens"),
    el("span", { class: "hint slide-count" })
  ),
  railBody,
  railActions
);

function renderRail(state: EditorState) {
  slidesList.replaceChildren();
  const rendered = targetSlides(state.project, getTarget(state.targetId));
  const featureOnly = Boolean(state.project.direction && state.targetId === "play-feature");
  addBtn.toggleAttribute("disabled", featureOnly);
  rail.querySelector(".slide-count")!.textContent = String(rendered.length);
  rendered.forEach((slide, i) => {
    const canvas = el("canvas") as HTMLCanvasElement;
    const thumb = el("div", { class: "slide-thumb" }, canvas);

    const actions = el("div", { class: "slide-actions" });
    const dup = el("button", { class: "btn ghost", type: "button", "aria-label": `Duplicate slide ${i + 1}`, title: "Duplicate" });
    dup.append(icon("copy", 12));
    dup.addEventListener("click", (e) => { e.stopPropagation(); store.duplicateSlide(i); schedule(); });
    const del = el("button", { class: "btn ghost", type: "button", "aria-label": `Delete slide ${i + 1}`, title: "Delete" });
    del.append(icon("trash", 12));
    del.addEventListener("click", (e) => { e.stopPropagation(); store.removeSlide(i); schedule(); });

    const moveLeft = el("button", { class: "btn ghost", type: "button", "aria-label": `Move slide ${i + 1} earlier`, title: "Move up" });
    moveLeft.append(icon("chevronLeft", 12));
    moveLeft.addEventListener("click", (e) => { e.stopPropagation(); if (i > 0) { store.moveSlide(i, i - 1); schedule(); } });
    actions.append(moveLeft, dup, del);

    const item = el("button", {
      class: `slide-item${i === state.activeSlide ? " active" : ""}`,
      type: "button", draggable: "true", "data-index": String(i),
      "aria-label": `Slide ${i + 1}: ${slide.text.headline}`
    },
      thumb,
      el("div", { class: "slide-meta" },
        el("div", { class: "slide-num" }, `Slide ${i + 1}`),
        el("div", { class: "slide-head" }, slide.text.headline || "Untitled")
      )
    );
    item.addEventListener("click", () => { store.update({ activeSlide: i }); schedule(); });
    wireDrag(item, i);
    slidesList.append(el("div", { class: "slide-entry" }, item, ...(featureOnly ? [] : [actions])));
    void renderThumb(canvas, state, i).catch((error) => toast((error as Error).message, true));
  });
}

let dragIndex = -1;
function wireDrag(item: HTMLElement, index: number) {
  item.addEventListener("dragstart", () => { dragIndex = index; item.classList.add("dragging"); });
  item.addEventListener("dragend", () => { item.classList.remove("dragging"); });
  item.addEventListener("dragover", (e) => { e.preventDefault(); item.classList.add("drop-target"); });
  item.addEventListener("dragleave", () => item.classList.remove("drop-target"));
  item.addEventListener("drop", (e) => {
    e.preventDefault(); item.classList.remove("drop-target");
    if (dragIndex >= 0 && dragIndex !== index) { store.moveSlide(dragIndex, index); schedule(); }
    dragIndex = -1;
  });
}

/* ── Stage ─────────────────────────────────────────────────────────── */

const stageCanvas = el("canvas") as HTMLCanvasElement;
const guides = el("div", { class: "guides" });
const stageWrap = el("div", { class: "stage-canvas" }, stageCanvas, guides);

function renderGuides(state: EditorState) {
  guides.replaceChildren();
  guidesToggle.setAttribute("aria-pressed", String(state.showGuides));
  if (!state.showGuides) return;
  guides.append(
    el("div", { class: "safe" }),
    el("div", { class: "center-x" }),
    el("div", { class: "center-y" })
  );
}

const targets = allTargets();
const platformSeg = el("div", { class: "seg", role: "group", "aria-label": "Device size" });
const sizeSelect = el("select", { class: "select", "aria-label": "Store format" }) as HTMLSelectElement;
for (const t of targets) sizeSelect.append(el("option", { value: t.id }, t.label));
sizeSelect.addEventListener("change", () => {
  store.update({ targetId: sizeSelect.value, activeSlide: sizeSelect.value === "play-feature" ? 0 : store.get().activeSlide });
});

function renderTargetSeg(state: EditorState) {
  platformSeg.replaceChildren();
  const groups: { key: "ios" | "android" | "mac"; label: string }[] = [
    { key: "ios", label: "iOS" },
    { key: "android", label: "Android" },
    { key: "mac", label: "Mac" }
  ];
  for (const g of groups) {
    const first = targets.find((t) => t.platform === g.key);
    if (!first) continue;
    const b = el("button", {
      type: "button",
      "aria-pressed": String(getTarget(state.targetId).platform === g.key)
    }, g.label);
    b.addEventListener("click", () => { store.update({ targetId: first.id }); schedule(); });
    platformSeg.append(b);
  }
  sizeSelect.value = state.targetId;
}

const guidesToggle = el("button", { class: "btn sm ghost", type: "button" }, icon("grid", 15), "Guides");
guidesToggle.addEventListener("click", () => {
  const v = !store.get().showGuides;
  store.update({ showGuides: v });
  guidesToggle.setAttribute("aria-pressed", String(v));
  renderGuides(store.get());
});

const reviewBtn = el("button", { class: "btn sm ghost", type: "button" }, icon("layers", 15), "Review set");
reviewBtn.addEventListener("click", () => openDeck(store));
const fullBtn = el("button", { class: "btn sm ghost", type: "button" }, icon("eye", 15), "Full size");
fullBtn.addEventListener("click", () => { void openFullPreview(store); });
const stageBar = el("div", { class: "stage-bar" },
  el("div", { class: "stage-format" }, platformSeg, sizeSelect),
  el("div", { class: "stage-actions" }, reviewBtn, fullBtn, guidesToggle));
const stageFoot = el("div", { class: "stage-foot" });
const stage = el("div", { class: "stage" },
  stageBar,
  el("div", { class: "stage-canvas-wrap" }, stageWrap),
  stageFoot
);

function renderStageChrome(state: EditorState) {
  const t = getTarget(state.targetId);
  stageWrap.style.setProperty("--preview-ratio", String(t.width / t.height));
  const count = targetSlides(state.project, t).length;
  stageFoot.replaceChildren(
    el("span", {}, `EXPORT ${t.width} × ${t.height}`),
    el("span", { style: "opacity:.5" }, "·"),
    el("span", {}, `${count} slide${count === 1 ? "" : "s"}`),
    el("span", { style: "flex:1" }),
    el("span", { class: "hint" }, state.project.direction ? "Auto Design" : getTheme(state.project.themeId).name)
  );
}

/* ── Inspector ─────────────────────────────────────────────────────── */

const inspector = buildInspector(store, schedule);

/* ── Paint ─────────────────────────────────────────────────────────── */

app.append(header, rail, stage, inspector);

async function refreshAll() {
  const state = store.get();
  if (document.activeElement !== nameInput) nameInput.value = state.project.name;
  renderTargetSeg(state);
  renderStageChrome(state);
  renderGuides(state);
  renderRail(state);
  void renderStage(stageCanvas, state).catch((error) => toast((error as Error).message, true));
}

store.subscribe(() => schedule());

/* ── About ─────────────────────────────────────────────────────────── */

function openAbout() {
  const body = el("div", {},
    el("p", {}, "Turn your original app captures into a coordinated store listing. Studio runs locally in your browser, and editable projects keep your full-resolution captures."),
    el("ul", { style: "margin:0;padding-inline-start:18px;line-height:1.65;color:var(--fg-muted)" },
      el("li", {}, el("strong", {}, "Auto Design"), " builds a set around your app’s colors. Adjust the copy, backdrop, crop, and floating UI highlights on each slide."),
      el("li", {}, el("strong", {}, "Theme library"), ` offers ${THEMES.length} searchable themes with live previews on the current slide. Theme changes preserve Auto Design layouts and edits.`),
      el("li", {}, el("strong", {}, "Store exports"), " include platform-specific device frames, a dedicated Google Play feature graphic, and ZIPs of full-resolution RGB PNGs."),
      el("li", {}, el("strong", {}, "MCP"), " gives vision-capable agents the same renderer and project format to inspect captures, refine designs, and export locally.")
    ),
    el("div", { class: "divider" }),
    el("p", { class: "hint" }, "Use ← or → to move between slides.")
  );
  const foot = el("div", { class: "modal-foot" },
    el("a", { class: "btn", href: "https://github.com/Bilalmesk/shotcraft", target: "_blank", rel: "noopener" }, icon("external", 15), "GitHub"),
    el("span", { class: "grow" }),
    el("span", { class: "hint" }, "MIT licensed")
  );
  openModal("About ShotCraft", "App Store and Google Play screenshot studio", body, foot, { narrow: true });
}

/* ── Keyboard shortcuts ────────────────────────────────────────────── */

document.addEventListener("keydown", (e) => {
  if (document.querySelector("#modal-root .modal")) return;
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const s = store.get();
  if (e.key === "ArrowLeft" && s.activeSlide > 0) { store.update({ activeSlide: s.activeSlide - 1 }); }
  if (e.key === "ArrowRight" && s.activeSlide < targetSlides(s.project, getTarget(s.targetId)).length - 1) { store.update({ activeSlide: s.activeSlide + 1 }); }
  if (e.key === "e" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openExportDialog(s); }
});

/* ── Boot ──────────────────────────────────────────────────────────── */

(async () => {
  await loadFonts();
  await store.restore();
  await refreshAll();
})();

(window as unknown as { shotcraft: { store: Store } }).shotcraft = { store };
