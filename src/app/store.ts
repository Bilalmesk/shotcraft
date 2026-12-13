import type { ProjectFile, Slide } from "../core/types.js";
import { getTheme } from "../core/themes.js";
import { makeProject, makeSlide } from "../core/project.js";

const STORAGE_KEY = "shotcraft.project.v1";
const dbName = "shotcraft-studio";
let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("projects");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Project database is busy"));
  });
}

async function readAutosave(): Promise<ProjectFile | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("projects").objectStore("projects").get(STORAGE_KEY);
    request.onsuccess = () => resolve(request.result as ProjectFile | undefined);
    request.onerror = () => reject(request.error);
  });
}

async function writeAutosave(project: ProjectFile) {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("projects", "readwrite");
    transaction.objectStore("projects").put(project, STORAGE_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

export interface EditorState {
  project: ProjectFile;
  activeSlide: number;
  /** Currently selected export target id. */
  targetId: string;
  /** Preview zoom factor. */
  zoom: number;
  /** Device model id for the preview frame. */
  deviceModelId: string;
  /** Whether safe-area guides are visible. */
  showGuides: boolean;
  /** Whether the theme gallery is open. */
  themeGalleryOpen: boolean;
}

export function initialState(): EditorState {
  const project = loadProject() ?? makeProject("My app");
  return {
    project,
    activeSlide: 0,
    targetId: "iphone-6.9",
    zoom: 0.28,
    deviceModelId: "iphone-16-pro",
    showGuides: true,
    themeGalleryOpen: false
  };
}

export function loadProject(): ProjectFile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProjectFile;
    if (parsed.schema !== 1 || !Array.isArray(parsed.slides)) return null;
    return migrate(parsed);
  } catch {
    return null;
  }
}

function migrate(p: ProjectFile): ProjectFile {
  return {
    ...p,
    themeId: getTheme(p.themeId).id,
    slides: p.slides.map((s) => normalizeSlide(s))
  };
}

function normalizeSlide(s: Slide): Slide {
  return {
    ...s,
    text: { eyebrow: "", subheadline: "", ...s.text },
    background: s.background,
    device: s.device,
    layout: s.layout
  };
}

export function saveProject(project: ProjectFile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    /* quota — ignore, images may be large */
  }
}

/* ── tiny reactive store ──────────────────────────────────────────────── */

type Listener = (s: EditorState) => void;
export class Store {
  private state: EditorState;
  private listeners = new Set<Listener>();
  private revision = 0;
  private saveQueue = Promise.resolve();

  constructor() {
    this.state = initialState();
  }

  get(): EditorState {
    return this.state;
  }

  async restore(): Promise<void> {
    try {
      const project = await readAutosave();
      if (!project || this.revision) return;
      this.update({
        project: migrate(project), activeSlide: 0,
        targetId: project.direction?.targets[0] ?? this.state.targetId,
        showGuides: !project.direction
      }, { persist: false });
    } catch { /* The legacy local snapshot was loaded during initialization. */ }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  update(patch: Partial<EditorState> | ((s: EditorState) => Partial<EditorState>), { persist = true } = {}): void {
    const next = typeof patch === "function" ? patch(this.state) : patch;
    this.state = { ...this.state, ...next };
    if (next.project && persist) {
      this.revision++;
      const project = this.state.project;
      const revision = this.revision;
      this.saveQueue = this.saveQueue.then(async () => {
        if (revision !== this.revision) return;
        try { await writeAutosave(project); }
        catch { saveProject(project); }
      });
    }
    for (const fn of this.listeners) fn(this.state);
  }

  /** Mutate the active slide through a function. */
  patchSlide(fn: (s: Slide) => Slide): void {
    const { project, activeSlide } = this.state;
    const slides = project.slides.map((s, i) => {
      if (i !== activeSlide) return s;
      const edited = fn(s);
      return edited.design && edited !== s ? { ...edited, design: { ...edited.design, edited: true } } : edited;
    });
    this.update({ project: { ...project, slides } });
  }

  patchProject(patch: Partial<ProjectFile>): void {
    this.update({ project: { ...this.state.project, ...patch } });
  }

  addSlide(): void {
    const theme = getTheme(this.state.project.themeId);
    const slide = makeSlide(theme, this.state.project.slides.length);
    const slides = [...this.state.project.slides, slide];
    this.update({ project: { ...this.state.project, slides }, activeSlide: slides.length - 1 });
  }

  removeSlide(index: number): void {
    const slides = this.state.project.slides.filter((_, i) => i !== index);
    if (slides.length === 0) return;
    this.update({
      project: { ...this.state.project, slides },
      activeSlide: Math.max(0, Math.min(this.state.activeSlide, slides.length - 1))
    });
  }

  duplicateSlide(index: number): void {
    const src = this.state.project.slides[index];
    if (!src) return;
    const copy: Slide = { ...src, id: `${src.id}_copy_${Date.now().toString(36)}`, text: { ...src.text } };
    const slides = [...this.state.project.slides];
    slides.splice(index + 1, 0, copy);
    this.update({ project: { ...this.state.project, slides }, activeSlide: index + 1 });
  }

  moveSlide(from: number, to: number): void {
    const slides = [...this.state.project.slides];
    const [item] = slides.splice(from, 1);
    if (!item) return;
    slides.splice(to, 0, item);
    this.update({ project: { ...this.state.project, slides }, activeSlide: to });
  }

  reset(): void {
    this.update({ project: makeProject("My app"), activeSlide: 0 });
  }
}
