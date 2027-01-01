import { forTarget, projectTheme, targetSlides } from "../core/auto-design.js";
import { applyTheme } from "../core/project.js";
import { ADDITIONAL_THEMES, THEMES, THEME_VIBES, getTheme } from "../core/themes.js";
import { imageSrcFor } from "./preview.js";
import { drawToCanvas } from "./render-browser.js";
import type { EditorState } from "./store.js";
import { getTarget, previewSize } from "./targets.js";
import { el } from "./util.js";
import { field, openModal, select } from "./ui.js";

const storageKey = "shotcraft.favorites.v1";
const favorites = new Set<string>();
try {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (Array.isArray(saved)) {
    for (const t of THEMES) if (saved.includes(t.id)) favorites.add(t.id);
  }
} catch { /* Storage is optional. */ }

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
  const saved = el("button", { class: "chip", type: "button", "aria-pressed": "false" }, "★ Favorites");
  let onlySaved = false;
  saved.addEventListener("click", () => {
    onlySaved = !onlySaved;
    saved.setAttribute("aria-pressed", String(onlySaved));
    render();
  });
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
    const list = library.filter((theme) => (!onlySaved || favorites.has(theme.id)) && (!filter.value || theme.vibe === filter.value) &&
      words.every((word) => `${theme.name} ${theme.vibe} ${theme.blurb}`.toLowerCase().includes(word)));
    status.textContent = list.length ? `${list.length} theme${list.length === 1 ? "" : "s"}` : onlySaved && !favorites.size ? "Star a theme to save it here." : "No matching themes.";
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
      const star = el("button", {
        class: "chip theme-star", type: "button", "aria-label": "Favorite " + theme.name,
        "aria-pressed": String(favorites.has(theme.id))
      }, favorites.has(theme.id) ? "★" : "☆");
      star.addEventListener("click", () => {
        if (favorites.has(theme.id)) favorites.delete(theme.id);
        else favorites.add(theme.id);
        try { localStorage.setItem(storageKey, JSON.stringify([...favorites])); }
        catch { /* Favorites still work for this session. */ }
        if (onlySaved) {
          const index = list.indexOf(theme);
          render();
          const stars = grid.querySelectorAll<HTMLButtonElement>(".theme-star");
          (stars[index] ?? stars[index - 1] ?? saved).focus();
        } else {
          star.setAttribute("aria-pressed", String(favorites.has(theme.id)));
          star.textContent = favorites.has(theme.id) ? "★" : "☆";
        }
      });
      grid.append(el("div", { class: "theme-item" }, card, star));
      observer.observe(canvas);
    }
  }

  const body = el("div", {}, el("div", { class: "design-fields" }, field("Search themes", query), field("Style", filter)), saved, status, grid);
  const modal = openModal("Theme library", "Preview each theme on the current slide.", body, null, {
    wide: true, onClose: () => observer.disconnect()
  });
  query.addEventListener("input", render);
  render();
}
