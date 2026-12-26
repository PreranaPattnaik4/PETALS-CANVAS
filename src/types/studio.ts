export type AppView = 'dashboard' | 'workspace';

export type DashboardSection =
  | 'recent'
  | 'artwork'
  | 'brushes'
  | 'custom-brushes'
  | 'tutorials'
  | 'settings';

export type ToolId =
  | 'brush'
  | 'eraser'
  | 'eyedropper'
  | 'hand'
  | 'move'
  | 'line'
  | 'rect'
  | 'ellipse';

export type BrushCategory =
  | 'graphite'
  | 'eraser'
  | 'colored-pencil'
  | 'crayon'
  | 'pastel'
  | 'charcoal'
  | 'watercolor'
  | 'gouache'
  | 'acrylic'
  | 'oil'
  | 'ink'
  | 'airbrush'
  | 'dry-brush'
  | 'texture'
  | 'blending';

export type GraphiteSubtype =
  | 'hb'
  | '2b'
  | '4b'
  | '6b'
  | 'mechanical'
  | 'sketch'
  | 'shading'
  | 'crosshatch'
  | 'eraser-soft'
  | 'eraser-hard'
  | 'eraser-kneaded';

export interface BrushSettings {
  size: number;              // 1 - 220 px
  opacity: number;           // 0.05 - 1
  flow: number;              // 0.05 - 1
  pressureSensitivity: number; // 0 - 1
  tiltSensitivity: number;   // 0 - 1
  spacing: number;           // 0.03 - 0.8 (% of diameter)
  stabilization: number;     // 0 - 0.9
  grain: number;             // 0 - 1 (paper tooth bite)
  hardness: number;          // 0 - 1
  scatter: number;           // 0 - 1
  jitter: number;            // 0 - 1 (angle/size variation)
}

export interface BrushDefinition {
  id: string;
  name: string;
  shortLabel: string;
  category: BrushCategory;
  subtype: GraphiteSubtype;
  engine: 'graphite' | 'eraser';
  description: string;
  isCustom?: boolean;
  isFavourite?: boolean;
  defaultSettings: BrushSettings;
  // Engine physical parameters distinguishing grades
  maxDarkness: number;       // 0..1 pigment ceiling
  toothThreshold: number;    // higher = skips more paper valleys (harder lead)
  widthScale: number;        // base physical core width multiplier
  aspectRatio: number;       // elliptical stamp ratio (1 = round, >1 = flat shading lead)
  tiltWidening: number;      // how much stylus tilt widens broad-side stroke
  edgeRoughness: number;     // irregular graphite tip edge
  crosshatchAngle?: number;  // degrees for crosshatch pencil
}

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn';

export type PaperSurfaceId =
  | 'cold-pressed'
  | 'hot-pressed'
  | 'rough-watercolor'
  | 'smooth-sketch'
  | 'cotton-drawing'
  | 'charcoal-paper'
  | 'pastel-paper'
  | 'canvas'
  | 'linen-canvas'
  | 'handmade-paper';

export interface PaperSettings {
  surface: PaperSurfaceId;
  color: string;
  transparent: boolean;
  grainIntensity: number; // 0 - 1
  roughness: number;      // 0 - 1
  scale: number;          // 0.5 - 2.5
  visible: boolean;
}

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  time: number;
  pointerType: string;
}

export interface StrokeData {
  id: string;
  brushId: string;
  color: string;
  settings: BrushSettings;
  points: StrokePoint[];
  symmetry: SymmetryMode;
}

export type SymmetryMode = 'off' | 'vertical' | 'horizontal' | 'quad';

export interface LayerData {
  id: string;
  name: string;
  visible: boolean;
  opacity: number; // 0 - 1
  blendMode: BlendMode;
  alphaLock: boolean;
  locked: boolean;
  dataUrl?: string; // persisted PNG dataURL for IndexedDB / .petals export
}

export interface ColorPalette {
  id: string;
  name: string;
  colors: string[];
  isBuiltIn?: boolean;
}

export interface CanvasDocument {
  id: string;
  name: string;
  width: number;
  height: number;
  dpi: number;
  paper: PaperSettings;
  layers: LayerData[];
  activeLayerId: string;
  foregroundColor: string;
  backgroundColor: string;
  createdAt: number;
  updatedAt: number;
  thumbnailDataUrl?: string;
}

export interface ProjectMetadata {
  id: string;
  name: string;
  width: number;
  height: number;
  dpi: number;
  layerCount: number;
  paperSurface: PaperSurfaceId;
  transparent: boolean;
  createdAt: number;
  updatedAt: number;
  thumbnailDataUrl?: string;
}

export interface StudioAppSettings {
  stylusOnlyMode: boolean; // palm rejection
  autoSaveEnabled: boolean;
  autoSaveIntervalSec: number;
  showCursorOutline: boolean;
  simulatePressureWithMouse: boolean;
  defaultPaperSurface: PaperSurfaceId;
  defaultPaperColor: string;
  maxUndoSteps: number;
}

export const DEFAULT_APP_SETTINGS: StudioAppSettings = {
  stylusOnlyMode: false,
  autoSaveEnabled: true,
  autoSaveIntervalSec: 12,
  showCursorOutline: true,
  simulatePressureWithMouse: true,
  defaultPaperSurface: 'cold-pressed',
  defaultPaperColor: '#F7F3EB',
  maxUndoSteps: 30,
};

export interface PetalsFileFormat {
  format: 'petals-canvas-project';
  version: number;
  exportedAt: number;
  document: CanvasDocument;
  customBrushes?: BrushDefinition[];
}

export interface RulerState {
  enabled: boolean;
  x: number;     // center x in canvas coordinates
  y: number;     // center y in canvas coordinates
  angle: number; // radians
  length: number;
}
