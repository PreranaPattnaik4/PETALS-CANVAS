export type AppView = 'landing' | 'dashboard' | 'workspace';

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
  | 'smudge'
  | 'eyedropper'
  | 'hand'
  | 'move'
  | 'select-rect'
  | 'select-lasso'
  | 'transform'
  | 'line'
  | 'rect'
  | 'ellipse';

export type BrushCategory =
  | 'graphite'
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
  | 'blending'
  | 'eraser';

export type BrushEngineType =
  | 'graphite'
  | 'eraser'
  | 'colored-pencil'
  | 'crayon'
  | 'charcoal'
  | 'pastel'
  | 'ink'
  | 'airbrush'
  | 'watercolor'
  | 'gouache'
  | 'acrylic'
  | 'oil'
  | 'blending';

export type BrushSubtype = string;

export interface BrushSettings {
  size: number;                // 1 - 1000 px
  opacity: number;             // 0.05 - 1
  flow: number;                // 0.05 - 1
  pressureSensitivity: number; // 0 - 1
  tiltSensitivity: number;     // 0 - 1
  spacing: number;             // 0.02 - 0.8 (% of diameter)
  stabilization: number;       // 0 - 0.9
  grain: number;               // 0 - 1 (paper tooth bite)
  hardness: number;            // 0 - 1
  scatter: number;             // 0 - 1
  jitter: number;              // 0 - 1 (angle/size variation)
  wetness: number;             // 0 - 1 (watercolor/oil flow & wet edge)
  paintDensity: number;        // 0 - 1 (opacity/thickness of pigment)
  colorMixing: number;         // 0 - 1 (pick up & blend underlying color)
  rotation: number;            // -180 - 180 deg (nib / bristle angle)
}

export interface BrushDefinition {
  id: string;
  name: string;
  shortLabel: string;
  category: BrushCategory;
  subtype: BrushSubtype;
  engine: BrushEngineType;
  description: string;
  isCustom?: boolean;
  isFavourite?: boolean;
  defaultSettings: BrushSettings;
  // Physical engine parameters distinguishing brushes within each medium
  maxDarkness: number;       // 0..1 pigment ceiling
  toothThreshold: number;    // higher = skips more paper valleys
  widthScale: number;        // base core width multiplier
  aspectRatio: number;       // elliptical stamp ratio (1 = round, >1 = flat/chisel)
  tiltWidening: number;      // how much stylus tilt widens stroke
  edgeRoughness: number;     // irregular tip edge
  crosshatchAngle?: number;  // degrees for crosshatch/directional pencils
  bristleCount?: number;     // bristle count for acrylic/oil/gouache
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

export type PerspectiveMode = 'off' | '1-point' | '2-point';

export interface PerspectiveGuideState {
  mode: PerspectiveMode;
  horizonY: number; // canvas coords
  vp1X: number;     // canvas coords
  vp2X: number;     // canvas coords
}

export interface SelectionRegion {
  type: 'rect' | 'lasso';
  points: Array<{ x: number; y: number }>; // rect uses 2 corners (min, max), lasso uses polygon
}

export interface TransformState {
  active: boolean;
  cx: number;
  cy: number;
  origW: number;
  origH: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // radians
  flipX: boolean;
  flipY: boolean;
  sourceCanvas: HTMLCanvasElement;
  baseCanvas: HTMLCanvasElement; // layer canvas with selected region lifted out
}

export interface LayerData {
  id: string;
  name: string;
  type?: 'raster' | 'group';
  parentId?: string | null;
  isExpanded?: boolean;
  visible: boolean;
  opacity: number; // 0 - 1
  blendMode: BlendMode;
  alphaLock: boolean;
  clippingMask?: boolean;
  hasMask?: boolean;
  maskEnabled?: boolean;
  editingMask?: boolean;
  locked: boolean;
  dataUrl?: string;
  maskDataUrl?: string;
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
  x: number;
  y: number;
  angle: number;
  length: number;
}
