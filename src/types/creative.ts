import { CanvasDocument, LayerData, PaperSettings, StrokePoint } from './studio';

// ---------- MODULE 1: QuickShape ----------
export type QuickShapeKind =
  | 'line'
  | 'circle'
  | 'ellipse'
  | 'rectangle'
  | 'square'
  | 'triangle'
  | 'polygon'
  | 'arc'
  | 'polyline';

export interface QuickShapeResult {
  kind: QuickShapeKind;
  label: string;
  points: Array<{ x: number; y: number }>; // sampled contour for preview & brush stroke commit
  center: { x: number; y: number };
  rotation: number; // radians
  scale: number;
  closed: boolean;
  confidence: number;
}

export interface QuickShapeSettings {
  enabled: boolean;
  holdDelayMs: number;
  smoothing: number; // 0..1
}

// ---------- MODULE 2: Advanced Drawing Guides ----------
export type GuideType = 'none' | 'grid2d' | 'isometric' | 'perspective';
export type PerspectiveType = 'off' | '1-point' | '2-point' | '3-point';
export type ExtendedSymmetryMode = 'off' | 'vertical' | 'horizontal' | 'quad' | 'radial';

export interface DrawingGuideConfig {
  visible: boolean;
  type: GuideType;
  perspectiveMode: PerspectiveType;
  horizonY: number;
  vp1X: number;
  vp2X: number;
  vp3X: number;
  vp3Y: number;
  gridSpacing: number;
  opacity: number; // 0.1..1
  color: string;
  drawingAssist: boolean;
  symmetry: ExtendedSymmetryMode;
  radialSegments: number; // 4..16
  includeInExport: boolean;
}

// ---------- MODULE 3: QuickMenu ----------
export type QuickMenuActionId =
  | 'undo'
  | 'redo'
  | 'brush'
  | 'eraser'
  | 'eyedropper'
  | 'selection'
  | 'transform'
  | 'quickshape-toggle'
  | 'symmetry-cycle'
  | 'guides-toggle'
  | 'colordrop-toggle'
  | 'reference-companion'
  | 'canvas-flip'
  | 'liquify'
  | 'effects'
  | 'timelapse'
  | 'page-assist'
  | 'clear-layer';

export interface QuickMenuActionMeta {
  id: QuickMenuActionId;
  label: string;
  shortLabel: string;
}

export const QUICK_MENU_ACTIONS: QuickMenuActionMeta[] = [
  { id: 'undo', label: 'Undo', shortLabel: 'Undo' },
  { id: 'redo', label: 'Redo', shortLabel: 'Redo' },
  { id: 'brush', label: 'Brush Tool', shortLabel: 'Brush' },
  { id: 'eraser', label: 'Eraser Tool', shortLabel: 'Eraser' },
  { id: 'eyedropper', label: 'Color Picker', shortLabel: 'Picker' },
  { id: 'selection', label: 'Rect Selection', shortLabel: 'Select' },
  { id: 'transform', label: 'Transform', shortLabel: 'Transform' },
  { id: 'quickshape-toggle', label: 'Toggle QuickShape', shortLabel: 'Q-Shape' },
  { id: 'symmetry-cycle', label: 'Cycle Symmetry', shortLabel: 'Symmetry' },
  { id: 'guides-toggle', label: 'Drawing Guides', shortLabel: 'Guides' },
  { id: 'colordrop-toggle', label: 'ColorDrop Fill', shortLabel: 'ColorDrop' },
  { id: 'reference-companion', label: 'Reference Window', shortLabel: 'Reference' },
  { id: 'canvas-flip', label: 'Flip Canvas View', shortLabel: 'Flip View' },
  { id: 'liquify', label: 'Liquify & Warp', shortLabel: 'Liquify' },
  { id: 'effects', label: 'Effects Studio', shortLabel: 'Effects' },
  { id: 'timelapse', label: 'Time-lapse Studio', shortLabel: 'Time-lapse' },
  { id: 'page-assist', label: 'Page Assist', shortLabel: 'Pages' },
  { id: 'clear-layer', label: 'Clear Active Layer', shortLabel: 'Clear' },
];

export const DEFAULT_QUICK_MENU_SLOTS: QuickMenuActionId[] = [
  'undo',
  'redo',
  'brush',
  'eraser',
  'eyedropper',
  'colordrop-toggle',
  'canvas-flip',
  'reference-companion',
];

// ---------- MODULE 5: Time-lapse Recording ----------
export type TimelapseQuality = 'draft' | 'standard' | 'high';

export type TimelapseOp =
  | {
      kind: 'stroke';
      time: number;
      layerId: string;
      color: string;
      size: number;
      opacity: number;
      isEraser: boolean;
      points: Array<{ x: number; y: number; p: number }>;
    }
  | {
      kind: 'fill';
      time: number;
      layerId: string;
      color: string;
      x: number;
      y: number;
      threshold: number;
      contiguous: boolean;
    }
  | {
      kind: 'effect';
      time: number;
      label: string;
      snapshotDataUrl?: string;
    }
  | {
      kind: 'layer-clear';
      time: number;
      layerId: string;
    };

export interface TimelapseSettings {
  recording: boolean;
  quality: TimelapseQuality;
}

// ---------- MODULE 6: ColorDrop ----------
export interface ColorDropSettings {
  threshold: number; // 0..100
  gapClosing: number; // 0..3 px radius
  contiguous: boolean;
  useReferenceLayer: boolean;
  recolorSelectionOnly: boolean;
}

// ---------- MODULE 7: Liquify ----------
export type LiquifyMode =
  | 'push'
  | 'pull'
  | 'expand'
  | 'pinch'
  | 'twirl-cw'
  | 'twirl-ccw'
  | 'reconstruct';

// ---------- MODULE 8: Effects ----------
export type EffectType =
  | 'hsb'
  | 'color-balance'
  | 'curves'
  | 'gradient-map'
  | 'gaussian-blur'
  | 'motion-blur'
  | 'perspective-blur'
  | 'bloom'
  | 'noise'
  | 'halftone'
  | 'chromatic-aberration';

export interface EffectParams {
  // HSB
  hue: number; // -180..180
  saturation: number; // -100..100
  brightness: number; // -100..100
  // Color Balance
  cbRedCyan: number; // -100..100
  cbGreenMagenta: number;
  cbBlueYellow: number;
  // Curves (5 control knots y in 0..1)
  curvesPoints: number[]; // [shadows, darks, mid, lights, highlights]
  // Gradient map
  gradStart: string;
  gradEnd: string;
  gradMix: number; // 0..1
  // Blurs
  blurRadius: number; // 0..32
  motionAngle: number; // 0..180
  // Bloom
  bloomAmount: number; // 0..1
  bloomThreshold: number; // 0..255
  // Noise
  noiseAmount: number; // 0..1
  noiseMono: boolean;
  // Halftone
  halftoneSize: number; // 4..24
  // Chromatic aberration
  chromaOffset: number; // 0..24
}

export const DEFAULT_EFFECT_PARAMS: EffectParams = {
  hue: 0,
  saturation: 0,
  brightness: 0,
  cbRedCyan: 0,
  cbGreenMagenta: 0,
  cbBlueYellow: 0,
  curvesPoints: [0, 0.25, 0.5, 0.75, 1],
  gradStart: '#2B2118',
  gradEnd: '#F5E7CE',
  gradMix: 0.85,
  blurRadius: 6,
  motionAngle: 0,
  bloomAmount: 0.45,
  bloomThreshold: 170,
  noiseAmount: 0.18,
  noiseMono: true,
  halftoneSize: 8,
  chromaOffset: 6,
};

// ---------- MODULE 9: Page Assist / Digital Sketchbook ----------
export interface SketchbookPage {
  id: string;
  name: string;
  layers: LayerData[];
  activeLayerId: string;
  paper: PaperSettings;
  layerDataUrls: Record<string, string>;
  maskDataUrls: Record<string, string>;
  thumbnailDataUrl?: string;
}

// ---------- MODULE 10: Brush Dynamics Expansion ----------
export interface BrushDynamicsConfig {
  pressureCurve: [number, number, number]; // y at x = 0.25, 0.5, 0.75
  tiltResponse: number; // 0..1
  rotationResponse: number; // 0..1
  speedSize: number; // -1..1 (negative shrinks when fast, positive grows)
  speedOpacity: number; // -1..1
}

export const DEFAULT_BRUSH_DYNAMICS: BrushDynamicsConfig = {
  pressureCurve: [0.25, 0.5, 0.75],
  tiltResponse: 0.5,
  rotationResponse: 0.25,
  speedSize: 0,
  speedOpacity: 0,
};

export interface StrokeCaptureBuffer {
  points: StrokePoint[];
  lastMoveTime: number;
}

export function createDocumentSnapshotFromPage(doc: CanvasDocument, page: SketchbookPage): CanvasDocument {
  return {
    ...doc,
    layers: page.layers.map((l) => ({ ...l })),
    activeLayerId: page.activeLayerId,
    paper: { ...page.paper },
  };
}
