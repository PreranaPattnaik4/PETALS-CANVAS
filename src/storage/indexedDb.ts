import {
  BrushDefinition,
  CanvasDocument,
  ColorPalette,
  DEFAULT_APP_SETTINGS,
  PetalsFileFormat,
  ProjectMetadata,
  StudioAppSettings,
} from '../types/studio';

const DB_NAME = 'petals-canvas-db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_META = 'meta';

const LS_SETTINGS_KEY = 'petals_studio_settings_v1';
const LS_PALETTES_KEY = 'petals_color_palettes_v1';
const LS_RECENT_COLORS_KEY = 'petals_recent_colors_v1';
const LS_CUSTOM_BRUSHES_KEY = 'petals_custom_brushes_v1';
const LS_FAV_BRUSHES_KEY = 'petals_fav_brushes_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        const metaStore = db.createObjectStore(STORE_META, { keyPath: 'id' });
        metaStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
  return dbPromise;
}

export function documentToMetadata(doc: CanvasDocument): ProjectMetadata {
  return {
    id: doc.id,
    name: doc.name,
    width: doc.width,
    height: doc.height,
    dpi: doc.dpi,
    layerCount: doc.layers.length,
    paperSurface: doc.paper.surface,
    transparent: doc.paper.transparent,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    thumbnailDataUrl: doc.thumbnailDataUrl,
  };
}

export async function saveProject(doc: CanvasDocument): Promise<void> {
  const db = await openDb();
  const stamped: CanvasDocument = {
    ...doc,
    updatedAt: Date.now(),
  };
  const meta = documentToMetadata(stamped);
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_META], 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(stamped);
    tx.objectStore(STORE_META).put(meta);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save project.'));
  });
}

export async function loadProject(id: string): Promise<CanvasDocument | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const req = tx.objectStore(STORE_PROJECTS).get(id);
    req.onsuccess = () => resolve((req.result as CanvasDocument) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to load project.'));
  });
}

export async function listProjects(): Promise<ProjectMetadata[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).getAll();
    req.onsuccess = () => {
      const items = (req.result as ProjectMetadata[]) ?? [];
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to list projects.'));
  });
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_META], 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(id);
    tx.objectStore(STORE_META).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete project.'));
  });
}

export async function renameProject(id: string, newName: string): Promise<void> {
  const existing = await loadProject(id);
  if (!existing) return;
  await saveProject({ ...existing, name: newName.trim() || existing.name });
}

export async function duplicateProject(id: string): Promise<CanvasDocument | null> {
  const existing = await loadProject(id);
  if (!existing) return null;
  const now = Date.now();
  const copy: CanvasDocument = {
    ...existing,
    id: `proj_${now}_${Math.random().toString(36).slice(2, 8)}`,
    name: `${existing.name} Copy`,
    createdAt: now,
    updatedAt: now,
    layers: existing.layers.map((l) => ({ ...l })),
  };
  await saveProject(copy);
  return copy;
}

export function exportPetalsFile(doc: CanvasDocument, customBrushes?: BrushDefinition[]): void {
  const payload: PetalsFileFormat = {
    format: 'petals-canvas-project',
    version: 1,
    exportedAt: Date.now(),
    document: doc,
    customBrushes,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = doc.name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'untitled';
  a.href = url;
  a.download = `${safeName}.petals`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parsePetalsFile(file: File): Promise<CanvasDocument> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<PetalsFileFormat>;
  if (parsed.format !== 'petals-canvas-project' || !parsed.document || !Array.isArray(parsed.document.layers)) {
    throw new Error('This file is not a valid .petals project.');
  }
  const now = Date.now();
  const doc = parsed.document;
  return {
    ...doc,
    id: `proj_${now}_${Math.random().toString(36).slice(2, 8)}`,
    updatedAt: now,
  };
}

// Local preferences (settings, palettes, recent colors, custom brushes)
export function loadAppSettings(): StudioAppSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return { ...DEFAULT_APP_SETTINGS, ...(JSON.parse(raw) as Partial<StudioAppSettings>) };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: StudioAppSettings): void {
  try {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota issues
  }
}

export const BUILT_IN_PALETTES: ColorPalette[] = [
  {
    id: 'graphite-studio',
    name: 'Graphite & Charcoal',
    isBuiltIn: true,
    colors: ['#1A1A1D', '#2D2C30', '#444247', '#5E5B61', '#7A767D', '#9B969E', '#BFB9C2', '#E5E0D8'],
  },
  {
    id: 'sanguine-sketch',
    name: 'Atelier Chalks & Sanguine',
    isBuiltIn: true,
    colors: ['#262120', '#4A3832', '#70483A', '#9A543E', '#BA7052', '#CFA07E', '#E3C9AE', '#F4EBDD'],
  },
  {
    id: 'botanical-earth',
    name: 'Botanical Earth Studies',
    isBuiltIn: true,
    colors: ['#242620', '#3E4638', '#5B6751', '#828C74', '#A89B82', '#C6B497', '#DFD2BC', '#F4EEE2'],
  },
  {
    id: 'indigos-washes',
    name: 'Indigo & Slate',
    isBuiltIn: true,
    colors: ['#1C2029', '#2E3647', '#424E66', '#5F6E8B', '#8493AE', '#AEBACF', '#D2D9E6', '#EFF2F6'],
  },
];

export function loadPalettes(): ColorPalette[] {
  try {
    const raw = localStorage.getItem(LS_PALETTES_KEY);
    if (!raw) return BUILT_IN_PALETTES;
    const saved = JSON.parse(raw) as ColorPalette[];
    const userOnly = saved.filter((p) => !p.isBuiltIn);
    return [...BUILT_IN_PALETTES, ...userOnly];
  } catch {
    return BUILT_IN_PALETTES;
  }
}

export function saveUserPalettes(palettes: ColorPalette[]): void {
  try {
    const userOnly = palettes.filter((p) => !p.isBuiltIn);
    localStorage.setItem(LS_PALETTES_KEY, JSON.stringify(userOnly));
  } catch {
    // ignore
  }
}

export function loadRecentColors(): string[] {
  try {
    const raw = localStorage.getItem(LS_RECENT_COLORS_KEY);
    if (!raw) return ['#2B2927', '#4A4643', '#6E6862', '#8B5A42', '#3F4B5C'];
    return JSON.parse(raw) as string[];
  } catch {
    return ['#2B2927', '#4A4643', '#6E6862'];
  }
}

export function saveRecentColors(colors: string[]): void {
  try {
    localStorage.setItem(LS_RECENT_COLORS_KEY, JSON.stringify(colors.slice(0, 18)));
  } catch {
    // ignore
  }
}

export function loadCustomBrushes(): BrushDefinition[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_BRUSHES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as BrushDefinition[];
  } catch {
    return [];
  }
}

export function saveCustomBrushes(brushes: BrushDefinition[]): void {
  try {
    localStorage.setItem(LS_CUSTOM_BRUSHES_KEY, JSON.stringify(brushes));
  } catch {
    // ignore
  }
}

export function loadFavouriteBrushIds(): string[] {
  try {
    const raw = localStorage.getItem(LS_FAV_BRUSHES_KEY);
    if (!raw) return ['hb-pencil', '2b-pencil', '4b-pencil'];
    return JSON.parse(raw) as string[];
  } catch {
    return ['hb-pencil', '2b-pencil', '4b-pencil'];
  }
}

export function saveFavouriteBrushIds(ids: string[]): void {
  try {
    localStorage.setItem(LS_FAV_BRUSHES_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}
