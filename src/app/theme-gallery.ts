/**
 * Theme gallery: 39 parametric themes shown as live canvas previews, filterable
 * by vibe. Selecting one applies it project-wide.
 */

import type { Theme } from "../core/types.js";
import { THEMES, THEME_VIBES, getTheme } from "../core/themes.js";
import { el } from "./util.js";
import { icon, openModal } from "./ui.js";
import { makeFontMapper, renderSlide } from "../core/renderer.js";
import { browserImageLoader } from "../core/renderer.js";
import type { Ctx } from "../core/renderer.js";

const loader = browserImageLoader();
const fonts = makeFontMapper(new Set());

/** Render a miniature 9:13 store screenshot using the real engine. */
async function drawThemePreview(canvas: HTMLCanvasElement, theme: Theme): Promise<void> {
  const W = 200, H = 289;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  const ctx = canvas.getContext("2d") as Ctx | null;
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  await renderSlide({
    ctx, width: W, height: H,
    slide: {
      id: "preview-" + theme.id,
      text: { eyebrow: "New", headline: "Do your best work", subheadline: "Beautifully simple." },
      background: { ...theme.background },
      device: { style: "iphone", shadow: 1, zoom: 1, offsetY: 0 },
      layout: { textPlacement: "top", deviceAlign: 0, deviceScale: theme.layout.deviceScale ?? 0.9, tilt: theme.layout.tilt ?? 0 }
    },
    theme,
    image: undefined,
    loader,
    fonts
  });
}

export function openThemeGallery(activeId: string, onPick: (id: string) => void): void {
  let filter: string = "all";

  const grid = el("div", { class: "theme-grid" });
  const filters = el("div", { class: "gallery-filters" });

  const renderGrid = () => {
    grid.replaceChildren();
    const list = filter === "all" ? THEMES : THEMES.filter((t) => t.vibe === filter);
    for (const theme of list) {
      const canvas = el("canvas") as HTMLCanvasElement;
      const preview = el("div", { class: "theme-preview", style: theme.previewGradient });
      preview.append(canvas, el("div", { class: "tg-sheen" }));
      const card = el("button", {
        class: "theme-card", type: "button",
        "aria-pressed": String(theme.id === activeId),
        "data-theme": theme.id
      },
        preview,
        el("div", { class: "theme-card-info" },
          el("div", { class: "name" }, theme.name, el("span", { class: "vibe" }, theme.vibe)),
          el("div", { class: "blurb" }, theme.blurb)
        )
      );
      card.addEventListener("click", () => {
        onPick(theme.id);
        for (const c of grid.querySelectorAll(".theme-card")) c.setAttribute("aria-pressed", "false");
        card.setAttribute("aria-pressed", "true");
        activeId = theme.id;
      });
      grid.append(card);
      void drawThemePreview(canvas, theme);
    }
  };

  const buildFilters = () => {
    const all = el("button", { class: "chip", "aria-pressed": "true", type: "button" }, "All themes");
    all.addEventListener("click", () => { filter = "all"; setFilter(); });
    filters.append(all);
    for (const vibe of THEME_VIBES) {
      const count = THEMES.filter((t) => t.vibe === vibe).length;
      const b = el("button", { class: "chip", type: "button" }, `${vibe} · ${count}`);
      b.addEventListener("click", () => { filter = vibe; setFilter(); });
      filters.append(b);
    }
    function setFilter() {
      for (const c of filters.querySelectorAll(".chip")) c.setAttribute("aria-pressed", "false");
      const active = Array.from(filters.querySelectorAll(".chip")).find((c) =>
        c.textContent?.toLowerCase().startsWith(filter === "all" ? "all" : filter)
      );
      active?.setAttribute("aria-pressed", "true");
      renderGrid();
    }
  };

  buildFilters();
  renderGrid();

  const body = el("div", {},
    el("p", { class: "hint", style: "margin-top:0" },
      `${THEMES.length} themes. Every one is parametric — palette, typography, layout and decorations all re-compose live.`),
    filters,
    grid
  );

  const foot = el("div", { class: "modal-foot" },
    el("span", { class: "hint grow" }, "Choosing a theme keeps your screenshots and copy."),
    el("span", { class: "btn primary", style: "pointer-events:none" }, "Theme applies instantly")
  );

  openModal(
    "Theme library",
    "Pick a visual direction — you can fine-tune everything after.",
    body,
    foot,
    { wide: true }
  );

  void getTheme;
  void icon;
}
