/**
 * Inspector: the right-hand control panel. Tabs for Content, Design, Device
 * and Assets. All controls mutate the active slide via the store.
 */

import type { Store, EditorState } from "./store.js";
import { paintAdaptiveDesign } from "./design-inspector.js";
import { fileToImage } from "./images.js";
import { toast } from "./toast.js";
import type { Slide, Platform } from "../core/types.js";
import { getTheme } from "../core/themes.js";
import { getDevicesByPlatform } from "../core/devices.js";
import { COPY_FORMULAS, EYEBROW_IDEAS } from "../core/copy.js";
import { el } from "./util.js";
import { icon, field, textInput, textArea, range, select, checkbox, openModal } from "./ui.js";

type Tab = "content" | "design" | "device" | "assets";

let tab: Tab = "content";
let onRerender: () => void = () => {};

export function buildInspector(store: Store, rerender: () => void): HTMLElement {
  onRerender = rerender;
  const body = el("div", { class: "panel-body pad" });
  const tabBar = el("div", { class: "tabs", role: "tablist" });

  const defs: { id: Tab; label: string; iconName: "type" | "palette" | "device" | "image" }[] = [
    { id: "content", label: "Content", iconName: "type" },
    { id: "design", label: "Design", iconName: "palette" },
    { id: "device", label: "Device", iconName: "device" },
    { id: "assets", label: "Assets", iconName: "image" }
  ];
  for (const d of defs) {
    const b = el("button", { class: "tab", role: "tab", type: "button", "aria-selected": String(tab === d.id) }, d.label);
    b.addEventListener("click", () => {
      tab = d.id;
      for (const other of tabBar.querySelectorAll(".tab")) other.setAttribute("aria-selected", "false");
      b.setAttribute("aria-selected", "true");
      paint();
    });
    tabBar.append(b);
  }

  let previousSlide: string | undefined;
  function paint() {
    const state = store.get();
    const slide = state.project.slides[state.activeSlide];
    const focused = document.activeElement as HTMLElement | null;
    if (slide?.id === previousSlide && focused && body.contains(focused)
      && focused.matches("textarea, input:not([type]), input[type=text], input[type=range]")) return;
    const openDetails = slide?.id === previousSlide ? [...body.querySelectorAll("details[open]")].map((item) => item.querySelector("summary")?.textContent) : [];
    previousSlide = slide?.id;
    body.replaceChildren();
    if (!slide) {
      body.append(el("div", { class: "empty-state" }, "No slide selected"));
      return;
    }
    if (tab === "content") paintContent(body, store, slide, state);
    else if (tab === "design") {
      if (slide.design) paintAdaptiveDesign(body, store, slide);
      else paintDesign(body, store, slide);
    }
    else if (tab === "device") paintDevice(body, store, slide);
    else paintAssets(body, store, slide, state);
    for (const item of body.querySelectorAll("details")) {
      item.open = openDetails.includes(item.querySelector("summary")?.textContent);
    }
  }

  const node = el("aside", { class: "panel right" },
    el("div", { class: "panel-head" }, el("span", { class: "panel-title" }, "Inspector")),
    tabBar,
    body
  );
  paint();
  store.subscribe(() => paint());
  return node;
}

/* ── Content ───────────────────────────────────────────────────────── */

function paintContent(root: HTMLElement, store: Store, slide: Slide, state: EditorState) {
  const eyebrow = textInput(slide.text.eyebrow ?? "", "NEW", (v) => {
    store.patchSlide((s) => ({ ...s, text: { ...s.text, eyebrow: v } }));
    onRerender();
  });
  const headline = textArea(slide.text.headline, "Your one-line promise", (v) => {
    store.patchSlide((s) => ({ ...s, text: { ...s.text, headline: v } }));
    onRerender();
  });
  const sub = textArea(slide.text.subheadline ?? "", "Supporting line (optional)", (v) => {
    store.patchSlide((s) => ({ ...s, text: { ...s.text, subheadline: v } }));
    onRerender();
  });

  root.append(
    field("Eyebrow", eyebrow),
    field("Headline", headline),
    field("Subheadline", sub),
    ...(slide.design ? [el("p", { class: "hint" }, slide.design.evidence ?? slide.design.purpose)] : []),
    copyIdeasButton(store, slide),
    el("div", { class: "divider" }),
    el("div", { class: "hint" }, "Tip: the first slide usually carries your strongest outcome. Keep headlines under ~8 words.")
  );
  void state;
}

function copyIdeasButton(store: Store, slide: Slide): HTMLElement {
  const btn = el("button", { class: "btn sm", type: "button" }, icon("sparkles", 15), "Copy ideas");
  btn.addEventListener("click", () => {
    const body = el("div", {});
    body.append(el("div", { class: "field-label" }, "Formulas"));
    const grid = el("div", { class: "target-list" });
    for (const f of COPY_FORMULAS) {
      const row = el("button", { class: "target-row", type: "button", style: "text-align:left;width:100%" },
        el("div", { class: "t-label" },
          el("div", { class: "name" }, f.label),
          el("div", { class: "meta" }, f.example),
          el("div", { class: "hint", style: "margin-top:4px" }, f.template)
        )
      );
      row.addEventListener("click", () => {
        store.patchSlide((s) => ({ ...s, text: { ...s.text, headline: f.example } }));
        onRerender();
        modal.close();
      });
      grid.append(row);
    }
    body.append(grid);
    body.append(el("div", { class: "field-label", style: "margin-top:16px" }, "Eyebrow ideas"));
    const chips = el("div", { class: "chip-row" });
    for (const e of EYEBROW_IDEAS) {
      const c = el("button", { class: "chip", type: "button" }, e);
      c.addEventListener("click", () => {
        store.patchSlide((s) => ({ ...s, text: { ...s.text, eyebrow: e } }));
        onRerender();
        modal.close();
      });
      chips.append(c);
    }
    body.append(chips);
    const modal = openModal("Copy ideas", "Battle-tested screenshot copy formulas.", body, null, { narrow: true });
    void slide;
  });
  return btn;
}

/* ── Design ────────────────────────────────────────────────────────── */

function paintDesign(root: HTMLElement, store: Store, slide: Slide) {
  const theme = getTheme(store.get().project.themeId);

  const bgKind = select(
    [
      { value: "gradient", label: "Gradient" },
      { value: "solid", label: "Solid" },
      { value: "mesh", label: "Mesh" },
      { value: "auto", label: "Theme default" }
    ],
    slide.background.kind,
    (v) => { store.patchSlide((s) => ({ ...s, background: { ...s.background, kind: v as Slide["background"]["kind"] } })); onRerender(); }
  );

  const c1 = colorField(slide.background.color, (v) => {
    store.patchSlide((s) => ({ ...s, background: { ...s.background, color: v } })); onRerender();
  });
  const c2 = colorField(slide.background.color2 ?? theme.palette.bg2, (v) => {
    store.patchSlide((s) => ({ ...s, background: { ...s.background, color2: v } })); onRerender();
  });

  const angle = range(0, 360, 1, slide.background.angle ?? 160, (v) => {
    store.patchSlide((s) => ({ ...s, background: { ...s.background, angle: v } })); onRerender();
  });

  const decorate = checkbox("Theme decorations", slide.background.decorate, (v) => {
    store.patchSlide((s) => ({ ...s, background: { ...s.background, decorate: v } })); onRerender();
  });

  const comps = [
    ["split", "Split"],
    ["hero", "Hero"],
    ["editorial", "Editorial"],
    ["store", "Store"],
    ["overlay", "Overlay"],
    ["minimal", "Minimal"]
  ] as const;
  const currentComp = slide.layout.composition ?? theme.layout.composition ?? "split";
  const composition = el("div", { class: "chip-row" });
  for (const [id, label] of comps) {
    const c = el("button", { class: "chip", type: "button", "aria-pressed": String(currentComp === id) }, label);
    c.addEventListener("click", () => {
      store.patchSlide((s) => ({ ...s, layout: { ...s.layout, composition: id } })); onRerender();
    });
    composition.append(c);
  }

  const placement = el("div", { class: "chip-row" });
  for (const p of ["top", "bottom", "left", "right", "center-overlay", "behind"] as const) {
    const c = el("button", { class: "chip", type: "button", "aria-pressed": String(slide.layout.textPlacement === p) }, p);
    c.addEventListener("click", () => {
      store.patchSlide((s) => ({ ...s, layout: { ...s.layout, textPlacement: p } })); onRerender();
    });
    placement.append(c);
  }

  root.append(
    el("div", { class: "field-label" }, "Theme", el("span", { class: "val" }, theme.name)),
    el("p", { class: "hint", style: "margin-top:0" }, theme.blurb),
    el("div", { class: "divider" }),
    el("div", { class: "field-label" }, "Composition"),
    composition,
    el("div", { class: "divider" }),
    field("Background", bgKind),
    field("Color 1", c1),
    field("Color 2", c2),
    el("div", { class: "field" }, labelWith("Gradient angle", angle.label), angle.el),
    decorate,
    ...(currentComp === "split" ? [
      el("div", { class: "divider" }),
      el("div", { class: "field-label" }, "Text placement"),
      placement
    ] : [])
  );
}

function colorField(value: string, onChange: (v: string) => void): HTMLElement {
  const input = el("input", { type: "color", value }) as HTMLInputElement;
  const hex = el("input", { class: "input", value, style: "padding:6px 8px;font-family:var(--font-mono);font-size:12px" }) as HTMLInputElement;
  input.addEventListener("input", () => { hex.value = input.value; onChange(input.value); });
  hex.addEventListener("change", () => {
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.value)) { input.value = hex.value; onChange(hex.value); }
  });
  return el("div", { class: "swatch" }, input, hex);
}

function labelWith(text: string, valEl: HTMLElement): HTMLElement {
  const l = el("label", {});
  l.append(document.createTextNode(text), valEl);
  return l;
}

/* ── Device ────────────────────────────────────────────────────────── */

function stylePlatform(style: Slide["device"]["style"]): Platform {
  if (style === "mac") return "mac";
  if (style === "android") return "android";
  return "ios";
}

function paintDevice(root: HTMLElement, store: Store, slide: Slide) {
  const style = select(
    [
      { value: "iphone", label: "iPhone (Dynamic Island)" },
      { value: "android", label: "Android (punch-hole)" },
      { value: "ipad", label: "iPad" },
      { value: "mac", label: "MacBook" },
      { value: "frameless", label: "Frameless (rounded)" }
    ],
    slide.device.style,
    (v) => {
      const next = v as Slide["device"]["style"];
      store.patchSlide((s) => {
        const keep = s.device.model && getDevicesByPlatform(stylePlatform(next)).some((d) => d.id === s.device.model && d.style === next);
        return { ...s, device: { ...s.device, style: next, model: keep ? s.device.model : undefined } };
      });
      onRerender();
    }
  );

  // Exact model silhouettes — every phone in the catalog is reachable here.
  const models = slide.device.style === "frameless" ? [] : getDevicesByPlatform(stylePlatform(slide.device.style)).filter((d) => d.style === slide.device.style);
  const defaultModel = models[0]?.id ?? "";
  const modelList = [...models.map((m) => ({ value: m.id, label: m.name }))];

  const model = models.length > 1
    ? select(modelList, slide.device.model ?? defaultModel, (v) => {
        store.patchSlide((s) => ({ ...s, device: { ...s.device, model: v } }));
        onRerender();
      })
    : null;

  const scale = range(0.5, 1, 0.01, slide.layout.deviceScale, (v) => {
    store.patchSlide((s) => ({ ...s, layout: { ...s.layout, deviceScale: v } })); onRerender();
  }, (v) => `${Math.round(v * 100)}%`);

  const align = range(-1, 1, 0.02, slide.layout.deviceAlign, (v) => {
    store.patchSlide((s) => ({ ...s, layout: { ...s.layout, deviceAlign: v } })); onRerender();
  }, (v) => (v === 0 ? "center" : v < 0 ? `left ${Math.round(-v * 100)}%` : `right ${Math.round(v * 100)}%`));

  const tilt = range(-12, 12, 0.5, slide.layout.tilt, (v) => {
    store.patchSlide((s) => ({ ...s, layout: { ...s.layout, tilt: v } })); onRerender();
  }, (v) => `${v}°`);

  const zoom = range(1, 2.2, 0.02, slide.device.zoom, (v) => {
    store.patchSlide((s) => ({ ...s, device: { ...s.device, zoom: v } })); onRerender();
  }, (v) => `${Math.round(v * 100)}%`);

  const offset = range(-1, 1, 0.02, slide.device.offsetY, (v) => {
    store.patchSlide((s) => ({ ...s, device: { ...s.device, offsetY: v } })); onRerender();
  }, (v) => (v === 0 ? "middle" : v < 0 ? "up" : "down"));

  const shadow = range(0, 2, 0.05, slide.device.shadow, (v) => {
    store.patchSlide((s) => ({ ...s, device: { ...s.device, shadow: v } })); onRerender();
  }, (v) => v.toFixed(2));

  root.append(
    field("Frame", style),
    ...(model ? [field("Model", model)] : []),
    el("div", { class: "divider" }),
    el("div", { class: "field" }, labelWith("Size", scale.label), scale.el),
    el("div", { class: "field" }, labelWith("Horizontal", align.label), align.el),
    el("div", { class: "field" }, labelWith("Tilt", tilt.label), tilt.el),
    el("div", { class: "divider" }),
    el("div", { class: "field" }, labelWith("Screenshot zoom", zoom.label), zoom.el),
    el("div", { class: "field" }, labelWith("Vertical position", offset.label), offset.el),
    el("div", { class: "field" }, labelWith("Shadow", shadow.label), shadow.el)
  );
}

/* ── Assets ────────────────────────────────────────────────────────── */

function paintAssets(root: HTMLElement, store: Store, slide: Slide, state: EditorState) {
  const rows = el("div", { class: "target-list" });
  const none = el("button", {
    class: "target-row", type: "button", style: "width:100%;text-align:left",
    "aria-pressed": String(!slide.imageId)
  },
    el("div", { class: "t-label" },
      el("div", { class: "name" }, "No screenshot"),
      el("div", { class: "meta" }, "Text-only slide")
    )
  );
  none.addEventListener("click", () => {
    store.patchSlide((s) => ({ ...s, imageId: undefined })); onRerender();
  });
  rows.append(none);

  for (const img of state.project.images) {
    const thumb = el("img", { src: img.src, style: "width:34px;height:56px;object-fit:cover;border-radius:5px;border:1px solid var(--border)" });
    const row = el("div", { class: "target-row", style: "cursor:default" },
      thumb,
      el("div", { class: "t-label" },
        el("div", { class: "name" }, img.name),
        el("div", { class: "meta" }, `${img.width} × ${img.height}`)
      )
    );
    const use = el("button", { class: "btn xs", type: "button" }, slide.imageId === img.id ? "In use" : "Use");
    use.addEventListener("click", () => {
      store.patchSlide((s) => ({ ...s, imageId: img.id })); onRerender();
    });
    const del = el("button", { class: "btn xs ghost", type: "button", "aria-label": `Delete ${img.name}` });
    del.append(icon("trash", 13));
    del.addEventListener("click", () => {
      store.patchProject({ images: state.project.images.filter((i) => i.id !== img.id) });
      store.patchSlide((s) => (s.imageId === img.id ? { ...s, imageId: undefined } : s));
      onRerender();
    });
    row.append(use, del);
    rows.append(row);
  }

  const upload = el("button", { class: "btn", type: "button", style: "width:100%" }, icon("upload", 16), "Upload screenshots");
  upload.addEventListener("click", () => {
    const inp = el("input", { type: "file", accept: "image/png,image/jpeg", multiple: "true" }) as HTMLInputElement;
    inp.addEventListener("change", () => {
      void (async () => {
        const files = Array.from(inp.files ?? []);
        const made = [];
        for (const f of files) made.push(await fileToImage(f));
        store.patchProject({ images: [...store.get().project.images, ...made] });
        const first = made[0];
        if (first) store.patchSlide((s) => ({ ...s, imageId: first.id }));
        onRerender();
      })().catch((error) => toast((error as Error).message, true));
    });
    inp.click();
  });

  root.append(
    el("p", { class: "hint", style: "margin-top:0" }, "Pick which screenshot appears in this slide. Captures stay on your device."),
    rows,
    el("div", { class: "divider" }),
    upload
  );
}
