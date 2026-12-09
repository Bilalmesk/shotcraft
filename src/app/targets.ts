/** Target lookup + preview sizing helpers (thin wrapper over core specs). */

import type { ExportTarget } from "../core/types.js";
import { EXPORT_TARGETS, findTarget } from "../core/specs.js";

export function getTarget(id: string): ExportTarget {
  return findTarget(id) ?? EXPORT_TARGETS[0]!;
}

export function allTargets(): ExportTarget[] {
  return EXPORT_TARGETS;
}

/** Preview pixel size preserving a target's aspect ratio at a long edge. */
export function previewSize(target: ExportTarget, long = 760): { width: number; height: number } {
  const ratio = target.width / target.height;
  if (ratio >= 1) return { width: long, height: Math.round(long / ratio) };
  return { width: Math.round(long * ratio), height: long };
}
