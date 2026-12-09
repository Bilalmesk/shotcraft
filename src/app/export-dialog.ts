/**
 * Export dialog: choose store targets, watch progress, download a ZIP.
 */

import type { EditorState } from "./store.js";
import { getTheme } from "../core/themes.js";
import { allTargets } from "./targets.js";
import { buildZip, exportAll } from "./export.js";
import { el } from "./util.js";
import { checkbox, icon, openModal } from "./ui.js";
import { toast } from "./toast.js";

export function openExportDialog(state: EditorState): void {
  const targets = allTargets();
  const selected = new Set<string>();
  // Default: the required set.
  for (const t of targets) if (t.required) selected.add(t.id);

  const list = el("div", { class: "target-list" });

  const progress = el("div", { class: "progress" }, el("i"));
  progress.hidden = true;
  const progressText = el("div", { class: "hint", style: "margin-top:8px" }, "");

  for (const t of targets) {
    const input = el("input", { type: "checkbox" }) as HTMLInputElement;
    input.checked = selected.has(t.id);
    input.addEventListener("change", () => {
      if (input.checked) selected.add(t.id); else selected.delete(t.id);
      updateCount();
    });
    const row = el("label", { class: "target-row" },
      input,
      el("div", { class: "t-label" },
        el("div", { class: "name" }, t.label,
          el("span", { class: `badge ${t.required ? "req" : "opt"}` }, t.required ? "Required" : "Optional")
        ),
        el("div", { class: "meta" }, `${t.width} × ${t.height}` + (t.note ? ` · ${t.note}` : ""))
      )
    );
    list.append(row);
  }

  const countLabel = el("span", { class: "hint" }, "");
  function updateCount() {
    const n = selected.size;
    countLabel.textContent = `${n} size${n === 1 ? "" : "s"} × ${state.project.slides.length} slide${state.project.slides.length === 1 ? "" : "s"} = ${n * state.project.slides.length} PNGs`;
  }
  updateCount();

  const applyGuides = checkbox("Clip to safe area", false, () => { /* reserved */ });

  const body = el("div", {},
    el("p", { class: "hint", style: "margin-top:0" },
      "Every file is rendered at full store resolution with the current theme. PNG, no transparency, sRGB."),
    list,
    el("div", { class: "divider" }),
    applyGuides,
    progress,
    progressText
  );

  const closeBtn = el("button", { class: "btn ghost" }, "Cancel");
  const downloadBtn = el("button", { class: "btn primary" }, icon("download"), "Export ZIP");
  const pdfBtn = el("button", { class: "btn" }, "Preview in ZIP"); // placeholder

  const foot = el("div", { class: "modal-foot" },
    countLabel,
    el("span", { class: "grow" }),
    closeBtn, pdfBtn, downloadBtn
  );

  const modal = openModal("Export", "Store-ready PNGs, packaged in one ZIP.", body, foot, { wide: true });
  closeBtn.addEventListener("click", modal.close);

  pdfBtn.addEventListener("click", async () => {
    if (selected.size === 0) { toast("Select at least one size", true); return; }
    progress.hidden = false;
    const bar = progress.querySelector("i") as HTMLElement;
    const targetList = targets.filter((t) => selected.has(t.id));
    try {
      const result = await buildZip({
        project: state.project,
        theme: getTheme(state.project.themeId),
        targets: targetList,
        onProgress: (done, total, label) => {
          bar.style.width = `${(done / total) * 100}%`;
          progressText.textContent = `${done}/${total} · ${label}`;
        }
      });
      progressText.textContent = `${result.files} files ready. Choose “Export ZIP” to download.`;
    } catch (e) {
      progress.hidden = true;
      toast(`Export failed: ${(e as Error).message}`, true);
    }
  });

  downloadBtn.addEventListener("click", async () => {
    if (selected.size === 0) { toast("Select at least one size", true); return; }
    downloadBtn.disabled = true;
    progress.hidden = false;
    const bar = progress.querySelector("i") as HTMLElement;
    const targetList = targets.filter((t) => selected.has(t.id));
    try {
      await exportAll({
        project: state.project,
        theme: getTheme(state.project.themeId),
        targets: targetList,
        onProgress: (done, total, label) => {
          bar.style.width = `${(done / total) * 100}%`;
          progressText.textContent = `${done}/${total} · ${label}`;
        }
      });
      toast("Export complete");
      modal.close();
    } catch (e) {
      toast(`Export failed: ${(e as Error).message}`, true);
      downloadBtn.disabled = false;
      progress.hidden = true;
    }
  });
}
