import {
  PanelId,
  PanelPlacement,
  PANEL_REGISTRY,
  WorkspaceLayout,
  WorkspacePreset,
} from '../types/workspace';

const WORKSPACE_DB_NAME = 'petals-workspace-db';
const WORKSPACE_DB_VERSION = 1;
const STORE_LAYOUT = 'layout';
const LS_LAYOUT_KEY = 'petals_workspace_layout_v1';
const LS_PRESETS_KEY = 'petals_workspace_presets_v1';
const LS_ACTIVE_PRESET_KEY = 'petals_workspace_active_preset_v1';

function defaultPanelPlacement(
  id: PanelId,
  overrides: Partial<PanelPlacement> = {}
): PanelPlacement {
  const idx = PANEL_REGISTRY.findIndex((p) => p.id === id);
  return {
    id,
    visible: false,
    zone: 'right',
    groupId: `grp_${id}`,
    order: idx >= 0 ? idx : 0,
    collapsed: false,
    x: 110 + (idx % 4) * 32,
    y: 120 + (idx % 4) * 26,
    width: 310,
    height: 390,
    zIndex: 30 + idx,
    ...overrides,
  };
}

function buildPanels(
  custom: Partial<Record<PanelId, Partial<PanelPlacement>>>
): Record<PanelId, PanelPlacement> {
  const out = {} as Record<PanelId, PanelPlacement>;
  for (const meta of PANEL_REGISTRY) {
    out[meta.id] = defaultPanelPlacement(meta.id, custom[meta.id]);
  }
  return out;
}

export function createDefaultLayout(): WorkspaceLayout {
  return {
    subheaderItems: ['brushes', 'brush-settings', 'color', 'layers', 'drawing-guides', 'page-assist', 'navigator', 'paper-texture', 'history'],
    showSubheaderLabels: true,
    leftDockWidth: 268,
    rightDockWidth: 328,
    leftDockCollapsed: true,
    rightDockCollapsed: false,
    activeTabByGroup: {
      main_right: 'brushes',
      main_left: 'drawing-guides',
    },
    panels: buildPanels({
      brushes: { visible: true, zone: 'right', groupId: 'main_right', order: 0 },
      'brush-settings': { visible: true, zone: 'right', groupId: 'main_right', order: 1 },
      color: { visible: true, zone: 'right', groupId: 'main_right', order: 2 },
      layers: { visible: true, zone: 'right', groupId: 'main_right', order: 3 },
      'drawing-guides': { visible: false, zone: 'left', groupId: 'main_left', order: 0 },
      'page-assist': { visible: false, zone: 'left', groupId: 'main_left', order: 1 },
      navigator: { visible: false, zone: 'left', groupId: 'main_left', order: 2 },
      symmetry: { visible: false, zone: 'left', groupId: 'main_left', order: 3 },
      'paper-texture': { visible: false, zone: 'left', groupId: 'main_left', order: 4 },
      history: { visible: false, zone: 'left', groupId: 'main_left', order: 5 },
      'media-library': { visible: false, zone: 'left', groupId: 'main_left', order: 6 },
      'brush-presets': { visible: false, zone: 'right', groupId: 'main_right', order: 4 },
      'reference-images': { visible: false, zone: 'floating', groupId: 'flt_refs', x: 96, y: 128, width: 290, height: 360 },
      'tool-options': { visible: false, zone: 'left', groupId: 'main_left', order: 7 },
    }),
  };
}

export const BUILT_IN_WORKSPACE_PRESETS: WorkspacePreset[] = [
  {
    id: 'preset-default',
    name: 'Default Studio',
    description: 'Balanced workspace with Brushes, Studio Settings, Color, and Layers docked right.',
    isBuiltIn: true,
    updatedAt: 0,
    layout: createDefaultLayout(),
  },
  {
    id: 'preset-illustration',
    name: 'Illustration Workspace',
    description: 'Color Studio & Layers on the right, Navigator, Symmetry, and Reference Images on the left.',
    isBuiltIn: true,
    updatedAt: 0,
    layout: {
      subheaderItems: ['brushes', 'color', 'layers', 'symmetry', 'navigator', 'reference-images', 'history'],
      showSubheaderLabels: true,
      leftDockWidth: 268,
      rightDockWidth: 320,
      leftDockCollapsed: false,
      rightDockCollapsed: false,
      activeTabByGroup: {
        main_left: 'navigator',
        main_right: 'color',
        right_layers: 'layers',
      },
      panels: buildPanels({
        navigator: { visible: true, zone: 'left', groupId: 'main_left', order: 0 },
        symmetry: { visible: true, zone: 'left', groupId: 'main_left', order: 1 },
        'reference-images': { visible: true, zone: 'left', groupId: 'main_left', order: 2 },
        brushes: { visible: true, zone: 'right', groupId: 'main_right', order: 0 },
        color: { visible: true, zone: 'right', groupId: 'main_right', order: 1 },
        'brush-settings': { visible: true, zone: 'right', groupId: 'main_right', order: 2 },
        layers: { visible: true, zone: 'right', groupId: 'right_layers', order: 3 },
        history: { visible: false, zone: 'left', groupId: 'main_left', order: 3 },
      }),
    },
  },
  {
    id: 'preset-painting',
    name: 'Painting Workspace',
    description: 'Media Library, Brushes, and Color right; Paper & Texture and Brush Settings left.',
    isBuiltIn: true,
    updatedAt: 0,
    layout: {
      subheaderItems: ['media-library', 'brushes', 'brush-settings', 'color', 'paper-texture', 'layers', 'brush-presets'],
      showSubheaderLabels: true,
      leftDockWidth: 280,
      rightDockWidth: 332,
      leftDockCollapsed: false,
      rightDockCollapsed: false,
      activeTabByGroup: {
        left_media: 'paper-texture',
        main_right: 'color',
        right_brushes: 'brushes',
      },
      panels: buildPanels({
        'paper-texture': { visible: true, zone: 'left', groupId: 'left_media', order: 0 },
        'brush-settings': { visible: true, zone: 'left', groupId: 'left_media', order: 1 },
        'media-library': { visible: true, zone: 'left', groupId: 'left_media', order: 2 },
        color: { visible: true, zone: 'right', groupId: 'main_right', order: 0 },
        layers: { visible: true, zone: 'right', groupId: 'main_right', order: 1 },
        brushes: { visible: true, zone: 'right', groupId: 'right_brushes', order: 2 },
        'brush-presets': { visible: true, zone: 'right', groupId: 'right_brushes', order: 3 },
      }),
    },
  },
  {
    id: 'preset-sketching',
    name: 'Sketching Workspace',
    description: 'Distraction-free wide canvas with compact Brushes & Layers tabs and quick History.',
    isBuiltIn: true,
    updatedAt: 0,
    layout: {
      subheaderItems: ['brushes', 'brush-presets', 'layers', 'paper-texture', 'history', 'symmetry'],
      showSubheaderLabels: true,
      leftDockWidth: 248,
      rightDockWidth: 288,
      leftDockCollapsed: true,
      rightDockCollapsed: false,
      activeTabByGroup: {
        main_right: 'brushes',
      },
      panels: buildPanels({
        brushes: { visible: true, zone: 'right', groupId: 'main_right', order: 0 },
        'brush-presets': { visible: true, zone: 'right', groupId: 'main_right', order: 1 },
        layers: { visible: true, zone: 'right', groupId: 'main_right', order: 2 },
        'paper-texture': { visible: true, zone: 'right', groupId: 'main_right', order: 3 },
        history: { visible: false, zone: 'left', groupId: 'main_left', order: 0 },
      }),
    },
  },
  {
    id: 'preset-animation',
    name: 'Animation Workspace',
    description: 'Focused on Layers, History, Navigator, and Tool Options for sequential frame planning.',
    isBuiltIn: true,
    updatedAt: 0,
    layout: {
      subheaderItems: ['layers', 'history', 'navigator', 'tool-options', 'brushes', 'color', 'symmetry'],
      showSubheaderLabels: true,
      leftDockWidth: 268,
      rightDockWidth: 320,
      leftDockCollapsed: false,
      rightDockCollapsed: false,
      activeTabByGroup: {
        main_left: 'navigator',
        main_right: 'layers',
      },
      panels: buildPanels({
        navigator: { visible: true, zone: 'left', groupId: 'main_left', order: 0 },
        'tool-options': { visible: true, zone: 'left', groupId: 'main_left', order: 1 },
        history: { visible: true, zone: 'left', groupId: 'main_left', order: 2 },
        layers: { visible: true, zone: 'right', groupId: 'main_right', order: 0 },
        brushes: { visible: true, zone: 'right', groupId: 'main_right', order: 1 },
        color: { visible: true, zone: 'right', groupId: 'main_right', order: 2 },
      }),
    },
  },
];

let wsDbPromise: Promise<IDBDatabase> | null = null;

function openWorkspaceDb(): Promise<IDBDatabase> {
  if (wsDbPromise) return wsDbPromise;
  wsDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(WORKSPACE_DB_NAME, WORKSPACE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LAYOUT)) {
        db.createObjectStore(STORE_LAYOUT, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open workspace DB'));
  });
  return wsDbPromise;
}

export function cloneLayout(layout: WorkspaceLayout): WorkspaceLayout {
  return JSON.parse(JSON.stringify(layout)) as WorkspaceLayout;
}

function normalizeLayout(raw: Partial<WorkspaceLayout> | null | undefined): WorkspaceLayout {
  const def = createDefaultLayout();
  if (!raw) return def;
  const mergedPanels = { ...def.panels };
  if (raw.panels) {
    for (const meta of PANEL_REGISTRY) {
      if (raw.panels[meta.id]) {
        mergedPanels[meta.id] = { ...def.panels[meta.id], ...raw.panels[meta.id], id: meta.id };
      }
    }
  }
  const validIds = new Set(PANEL_REGISTRY.map((p) => p.id));
  const subheaderItems = Array.isArray(raw.subheaderItems)
    ? raw.subheaderItems.filter((id): id is PanelId => validIds.has(id))
    : def.subheaderItems;

  return {
    subheaderItems,
    showSubheaderLabels: typeof raw.showSubheaderLabels === 'boolean' ? raw.showSubheaderLabels : def.showSubheaderLabels,
    leftDockWidth: Math.max(220, Math.min(440, raw.leftDockWidth ?? def.leftDockWidth)),
    rightDockWidth: Math.max(240, Math.min(480, raw.rightDockWidth ?? def.rightDockWidth)),
    leftDockCollapsed: typeof raw.leftDockCollapsed === 'boolean' ? raw.leftDockCollapsed : def.leftDockCollapsed,
    rightDockCollapsed: typeof raw.rightDockCollapsed === 'boolean' ? raw.rightDockCollapsed : def.rightDockCollapsed,
    activeTabByGroup: { ...def.activeTabByGroup, ...(raw.activeTabByGroup ?? {}) },
    panels: mergedPanels,
  };
}

export function loadWorkspaceLayoutSync(): WorkspaceLayout {
  try {
    const raw = localStorage.getItem(LS_LAYOUT_KEY);
    if (!raw) return createDefaultLayout();
    return normalizeLayout(JSON.parse(raw) as Partial<WorkspaceLayout>);
  } catch {
    return createDefaultLayout();
  }
}

export async function saveWorkspaceLayout(layout: WorkspaceLayout): Promise<void> {
  try {
    localStorage.setItem(LS_LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // ignore quota
  }
  try {
    const db = await openWorkspaceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LAYOUT, 'readwrite');
      tx.objectStore(STORE_LAYOUT).put({ key: 'active-layout', value: layout });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback already saved to localStorage
  }
}

export async function loadWorkspaceLayoutAsync(): Promise<WorkspaceLayout | null> {
  try {
    const db = await openWorkspaceDb();
    return await new Promise<WorkspaceLayout | null>((resolve) => {
      const tx = db.transaction(STORE_LAYOUT, 'readonly');
      const req = tx.objectStore(STORE_LAYOUT).get('active-layout');
      req.onsuccess = () => {
        const res = req.result as { value?: Partial<WorkspaceLayout> } | undefined;
        resolve(res?.value ? normalizeLayout(res.value) : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function loadCustomWorkspacePresets(): WorkspacePreset[] {
  try {
    const raw = localStorage.getItem(LS_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkspacePreset[];
    return parsed.map((p) => ({ ...p, isBuiltIn: false, layout: normalizeLayout(p.layout) }));
  } catch {
    return [];
  }
}

export async function saveCustomWorkspacePresets(presets: WorkspacePreset[]): Promise<void> {
  const userOnly = presets.filter((p) => !p.isBuiltIn);
  try {
    localStorage.setItem(LS_PRESETS_KEY, JSON.stringify(userOnly));
  } catch {
    // ignore
  }
  try {
    const db = await openWorkspaceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LAYOUT, 'readwrite');
      tx.objectStore(STORE_LAYOUT).put({ key: 'custom-presets', value: userOnly });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback already saved
  }
}

export function loadActivePresetId(): string {
  try {
    return localStorage.getItem(LS_ACTIVE_PRESET_KEY) || 'preset-default';
  } catch {
    return 'preset-default';
  }
}

export function saveActivePresetId(id: string): void {
  try {
    localStorage.setItem(LS_ACTIVE_PRESET_KEY, id);
  } catch {
    // ignore
  }
}
