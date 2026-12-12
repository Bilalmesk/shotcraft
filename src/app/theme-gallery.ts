import { THEMES, STUDIO_THEMES, THEME_VIBES, getTheme } from "../core/themes.js";
import { applyTheme } from "../core/project.js";
import type { EditorState } from "./store.js";
import { imageSrcFor } from "./preview.js";
import { drawToCanvas } from "./render-browser.js";
import { getTarget, previewSize } from "./targets.js";
import { el } from "./util.js";
import { openModal } from "./ui.js";

const storageKey = "shotcraft.favorites.v1";
const favorites = new Set<string>();
try {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (Array.isArray(saved)) {
    for (const t of THEMES) if (saved.includes(t.id)) favorites.add(t.id);
  }
} catch { /* Storage is optional. */ }

export function openThemeGallery(state: EditorState, onPick: (id: string) => void): void {
  const { project, activeSlide } = state;
  const target = getTarget(state.targetId);
  const size = previewSize(target, 400);
  const studio = new Set(STUDIO_THEMES.map(t => t.id));
  const grid = el("div", { class: "theme-grid" });
  const search = el("input", {
    type: "search", class: "input", placeholder: "Search themes, fonts, or uses…", "aria-label": "Search themes"
  });
  const vibe = el("select", { class: "select", "aria-label": "Style" },
    el("option", { value: "" }, "All styles"),
    ...THEME_VIBES.map(v => el("option", { value: v }, v[0]!.toUpperCase() + v.slice(1)))
  );
  const saved = el("button", { class: "chip", "aria-pressed": "false" }, "★ Favorites");
  const count = el("span", { class: "hint", role: "status" });
  const empty = el("p", { class: "hint" });
  const selection = el("strong", { class: "grow", "aria-live": "polite" });
  const apply = el("button", { class: "btn primary" }, "Apply to deck");
  let selected = project.themeId;
  let onlySaved = false;

  // Only paint visible previews. Reuse the canvases when filtering.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const canvas = entry.target as HTMLCanvasElement;
      observer.unobserve(canvas);
      const theme = getTheme(canvas.dataset.id!);
      const slide = applyTheme(project, theme.id).slides[activeSlide]!;
      void drawToCanvas({
        canvas, slide, theme, ...size, imageSrc: imageSrcFor(state, slide.imageId)
      }).catch(() => canvas.replaceWith("Preview unavailable"));
    }
  }, { rootMargin: "160px" });

  const ordered = [...THEMES].sort((a, b) => Number(studio.has(b.id)) - Number(studio.has(a.id)));
  const cards = ordered.map(theme => {
    const canvas = el("canvas", { "data-id": theme.id, "aria-hidden": "true" });
    const preview = el("div", { class: "theme-preview" }, canvas);
    preview.style.background = theme.previewGradient;
    preview.style.aspectRatio = size.width + " / " + size.height;
    const colors = el("span", { class: "theme-colors", "aria-hidden": "true" });
    for (const color of [theme.palette.bg, theme.palette.bg2, theme.palette.accent, theme.palette.fg]) {
      const dot = el("i");
      dot.style.backgroundColor = color;
      colors.append(dot);
    }
    const card = el("button", {
      class: "theme-card", "data-theme": theme.id, title: theme.blurb,
      "aria-label": theme.name + ", " + theme.vibe
    }, preview, el("span", { class: "theme-caption" },
      el("strong", {}, theme.name), el("span", {}, theme.vibe), colors
    ));
    const star = el("button", {
      class: "theme-star", "aria-label": "Favorite " + theme.name,
      "aria-pressed": String(favorites.has(theme.id))
    }, "★");
    const item = el("div", { class: "theme-item" }, card, star);
    star.addEventListener("click", () => {
      if (favorites.has(theme.id)) favorites.delete(theme.id);
      else favorites.add(theme.id);
      try { localStorage.setItem(storageKey, JSON.stringify([...favorites])); }
      catch { /* Keep session favorites when storage is blocked. */ }
      star.setAttribute("aria-pressed", String(favorites.has(theme.id)));
      refresh();
      if (item.hidden) saved.focus();
    });
    card.addEventListener("click", () => {
      selected = theme.id;
      updateSelection();
    });
    grid.append(item);
    observer.observe(canvas);
    const keywords = [theme.name, theme.vibe, theme.blurb, ...Object.values(theme.fonts)].join(" ").toLowerCase();
    return { theme, card, item, keywords };
  });

  function updateSelection() {
    selection.textContent = getTheme(selected).name;
    for (const { theme, card } of cards) card.setAttribute("aria-pressed", String(theme.id === selected));
  }

  function refresh() {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    for (const { theme, item, keywords } of cards) {
      item.hidden = (onlySaved && !favorites.has(theme.id)) ||
        (!!vibe.value && vibe.value !== theme.vibe) || !keywords.includes(query);
      if (!item.hidden) visible++;
    }
    count.textContent = visible + " of " + THEMES.length;
    empty.hidden = visible > 0;
    empty.textContent = onlySaved && !favorites.size
      ? "Star a theme to save it here." : "No matches. Try another search or style.";
  }

  saved.addEventListener("click", () => {
    onlySaved = !onlySaved;
    saved.setAttribute("aria-pressed", String(onlySaved));
    refresh();
  });
  search.addEventListener("input", refresh);
  vibe.addEventListener("change", refresh);
  updateSelection();
  refresh();

  const modal = openModal("Theme library", "Preview slide " + (activeSlide + 1) + " with your copy and screenshot.",
    el("div", { class: "theme-library" },
      el("div", { class: "gallery-filters" }, search, vibe, saved, count), grid, empty),
    el("div", { class: "modal-foot" }, selection, apply),
    { wide: true, onClose: () => observer.disconnect() }
  );
  apply.addEventListener("click", () => {
    modal.close();
    onPick(selected);
  });
}
