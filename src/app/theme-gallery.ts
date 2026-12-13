import { forTarget, projectTheme, targetSlides } from "../core/auto-design.js";
import { applyTheme } from "../core/project.js";
import { ADDITIONAL_THEMES, THEMES, THEME_VIBES, getTheme } from "../core/themes.js";
import { imageSrcFor } from "./preview.js";
import { drawToCanvas } from "./render-browser.js";
import type { EditorState } from "./store.js";
import { getTarget, previewSize } from "./targets.js";
import { el } from "./util.js";
import { field, openModal, select } from "./ui.js";

const featured = new Set(ADDITIONAL_THEMES.map((theme) => theme.id));
const library = [...THEMES.filter((theme) => featured.has(theme.id)), ...THEMES.filter((theme) => !featured.has(theme.id))];

export function openThemeGallery(state: EditorState, onPick: (id: string) => void): void {
  const target = getTarget(state.targetId);
  const { width, height } = previewSize(target, 350);
  const grid = el("div", { class: "theme-grid" });
  const query = el("input", { class: "input", type: "search", placeholder: "Name, style, or color" }) as HTMLInputElement;
  const filter = select([
    { value: "", label: "All styles" },
    ...THEME_VIBES.map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))
  ], "", render);
  const status = el("p", { class: "hint", role: "status" });
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const canvas = entry.target as HTMLCanvasElement;
      observer.unobserve(canvas);
      void paint(canvas);
    }
  }, { rootMargin: "96px" });

  async function paint(canvas: HTMLCanvasElement) {
    const id = canvas.dataset.theme!;
    const project = applyTheme(state.project, id);
    const slides = targetSlides(project, target);
    const slide = slides[state.activeSlide] ?? slides[0];
    if (!slide) return;
    try {
      await drawToCanvas({
        canvas, slide: forTarget(slide, target), theme: projectTheme(project, getTheme(id)), width, height,
        imageSrc: imageSrcFor(state, slide.imageId), locale: project.direction?.locale,
        featureGraphic: target.id === "play-feature"
      });
    } catch {
      canvas.hidden = true;
    }
  }

  function render() {
    observer.disconnect();
    grid.replaceChildren();
    const words = query.value.trim().toLowerCase().split(/\s+/);
    const list = library.filter((theme) => (!filter.value || theme.vibe === filter.value) &&
      words.every((word) => `${theme.name} ${theme.vibe} ${theme.blurb}`.toLowerCase().includes(word)));
    status.textContent = list.length ? `${list.length} theme${list.length === 1 ? "" : "s"}` : "No matching themes.";
    for (const theme of list) {
      const canvas = el("canvas", { "data-theme": theme.id, "aria-hidden": "true" });
      const preview = el("div", { class: "theme-preview" }, canvas);
      preview.style.aspectRatio = `${width} / ${height}`;
      preview.style.background = theme.previewGradient;
      const card = el("button", {
        class: "theme-card", type: "button", "aria-pressed": String(theme.id === state.project.themeId), "data-theme": theme.id
      }, preview, el("div", { class: "theme-card-info" },
        el("div", { class: "name" }, theme.name, el("span", { class: "vibe" }, theme.vibe)),
        el("div", { class: "blurb" }, theme.blurb)
      ));
      card.addEventListener("click", () => { onPick(theme.id); modal.close(); });
      grid.append(card);
      observer.observe(canvas);
    }
  }

  const body = el("div", {}, el("div", { class: "design-fields" }, field("Search themes", query), field("Style", filter)), status, grid);
  const modal = openModal("Theme library", "Preview each theme on the current slide.", body, null, {
    wide: true, onClose: () => observer.disconnect()
  });
  query.addEventListener("input", render);
  render();
}
