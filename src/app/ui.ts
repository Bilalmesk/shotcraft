import { el } from "./util.js";

/** Lucide-style icon path data (stroke). */
export const ICONS = {
  plus: "M12 5v14M5 12h14",
  trash: "M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
  copy: "M8 8h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM4 16V4a1 1 0 0 1 1-1h11",
  download: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  palette: "M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 0-5H13a2 2 0 0 1 0-4h4a4 4 0 0 0 4-4 5 5 0 0 0-5-5zM7.5 9.5h.01M10.5 6.5h.01M15 7h.01",
  image: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21",
  layers: "M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  x: "M18 6 6 18M6 6l12 12",
  chevronLeft: "M15 18l-6-6 6-6",
  chevronRight: "M9 18l6-6-6-6",
  chevronDown: "M6 9l6 6 6-6",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  sliders: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  type: "M4 7V4h16v3M9 20h6M12 4v16",
  wand: "M15 4V2M15 10V8M11 6H9M21 6h-2M18.5 3.5l1-1M18.5 8.5l1 1M11.5 3.5l-1-1M3 21l9-9 2 2z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z",
  sparkles: "M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8zM5 15l.6 1.8L7.4 17.4 5.6 18 5 19.8 4.4 18 2.6 17.4 4.4 16.8z",
  upload: "M12 21V9m0 0l-4 4m4-4l4 4M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2",
  eye: "M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff: "M17.9 17.9A10.4 10.4 0 0 1 12 19c-7 0-11-7-11-7a18.5 18.5 0 0 1 5.1-5.9m3-1.6A10.5 10.5 0 0 1 12 5c7 0 11 7 11 7a18.6 18.6 0 0 1-2.2 3.2M1 1l22 22",
  check: "M20 6 9 17l-5-5",
  refresh: "M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  external: "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  move: "M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  device: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 16v-4M12 8h.01",
  rotate: "M3 12a9 9 0 0 1 9-9 9 9 0 0 1 6.7 3M21 3v6h-6"
};

export type IconName = keyof typeof ICONS;

export function icon(name: IconName, size = 18): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", ICONS[name]);
  svg.append(p);
  return svg;
}

/* ── Modal ─────────────────────────────────────────────────────────── */

export interface ModalHandle {
  close: () => void;
  root: HTMLElement;
}

export function openModal(
  title: string,
  subtitle: string,
  body: HTMLElement,
  footer: HTMLElement | null,
  opts: { wide?: boolean; narrow?: boolean; onClose?: () => void } = {}
): ModalHandle {
  const root = document.getElementById("modal-root")!;
  const prevFocus = document.activeElement as HTMLElement | null;

  const closeBtn = el("button", { class: "btn icon ghost", "aria-label": "Close dialog" });
  closeBtn.append(icon("x"));

  const head = el("div", { class: "modal-head" },
    el("div", {},
      el("h2", {}, title),
      el("div", { class: "sub" }, subtitle)
    ),
    closeBtn
  );
  const modal = el("div", {
    class: `modal${opts.wide ? " wide" : ""}${opts.narrow ? " narrow" : ""}`,
    role: "dialog", "aria-modal": "true", "aria-label": title
  }, head, el("div", { class: "modal-body" }, body), ...(footer ? [footer] : []));
  const overlay = el("div", { class: "overlay" }, modal);

  const close = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
    prevFocus?.focus?.();
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
    if (e.key === "Tab") trapFocus(e, modal);
  };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", onKey, true);
  root.append(overlay);
  (modal.querySelector("button, input, select, textarea, [tabindex]") as HTMLElement | null)?.focus();
  return { close, root: overlay };
}

function trapFocus(e: KeyboardEvent, container: HTMLElement) {
  const focusables = container.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  if (focusables.length === 0) return;
  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* ── Field builders ────────────────────────────────────────────────── */

export function field(label: string, control: HTMLElement, valueLabel?: string): HTMLElement {
  const f = el("div", { class: "field" });
  const lab = el("label", {});
  lab.append(document.createTextNode(label));
  if (control.matches("input,select,textarea")) {
    control.id ||= `field-${++fieldId}`;
    lab.htmlFor = control.id;
  }
  if (valueLabel !== undefined) lab.append(el("span", { class: "val" }, valueLabel));
  f.append(lab, control);
  return f;
}

let fieldId = 0;

export function textInput(value: string, placeholder: string, onInput: (v: string) => void): HTMLInputElement {
  const input = el("input", { class: "input", value, placeholder }) as HTMLInputElement;
  input.addEventListener("input", () => onInput(input.value));
  return input;
}

export function textArea(value: string, placeholder: string, onInput: (v: string) => void): HTMLTextAreaElement {
  const ta = el("textarea", { class: "textarea", placeholder }) as HTMLTextAreaElement;
  ta.value = value;
  ta.addEventListener("input", () => onInput(ta.value));
  return ta;
}

export function range(
  min: number, max: number, step: number, value: number,
  onInput: (v: number) => void, format?: (v: number) => string
): { el: HTMLElement; input: HTMLInputElement; label: HTMLElement } {
  const input = el("input", {
    class: "range", type: "range",
    min: String(min), max: String(max), step: String(step), value: String(value)
  }) as HTMLInputElement;
  const valLabel = el("span", { class: "val" }, format ? format(value) : String(value));
  input.addEventListener("input", () => {
    const v = parseFloat(input.value);
    valLabel.textContent = format ? format(v) : String(v);
    onInput(v);
  });
  return { el: input, input, label: valLabel };
}

export function select(
  options: { value: string; label: string }[],
  value: string,
  onChange: (v: string) => void
): HTMLSelectElement {
  const s = el("select", { class: "select" }) as HTMLSelectElement;
  for (const o of options) {
    const opt = el("option", { value: o.value }, o.label) as HTMLOptionElement;
    if (o.value === value) opt.selected = true;
    s.append(opt as unknown as Node);
  }
  s.addEventListener("change", () => onChange(s.value));
  return s;
}

export function checkbox(label: string, checked: boolean, onChange: (v: boolean) => void): HTMLElement {
  const input = el("input", { type: "checkbox" }) as HTMLInputElement;
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  const wrap = el("label", { class: "check" }, input, document.createTextNode(label));
  return wrap;
}
