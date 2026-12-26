export type PanelId =
  | 'brushes'
  | 'color'
  | 'layers'
  | 'brush-settings'
  | 'media-library'
  | 'brush-presets'
  | 'symmetry'
  | 'navigator'
  | 'history'
  | 'paper-texture'
  | 'reference-images'
  | 'tool-options'
  | 'drawing-guides'
  | 'page-assist';

export type DockZone = 'left' | 'right' | 'floating';

export interface PanelMeta {
  id: PanelId;
  label: string;
  shortLabel: string;
  description: string;
}

export const PANEL_REGISTRY: PanelMeta[] = [
  { id: 'brushes', label: 'Brushes', shortLabel: 'Brushes', description: 'Browse brushes & erasers by medium' },
  { id: 'color', label: 'Color Studio', shortLabel: 'Color', description: 'Color wheel, swatches, harmonies & palettes' },
  { id: 'layers', label: 'Layers', shortLabel: 'Layers', description: 'Layers, groups, clipping & layer masks' },
  { id: 'brush-settings', label: 'Brush Settings', shortLabel: 'Studio', description: 'Size, flow, grain, dynamics & nib angle' },
  { id: 'drawing-guides', label: 'Drawing Guides', shortLabel: 'Guides', description: '2D/Iso grids, 1/2/3-pt perspective & radial symmetry' },
  { id: 'page-assist', label: 'Page Assist', shortLabel: 'Pages', description: 'Multi-page digital sketchbook & PDF export' },
  { id: 'media-library', label: 'Media Library', shortLabel: 'Media', description: 'Quick switch across 13 traditional engines' },
  { id: 'brush-presets', label: 'Brush Presets', shortLabel: 'Presets', description: 'Favourites & saved custom brush presets' },
  { id: 'symmetry', label: 'Symmetry', shortLabel: 'Symmetry', description: 'Mirror symmetry, perspective & ruler guides' },
  { id: 'navigator', label: 'Navigator', shortLabel: 'Nav', description: 'Canvas overview, zoom, rotate & flip view' },
  { id: 'history', label: 'History', shortLabel: 'History', description: 'Recent actions with quick undo & redo' },
  { id: 'paper-texture', label: 'Paper & Texture', shortLabel: 'Paper', description: 'Surface grain, roughness, scale & tint' },
  { id: 'reference-images', label: 'Reference Images', shortLabel: 'Refs', description: 'Local reference photos for manual study' },
  { id: 'tool-options', label: 'Tool Options', shortLabel: 'Tool', description: 'Active tool controls & tablet preferences' },
];

export const PANEL_META_MAP: Record<PanelId, PanelMeta> = PANEL_REGISTRY.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PanelId, PanelMeta>
);

export interface PanelPlacement {
  id: PanelId;
  visible: boolean;
  zone: DockZone;
  groupId: string;
  order: number;
  collapsed: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface WorkspaceLayout {
  subheaderItems: PanelId[];
  showSubheaderLabels: boolean;
  leftDockWidth: number;
  rightDockWidth: number;
  leftDockCollapsed: boolean;
  rightDockCollapsed: boolean;
  activeTabByGroup: Record<string, PanelId>;
  panels: Record<PanelId, PanelPlacement>;
}

export interface WorkspacePreset {
  id: string;
  name: string;
  description: string;
  isBuiltIn?: boolean;
  layout: WorkspaceLayout;
  updatedAt: number;
}

export interface HistoryLogItem {
  id: string;
  label: string;
  time: number;
}

export interface ReferenceImageItem {
  id: string;
  name: string;
  dataUrl: string;
  opacity: number;
}
