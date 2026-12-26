import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Save,
  SlidersHorizontal,
  Download,
  Pencil,
  Eraser,
  Pipette,
  Hand,
  Move,
  Minus,
  Square,
  Circle,
  Ruler,
  FlipHorizontal2,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Star,
  Copy,
  ZoomIn,
  ZoomOut,
  Droplet,
  BoxSelect,
  Lasso,
  Compass,
  FlipHorizontal,
  FlipVertical,
  Check,
  X,
  Trash2,
  PaintBucket,
  Waves,
  Sparkles,
  Video,
  Shapes,
  Grid2x2,
  ImagePlus,
} from 'lucide-react';
import {
  BrushCategory,
  BrushDefinition,
  BrushSettings,
  CanvasDocument,
  ColorPalette,
  LayerData,
  PaperSettings,
  PerspectiveGuideState,
  PerspectiveMode,
  RulerState,
  SelectionRegion,
  StrokePoint,
  StudioAppSettings,
  SymmetryMode,
  ToolId,
  TransformState,
} from '../../types/studio';
import {
  AnyBrushSession,
  beginBrushStroke,
  continueBrushStroke,
  createBrushSession,
  endBrushStroke,
} from '../../engines/strokeDispatcher';
import { BRUSH_CATEGORIES } from '../../engines/brushRegistry';
import { resolvePressure, snapToRuler, stabilizePoint } from '../../engines/core/strokeMath';
import { getPaperOverlayTile } from '../../utils/paperTexture';
import { rgbToHex } from '../../utils/color';
import { exportPetalsFile, saveProject } from '../../storage/indexedDb';
import { BrushPreviewCanvas } from '../../components/BrushPreviewCanvas';
import { BrushTestPad } from '../brushes/BrushTestPad';
import { ColorStudioPanel } from '../colors/ColorStudioPanel';
import { LayersPanel } from '../layers/LayersPanel';
import { CanvasSettingsModal } from './CanvasSettingsModal';
import { ExportModal } from '../export/ExportModal';
import { BLEND_TO_COMPOSITE, compositeLayerStack } from './layerCompositor';
import {
  drawMarchingAnts,
  drawPerspectiveGuides,
  drawTransformHandles,
  getSelectionBounds,
  traceSelectionPath,
} from './selectionUtils';
import {
  DockZone,
  HistoryLogItem,
  PanelId,
  ReferenceImageItem,
  WorkspaceLayout,
  WorkspacePreset,
} from '../../types/workspace';
import {
  BUILT_IN_WORKSPACE_PRESETS,
  cloneLayout,
  createDefaultLayout,
  loadActivePresetId,
  loadCustomWorkspacePresets,
  loadWorkspaceLayoutAsync,
  loadWorkspaceLayoutSync,
  saveActivePresetId,
  saveCustomWorkspacePresets,
  saveWorkspaceLayout,
} from '../../storage/workspaceStorage';
import { WorkspaceSubheader } from '../workspace/WorkspaceSubheader';
import { WorkspaceCustomizeModal } from '../workspace/WorkspaceCustomizeModal';
import {
  DockColumn,
  DockDropOverlay,
  FloatingPanelWindow,
  usePanelDragController,
} from '../workspace/DockablePanelSystem';
import { MediaLibraryPanel } from '../workspace/panels/MediaLibraryPanel';
import { BrushPresetsPanel } from '../workspace/panels/BrushPresetsPanel';
import { SymmetryPanel } from '../workspace/panels/SymmetryPanel';
import { NavigatorPanel } from '../workspace/panels/NavigatorPanel';
import { HistoryPanel } from '../workspace/panels/HistoryPanel';
import { PaperTexturePanel } from '../workspace/panels/PaperTexturePanel';
import { ReferenceImagesPanel } from '../workspace/panels/ReferenceImagesPanel';
import { ToolOptionsPanel } from '../workspace/panels/ToolOptionsPanel';
import {
  BrushDynamicsConfig,
  ColorDropSettings,
  DEFAULT_BRUSH_DYNAMICS,
  DEFAULT_QUICK_MENU_SLOTS,
  DrawingGuideConfig,
  QuickMenuActionId,
  QuickShapeResult,
  SketchbookPage,
  TimelapseOp,
  TimelapseSettings,
} from '../../types/creative';
import {
  drawQuickShapeOverlay,
  quickShapeToStrokePoints,
  recognizeQuickShape,
} from '../../engines/creative/quickShapeEngine';
import {
  drawAdvancedGuides,
  snapPointWithDrawingAssist,
} from '../../engines/creative/drawingGuidesEngine';
import { applyColorDropFill } from '../../engines/creative/colorDropEngine';
import { DrawingGuidePanel } from '../creative/DrawingGuidePanel';
import { QuickMenuModal } from '../creative/QuickMenuModal';
import { ReferenceCompanion } from '../creative/ReferenceCompanion';
import { TimelapseStudioModal } from '../creative/TimelapseStudioModal';
import { LiquifyStudioModal } from '../creative/LiquifyStudioModal';
import { EffectsStudioModal } from '../creative/EffectsStudioModal';
import { PageAssistPanel } from '../creative/PageAssistPanel';
import { BrushDynamicsPanel } from '../creative/BrushDynamicsPanel';
import { ColorDropBar } from '../creative/ColorDropBar';

interface DrawingWorkspaceProps {
  initialDocument: CanvasDocument;
  initialBrushId?: string;
  allBrushes: BrushDefinition[];
  favouriteBrushIds: string[];
  palettes: ColorPalette[];
  recentColors: string[];
  appSettings: StudioAppSettings;
  onBackToDashboard: () => void;
  onDocumentSaved: (doc: CanvasDocument) => void;
  onToggleFavouriteBrush: (id: string) => void;
  onSaveCustomBrush: (brush: BrushDefinition) => void;
  onUpdateRecentColors: (colors: string[]) => void;
  onUpdatePalettes: (palettes: ColorPalette[]) => void;
  onUpdateAppSettings: (settings: StudioAppSettings) => void;
}

interface HistoryEntry {
  layers: LayerData[];
  activeLayerId: string;
  canvases: Map<string, HTMLCanvasElement>;
  masks: Map<string, HTMLCanvasElement>;
}

function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const ctx = copy.getContext('2d');
  if (ctx) ctx.drawImage(source, 0, 0);
  return copy;
}

function makeBlankCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

export const DrawingWorkspace: React.FC<DrawingWorkspaceProps> = ({
  initialDocument,
  initialBrushId = 'hb-pencil',
  allBrushes,
  favouriteBrushIds,
  palettes,
  recentColors,
  appSettings,
  onBackToDashboard,
  onDocumentSaved,
  onToggleFavouriteBrush,
  onSaveCustomBrush,
  onUpdateRecentColors,
  onUpdatePalettes,
  onUpdateAppSettings,
}) => {
  const [doc, setDoc] = useState<CanvasDocument>(initialDocument);
  const [tool, setTool] = useState<ToolId>('brush');
  const [activeBrushId, setActiveBrushId] = useState<string>(initialBrushId);
  const [activeEraserId, setActiveEraserId] = useState<string>('soft-eraser');
  const [activeBlenderId, setActiveBlenderId] = useState<string>('soft-smudge');
  const [brushCategoryFilter, setBrushCategoryFilter] = useState<BrushCategory | 'all'>('all');
  const [brushSettingsMap, setBrushSettingsMap] = useState<Record<string, BrushSettings>>(() => {
    const map: Record<string, BrushSettings> = {};
    for (const b of allBrushes) map[b.id] = { ...b.defaultSettings };
    return map;
  });

  const [leftOpen, setLeftOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  // Customizable Workspace & Dockable Panel State (kept separate from drawing engine state)
  const [wsLayout, setWsLayout] = useState<WorkspaceLayout>(() => loadWorkspaceLayoutSync());
  const [customPresets, setCustomPresets] = useState<WorkspacePreset[]>(() => loadCustomWorkspacePresets());
  const [activePresetId, setActivePresetId] = useState<string>(() => loadActivePresetId());
  const [showCustomizeWorkspace, setShowCustomizeWorkspace] = useState(false);
  const [referenceImages, setReferenceImages] = useState<ReferenceImageItem[]>([]);
  const [historyLog, setHistoryLog] = useState<HistoryLogItem[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);
  const [navThumbUrl, setNavThumbUrl] = useState('');
  const nextZIndexRef = useRef(60);
  const wsHydratedRef = useRef(false);

  const [showCanvasSettings, setShowCanvasSettings] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('off');
  const [viewFlipH, setViewFlipH] = useState(false);

  const [ruler, setRuler] = useState<RulerState>({
    enabled: false,
    x: initialDocument.width / 2,
    y: initialDocument.height / 2,
    angle: 0,
    length: Math.max(400, initialDocument.width * 0.72),
  });

  const [perspective, setPerspective] = useState<PerspectiveGuideState>({
    mode: 'off',
    horizonY: initialDocument.height * 0.45,
    vp1X: initialDocument.width * 0.25,
    vp2X: initialDocument.width * 0.75,
  });

  const [selection, setSelection] = useState<SelectionRegion | null>(null);
  const [transformActive, setTransformActive] = useState(false);

  // ---- Advanced Creative Tools State (Modules 1–10) ----
  const [quickShapeEnabled, setQuickShapeEnabled] = useState(true);
  const [pendingQuickShape, setPendingQuickShape] = useState<QuickShapeResult | null>(null);
  const pendingQuickShapeRef = useRef<QuickShapeResult | null>(null);
  pendingQuickShapeRef.current = pendingQuickShape;
  const strokePointsBufferRef = useRef<StrokePoint[]>([]);
  const quickShapeTimerRef = useRef<number | null>(null);

  const [guideConfig, setGuideConfig] = useState<DrawingGuideConfig>({
    visible: false,
    type: 'none',
    perspectiveMode: '1-point',
    horizonY: initialDocument.height * 0.45,
    vp1X: initialDocument.width * 0.25,
    vp2X: initialDocument.width * 0.75,
    vp3X: initialDocument.width * 0.5,
    vp3Y: initialDocument.height * 0.9,
    gridSpacing: 96,
    opacity: 0.65,
    color: '#2563EB',
    drawingAssist: false,
    symmetry: 'off',
    radialSegments: 8,
    includeInExport: false,
  });
  const guideConfigRef = useRef<DrawingGuideConfig>(guideConfig);
  guideConfigRef.current = guideConfig;
  const assistStartRef = useRef<{ x: number; y: number } | null>(null);

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [quickMenuSlots, setQuickMenuSlots] = useState<QuickMenuActionId[]>(() => {
    try {
      const saved = localStorage.getItem('petals_quickmenu_slots_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as QuickMenuActionId[];
        if (Array.isArray(parsed) && parsed.length === 8) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_QUICK_MENU_SLOTS;
  });

  const [showRefCompanion, setShowRefCompanion] = useState(false);
  const [showTimelapseModal, setShowTimelapseModal] = useState(false);
  const [timelapseSettings, setTimelapseSettings] = useState<TimelapseSettings>({
    recording: true,
    quality: 'standard',
  });
  const timelapseOpsRef = useRef<TimelapseOp[]>([]);
  const [timelapseCount, setTimelapseCount] = useState(0);

  const [colorDropActive, setColorDropActive] = useState(false);
  const [colorDropSettings, setColorDropSettings] = useState<ColorDropSettings>({
    threshold: 22,
    gapClosing: 1,
    contiguous: true,
    useReferenceLayer: false,
    recolorSelectionOnly: true,
  });

  const [showLiquifyModal, setShowLiquifyModal] = useState(false);
  const [showEffectsModal, setShowEffectsModal] = useState(false);

  const [brushDynamics, setBrushDynamics] = useState<BrushDynamicsConfig>(DEFAULT_BRUSH_DYNAMICS);

  const [pages, setPages] = useState<SketchbookPage[]>(() => [
    {
      id: `page_${Date.now()}`,
      name: 'Page 1',
      layers: initialDocument.layers.map((l) => ({ ...l })),
      activeLayerId: initialDocument.activeLayerId,
      paper: { ...initialDocument.paper },
      layerDataUrls: {},
      maskDataUrls: {},
    },
  ]);
  const [activePageId, setActivePageId] = useState<string>(() => pages[0].id);

  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [statusNote, setStatusNote] = useState<string>('Ready');
  const [zoomPct, setZoomPct] = useState(100);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [layerThumbs, setLayerThumbs] = useState<Record<string, string>>({});
  const [customBrushName, setCustomBrushName] = useState('');
  const [showSaveBrushRow, setShowSaveBrushRow] = useState(false);

  // Refs for 60–120fps drawing without React re-renders per pointer event
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const viewportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const layerMasksRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const strokeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const cursorPosRef = useRef<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });
  const selectionRef = useRef<SelectionRegion | null>(null);
  selectionRef.current = selection;
  const transformRef = useRef<TransformState | null>(null);
  const antsOffsetRef = useRef(0);

  const viewRef = useRef({
    offsetX: 0,
    offsetY: 0,
    zoom: 0.5,
    rotation: 0, // radians
  });

  const activeSessionRef = useRef<AnyBrushSession | null>(null);
  const lastRawPointRef = useRef<StrokePoint | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const isSpaceHeldRef = useRef(false);
  const panLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const moveLayerOriginRef = useRef<{ x: number; y: number; snapshot: HTMLCanvasElement | null } | null>(null);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const rulerDragRef = useRef<{ mode: 'move' | 'rotate'; startX: number; startY: number; origX: number; origY: number; origAngle: number } | null>(null);
  const perspDragRef = useRef<'horizon' | 'vp1' | 'vp2' | 'vp3' | null>(null);
  const transformDragRef = useRef<{
    mode: 'move' | 'scale' | 'rotate';
    startX: number;
    startY: number;
    origCx: number;
    origCy: number;
    origScaleX: number;
    origScaleY: number;
    origRotation: number;
    startDist: number;
    startAngle: number;
  } | null>(null);

  // Multi-touch gesture tracking
  const touchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    dist: number;
    angle: number;
    midX: number;
    midY: number;
    zoom: number;
    rotation: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const dirtyRef = useRef(false);
  const docRef = useRef(doc);
  docRef.current = doc;

  const activeToolBrushId =
    tool === 'eraser' ? activeEraserId : tool === 'smudge' ? activeBlenderId : activeBrushId;
  const activeBrush =
    allBrushes.find((b) => b.id === activeToolBrushId) ?? allBrushes[0];
  const activeSettings: BrushSettings =
    brushSettingsMap[activeBrush.id] ?? activeBrush.defaultSettings;

  const stateRef = useRef({
    tool,
    activeBrush,
    activeSettings,
    symmetry,
    viewFlipH,
    ruler,
    perspective,
    appSettings,
  });
  stateRef.current = { tool, activeBrush, activeSettings, symmetry, viewFlipH, ruler, perspective, appSettings };

  const updateActiveBrushSetting = <K extends keyof BrushSettings>(
    key: K,
    val: BrushSettings[K]
  ) => {
    setBrushSettingsMap((prev) => ({
      ...prev,
      [activeBrush.id]: {
        ...(prev[activeBrush.id] ?? activeBrush.defaultSettings),
        [key]: val,
      },
    }));
  };

  // Sync newly added custom brushes into settings map
  useEffect(() => {
    setBrushSettingsMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const b of allBrushes) {
        if (!next[b.id]) {
          next[b.id] = { ...b.defaultSettings };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [allBrushes]);

  // Fit canvas neatly inside viewport
  const fitCanvasToView = useCallback(() => {
    const container = viewportContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pad = 56;
    const scaleX = (rect.width - pad) / docRef.current.width;
    const scaleY = (rect.height - pad) / docRef.current.height;
    const zoom = Math.max(0.1, Math.min(2.5, Math.min(scaleX, scaleY)));
    viewRef.current = {
      offsetX: rect.width / 2,
      offsetY: rect.height / 2,
      zoom,
      rotation: 0,
    };
    setZoomPct(Math.round(zoom * 100));
    setRotationDeg(0);
    scheduleRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Main viewport render function
  const renderViewport = useCallback(() => {
    const canvas = viewportCanvasRef.current;
    const container = viewportContainerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w <= 0 || h <= 0) return;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentDoc = docRef.current;
    const { offsetX, offsetY, zoom, rotation } = viewRef.current;
    const { viewFlipH: flipH, symmetry: sym, ruler: rl, perspective: persp, tool: curTool, activeSettings: bs, activeBrush: ab, appSettings: aSet } = stateRef.current;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Warm off-white desk backdrop so paper artboard gently pops
    ctx.fillStyle = '#EAE5DC';
    ctx.fillRect(0, 0, w, h);

    // Subtle canvas transform
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.rotate(rotation);
    ctx.scale(flipH ? -zoom : zoom, zoom);
    ctx.translate(-currentDoc.width / 2, -currentDoc.height / 2);

    // Soft studio drop shadow around paper sheet
    ctx.save();
    ctx.shadowColor = 'rgba(35, 33, 30, 0.16)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = currentDoc.paper.transparent ? '#F4F1EB' : currentDoc.paper.color;
    ctx.fillRect(0, 0, currentDoc.width, currentDoc.height);
    ctx.restore();

    // Clip everything inside artboard bounds
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, currentDoc.width, currentDoc.height);
    ctx.clip();

    // Background: transparency checker OR paper fill + world-locked tooth texture
    if (currentDoc.paper.transparent) {
      const checkSize = Math.max(16, Math.round(20 / Math.max(0.25, zoom)));
      ctx.fillStyle = '#E6E2DA';
      ctx.fillRect(0, 0, currentDoc.width, currentDoc.height);
      ctx.fillStyle = '#CFCAC1';
      for (let y = 0; y < currentDoc.height; y += checkSize * 2) {
        for (let x = 0; x < currentDoc.width; x += checkSize * 2) {
          ctx.fillRect(x, y, checkSize, checkSize);
          ctx.fillRect(x + checkSize, y + checkSize, checkSize, checkSize);
        }
      }
    } else {
      ctx.fillStyle = currentDoc.paper.color;
      ctx.fillRect(0, 0, currentDoc.width, currentDoc.height);

      if (currentDoc.paper.visible && currentDoc.paper.grainIntensity > 0.01) {
        const tile = getPaperOverlayTile(currentDoc.paper);
        const pattern = ctx.createPattern(tile, 'repeat');
        if (pattern) {
          if (typeof DOMMatrix !== 'undefined' && pattern.setTransform) {
            pattern.setTransform(new DOMMatrix().scale(currentDoc.paper.scale, currentDoc.paper.scale));
          }
          ctx.save();
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha = Math.min(1, currentDoc.paper.grainIntensity * 0.8 + 0.14);
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, currentDoc.width, currentDoc.height);
          ctx.restore();
        }
      }
    }

    // Composite all visible layers (respecting Groups, Clipping Masks, Layer Masks, and live strokes)
    const strokeCanvas = strokeCanvasRef.current;
    const activeLayerObj = currentDoc.layers.find((l) => l.id === currentDoc.activeLayerId);
    const showLiveStroke =
      isDrawingRef.current &&
      strokeCanvas &&
      curTool !== 'eraser' &&
      curTool !== 'smudge' &&
      curTool !== 'select-rect' &&
      curTool !== 'select-lasso' &&
      curTool !== 'transform' &&
      !activeLayerObj?.editingMask;

    compositeLayerStack(
      ctx,
      currentDoc.layers,
      layerCanvasesRef.current,
      layerMasksRef.current,
      currentDoc.width,
      currentDoc.height,
      currentDoc.width,
      currentDoc.height,
      showLiveStroke && strokeCanvas ? { layerId: currentDoc.activeLayerId, canvas: strokeCanvas } : undefined
    );

    // Advanced Drawing Guides (2D Grid, Isometric, 1/2/3-pt Perspective, Radial Symmetry)
    drawAdvancedGuides(ctx, guideConfigRef.current, currentDoc.width, currentDoc.height, zoom);

    // Fallback to legacy quick Perspective guide button when advanced guide type is none
    if (guideConfigRef.current.type === 'none' && persp.mode !== 'off') {
      drawPerspectiveGuides(ctx, persp, currentDoc.width, currentDoc.height, zoom);
    }

    // QuickShape live overlay preview
    if (pendingQuickShapeRef.current) {
      drawQuickShapeOverlay(ctx, pendingQuickShapeRef.current, zoom);
    }

    // Legacy quick Symmetry guides (kept synchronized)
    if (sym !== 'off' && guideConfigRef.current.symmetry === 'off') {
      ctx.save();
      ctx.strokeStyle = 'rgba(140, 111, 77, 0.72)';
      ctx.lineWidth = Math.max(1, 1.5 / zoom);
      ctx.setLineDash([8 / zoom, 6 / zoom]);
      if (sym === 'vertical' || sym === 'quad') {
        ctx.beginPath();
        ctx.moveTo(currentDoc.width / 2, 0);
        ctx.lineTo(currentDoc.width / 2, currentDoc.height);
        ctx.stroke();
      }
      if (sym === 'horizontal' || sym === 'quad') {
        ctx.beginPath();
        ctx.moveTo(0, currentDoc.height / 2);
        ctx.lineTo(currentDoc.width, currentDoc.height / 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Interactive straight-edge Ruler guide
    if (rl.enabled) {
      ctx.save();
      ctx.translate(rl.x, rl.y);
      ctx.rotate(rl.angle);
      const half = rl.length / 2;
      const rulerH = Math.max(24, 34 / zoom);
      ctx.fillStyle = 'rgba(28, 28, 32, 0.82)';
      ctx.strokeStyle = 'rgba(212, 190, 160, 0.85)';
      ctx.lineWidth = Math.max(1, 1.5 / zoom);
      ctx.fillRect(-half, -rulerH / 2, rl.length, rulerH);
      ctx.strokeRect(-half, -rulerH / 2, rl.length, rulerH);

      ctx.strokeStyle = 'rgba(231, 216, 195, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(half, 0);
      ctx.stroke();

      const handleR = Math.max(6, 9 / zoom);
      ctx.fillStyle = '#D4BEA0';
      ctx.beginPath();
      ctx.arc(-half, 0, handleR, 0, Math.PI * 2);
      ctx.arc(half, 0, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Selection marching ants overlay
    if (selectionRef.current) {
      drawMarchingAnts(ctx, selectionRef.current, zoom, antsOffsetRef.current);
    }

    // Interactive Transform bounding box & handles
    if (transformRef.current?.active) {
      drawTransformHandles(ctx, transformRef.current, zoom);
    }

    ctx.restore(); // end artboard clip
    ctx.restore(); // end artboard transform

    // Crisp brush size cursor circle in screen space
    if (
      aSet.showCursorOutline &&
      cursorPosRef.current.visible &&
      !isPanningRef.current &&
      (curTool === 'brush' || curTool === 'eraser' || curTool === 'smudge' || curTool === 'line' || curTool === 'rect' || curTool === 'ellipse')
    ) {
      const r = Math.max(2.5, (bs.size * ab.widthScale * zoom) / 2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cursorPosRef.current.x, cursorPosRef.current.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cursorPosRef.current.x, cursorPosRef.current.y, Math.max(1.5, r - 1), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(22, 22, 24, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }, []);

  const scheduleRender = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      renderViewport();
    });
  }, [renderViewport]);

  // Refresh tiny thumbnails for layers panel
  const refreshLayerThumbnail = useCallback((layerId: string) => {
    const src = layerCanvasesRef.current.get(layerId);
    if (!src) return;
    const t = document.createElement('canvas');
    const max = 64;
    const s = Math.min(max / src.width, max / src.height, 1);
    t.width = Math.max(1, Math.round(src.width * s));
    t.height = Math.max(1, Math.round(src.height * s));
    const ctx = t.getContext('2d');
    if (ctx) ctx.drawImage(src, 0, 0, t.width, t.height);
    const url = t.toDataURL('image/png');
    setLayerThumbs((prev) => ({ ...prev, [layerId]: url }));
  }, []);

  // Initialize offscreen layer canvases, masks & load persisted PNG data
  useEffect(() => {
    const map = new Map<string, HTMLCanvasElement>();
    const maskMap = new Map<string, HTMLCanvasElement>();
    strokeCanvasRef.current = makeBlankCanvas(initialDocument.width, initialDocument.height);

    let active = true;
    const promises = initialDocument.layers.map(
      (layer) =>
        new Promise<void>((resolve) => {
          const tasks: Array<Promise<void>> = [];
          const c = makeBlankCanvas(initialDocument.width, initialDocument.height);
          map.set(layer.id, c);
          if (layer.dataUrl) {
            tasks.push(
              new Promise<void>((res) => {
                const img = new Image();
                img.onload = () => {
                  if (active) {
                    const ctx = c.getContext('2d');
                    if (ctx) ctx.drawImage(img, 0, 0, c.width, c.height);
                    refreshLayerThumbnail(layer.id);
                  }
                  res();
                };
                img.onerror = () => res();
                img.src = layer.dataUrl!;
              })
            );
          } else {
            refreshLayerThumbnail(layer.id);
          }

          if (layer.hasMask) {
            const mc = makeBlankCanvas(initialDocument.width, initialDocument.height);
            maskMap.set(layer.id, mc);
            if (layer.maskDataUrl) {
              tasks.push(
                new Promise<void>((res) => {
                  const img = new Image();
                  img.onload = () => {
                    if (active) {
                      const mCtx = mc.getContext('2d');
                      if (mCtx) mCtx.drawImage(img, 0, 0, mc.width, mc.height);
                    }
                    res();
                  };
                  img.onerror = () => res();
                  img.src = layer.maskDataUrl!;
                })
              );
            } else {
              const mCtx = mc.getContext('2d');
              if (mCtx) {
                mCtx.fillStyle = '#FFFFFF';
                mCtx.fillRect(0, 0, mc.width, mc.height);
              }
            }
          }

          void Promise.all(tasks).then(() => resolve());
        })
    );

    layerCanvasesRef.current = map;
    layerMasksRef.current = maskMap;
    undoStackRef.current = [];
    redoStackRef.current = [];
    setCanUndo(false);
    setCanRedo(false);
    fitCanvasToView();

    void Promise.all(promises).then(() => {
      if (active) scheduleRender();
    });

    return () => {
      active = false;
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDocument.id]);

  // Re-render when visual state changes
  useEffect(() => {
    scheduleRender();
  }, [doc, symmetry, viewFlipH, ruler, perspective, selection, scheduleRender]);

  // Gentle marching ants animation when selection is active
  useEffect(() => {
    if (!selection) return;
    const id = window.setInterval(() => {
      antsOffsetRef.current = (antsOffsetRef.current + 1.5) % 12;
      scheduleRender();
    }, 120);
    return () => window.clearInterval(id);
  }, [selection, scheduleRender]);

  // ResizeObserver for responsive viewport
  useEffect(() => {
    const container = viewportContainerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => {
      scheduleRender();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [scheduleRender]);

  // Coordinate conversions
  const screenToCanvas = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = viewportCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { offsetX, offsetY, zoom, rotation } = viewRef.current;
    const dx = sx - offsetX;
    const dy = sy - offsetY;
    const cos = Math.cos(-rotation);
    const sin = Math.sin(-rotation);
    const rx = (dx * cos - dy * sin) / zoom;
    const ry = (dx * sin + dy * cos) / zoom;
    const fx = stateRef.current.viewFlipH ? -rx : rx;
    return {
      x: fx + docRef.current.width / 2,
      y: ry + docRef.current.height / 2,
    };
  };

  // Build snapshot entry for Undo/Redo (includes Layer Masks)
  const pushUndoSnapshot = useCallback(
    (modifiedLayerId?: string) => {
      const currentDoc = docRef.current;
      const canvases = new Map<string, HTMLCanvasElement>();
      const masks = new Map<string, HTMLCanvasElement>();
      for (const l of currentDoc.layers) {
        const c = layerCanvasesRef.current.get(l.id);
        if (c) {
          canvases.set(l.id, !modifiedLayerId || l.id === modifiedLayerId ? cloneCanvas(c) : c);
        }
        const m = layerMasksRef.current.get(l.id);
        if (m) {
          masks.set(l.id, !modifiedLayerId || l.id === modifiedLayerId ? cloneCanvas(m) : m);
        }
      }
      undoStackRef.current.push({
        layers: currentDoc.layers.map((l) => ({ ...l })),
        activeLayerId: currentDoc.activeLayerId,
        canvases,
        masks,
      });
      const limit = appSettings.maxUndoSteps;
      if (undoStackRef.current.length > limit) {
        undoStackRef.current.shift();
      }
      redoStackRef.current = [];
      setCanUndo(undoStackRef.current.length > 0);
      setCanRedo(false);
      setUndoCount(undoStackRef.current.length);
      setRedoCount(0);
      const label = modifiedLayerId ? `${stateRef.current.tool === 'eraser' ? 'Eraser' : stateRef.current.tool === 'smudge' ? 'Blend' : stateRef.current.activeBrush.name}` : 'Layer Edit';
      setHistoryLog((prev) => [{ id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, label, time: Date.now() }, ...prev].slice(0, 40));
    },
    [appSettings.maxUndoSteps]
  );

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setSaveState('dirty');
  }, []);

  const restoreEntry = useCallback(
    (entry: HistoryEntry) => {
      const nextMap = new Map<string, HTMLCanvasElement>();
      const nextMasks = new Map<string, HTMLCanvasElement>();
      for (const l of entry.layers) {
        const c = entry.canvases.get(l.id);
        nextMap.set(l.id, c ? cloneCanvas(c) : makeBlankCanvas(docRef.current.width, docRef.current.height));
        const m = entry.masks.get(l.id);
        if (m) nextMasks.set(l.id, cloneCanvas(m));
      }
      layerCanvasesRef.current = nextMap;
      layerMasksRef.current = nextMasks;
      setDoc((prev) => ({
        ...prev,
        layers: entry.layers.map((l) => ({ ...l })),
        activeLayerId: entry.activeLayerId,
      }));
      for (const l of entry.layers) {
        refreshLayerThumbnail(l.id);
      }
      markDirty();
      scheduleRender();
    },
    [markDirty, refreshLayerThumbnail, scheduleRender]
  );

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevEntry = stack.pop()!;
    const currentCanvases = new Map<string, HTMLCanvasElement>();
    const currentMasks = new Map<string, HTMLCanvasElement>();
    for (const l of docRef.current.layers) {
      const c = layerCanvasesRef.current.get(l.id);
      if (c) currentCanvases.set(l.id, cloneCanvas(c));
      const m = layerMasksRef.current.get(l.id);
      if (m) currentMasks.set(l.id, cloneCanvas(m));
    }
    redoStackRef.current.push({
      layers: docRef.current.layers.map((l) => ({ ...l })),
      activeLayerId: docRef.current.activeLayerId,
      canvases: currentCanvases,
      masks: currentMasks,
    });
    restoreEntry(prevEntry);
    setCanUndo(stack.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
    setUndoCount(stack.length);
    setRedoCount(redoStackRef.current.length);
    setStatusNote('Undo');
  }, [restoreEntry]);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;
    const nextEntry = stack.pop()!;
    const currentCanvases = new Map<string, HTMLCanvasElement>();
    const currentMasks = new Map<string, HTMLCanvasElement>();
    for (const l of docRef.current.layers) {
      const c = layerCanvasesRef.current.get(l.id);
      if (c) currentCanvases.set(l.id, cloneCanvas(c));
      const m = layerMasksRef.current.get(l.id);
      if (m) currentMasks.set(l.id, cloneCanvas(m));
    }
    undoStackRef.current.push({
      layers: docRef.current.layers.map((l) => ({ ...l })),
      activeLayerId: docRef.current.activeLayerId,
      canvases: currentCanvases,
      masks: currentMasks,
    });
    restoreEntry(nextEntry);
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setStatusNote('Redo');
  }, [restoreEntry]);

  // Composite export helper (used by Export Studio and project thumbnails)
  const renderComposite = useCallback(
    ({ width, height, includePaper }: { width: number; height: number; includePaper: boolean }) => {
      const currentDoc = docRef.current;
      const out = document.createElement('canvas');
      out.width = width;
      out.height = height;
      const ctx = out.getContext('2d');
      if (!ctx) return out;

      if (includePaper && !currentDoc.paper.transparent) {
        ctx.fillStyle = currentDoc.paper.color;
        ctx.fillRect(0, 0, width, height);
        if (currentDoc.paper.visible && currentDoc.paper.grainIntensity > 0.01) {
          const tile = getPaperOverlayTile(currentDoc.paper);
          const pattern = ctx.createPattern(tile, 'repeat');
          if (pattern) {
            const sx = width / currentDoc.width;
            const sy = height / currentDoc.height;
            if (typeof DOMMatrix !== 'undefined' && pattern.setTransform) {
              pattern.setTransform(
                new DOMMatrix().scale(currentDoc.paper.scale * sx, currentDoc.paper.scale * sy)
              );
            }
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.globalAlpha = Math.min(1, currentDoc.paper.grainIntensity * 0.8 + 0.14);
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
          }
        }
      }

      compositeLayerStack(
        ctx,
        currentDoc.layers,
        layerCanvasesRef.current,
        layerMasksRef.current,
        currentDoc.width,
        currentDoc.height,
        width,
        height
      );

      // Include Drawing Guides in exported artwork only when explicitly requested
      if (guideConfigRef.current.includeInExport && guideConfigRef.current.visible) {
        const sx = width / currentDoc.width;
        const sy = height / currentDoc.height;
        ctx.save();
        ctx.scale(sx, sy);
        drawAdvancedGuides(ctx, guideConfigRef.current, currentDoc.width, currentDoc.height, Math.max(0.2, sx));
        ctx.restore();
      }
      return out;
    },
    []
  );

  // Serialize & persist project into IndexedDB
  const buildSerializedDocument = useCallback((): CanvasDocument => {
    const currentDoc = docRef.current;
    const serializedLayers: LayerData[] = currentDoc.layers.map((l) => {
      const lc = layerCanvasesRef.current.get(l.id);
      const mc = layerMasksRef.current.get(l.id);
      return {
        ...l,
        dataUrl: l.type === 'group' ? undefined : lc ? lc.toDataURL('image/png') : l.dataUrl,
        maskDataUrl: l.hasMask && mc ? mc.toDataURL('image/png') : l.maskDataUrl,
      };
    });

    const maxThumb = 420;
    const scale = Math.min(maxThumb / currentDoc.width, maxThumb / currentDoc.height, 1);
    const thumbCanvas = renderComposite({
      width: Math.max(1, Math.round(currentDoc.width * scale)),
      height: Math.max(1, Math.round(currentDoc.height * scale)),
      includePaper: !currentDoc.paper.transparent,
    });
    const thumbnailDataUrl = thumbCanvas.toDataURL(
      currentDoc.paper.transparent ? 'image/png' : 'image/jpeg',
      currentDoc.paper.transparent ? undefined : 0.84
    );

    return {
      ...currentDoc,
      layers: serializedLayers,
      thumbnailDataUrl,
      updatedAt: Date.now(),
    };
  }, [renderComposite]);

  const handleSave = useCallback(async () => {
    setSaveState('saving');
    try {
      const serialized = buildSerializedDocument();
      await saveProject(serialized);
      dirtyRef.current = false;
      setSaveState('saved');
      onDocumentSaved(serialized);
      setStatusNote('Saved locally');
    } catch {
      setSaveState('dirty');
      setStatusNote('Save failed — storage limit?');
    }
  }, [buildSerializedDocument, onDocumentSaved]);

  // Autosave loop
  useEffect(() => {
    if (!appSettings.autoSaveEnabled) return;
    const timer = window.setInterval(() => {
      if (dirtyRef.current && !isDrawingRef.current) {
        void handleSave();
      }
    }, Math.max(8, appSettings.autoSaveIntervalSec) * 1000);
    return () => window.clearInterval(timer);
  }, [appSettings.autoSaveEnabled, appSettings.autoSaveIntervalSec, handleSave]);

  // Eyedropper sampling from actual composited artwork
  const pickColorAt = (canvasX: number, canvasY: number) => {
    const cx = Math.floor(canvasX);
    const cy = Math.floor(canvasY);
    const d = docRef.current;
    if (cx < 0 || cy < 0 || cx >= d.width || cy >= d.height) return;

    const comp = renderComposite({ width: d.width, height: d.height, includePaper: !d.paper.transparent });
    const ctx = comp.getContext('2d');
    if (!ctx) return;
    const pixel = ctx.getImageData(cx, cy, 1, 1).data;
    if (pixel[3] === 0) return;
    const hex = rgbToHex({ r: pixel[0], g: pixel[1], b: pixel[2] });
    setDoc((prev) => ({ ...prev, foregroundColor: hex }));
    pushRecentColor(hex);
    setStatusNote(`Sampled ${hex}`);
  };

  const pushRecentColor = (hex: string) => {
    const upper = hex.toUpperCase();
    const next = [upper, ...recentColors.filter((c) => c.toUpperCase() !== upper)].slice(0, 18);
    onUpdateRecentColors(next);
  };

  // Draw shape perimeter with active dedicated brush engine
  const drawShapeWithGraphite = (
    ctx: CanvasRenderingContext2D,
    kind: 'line' | 'rect' | 'ellipse',
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => {
    const { activeBrush: ab, activeSettings: bs, symmetry: sym } = stateRef.current;
    const session = createBrushSession(
      ab,
      bs,
      docRef.current.foregroundColor,
      docRef.current.paper,
      sym,
      docRef.current.width,
      docRef.current.height,
      777
    );

    const tracePolyline = (pts: Array<{ x: number; y: number }>) => {
      pts.forEach((p, idx) => {
        const sp: StrokePoint = {
          x: p.x,
          y: p.y,
          pressure: 0.72,
          tiltX: 0,
          tiltY: 0,
          time: idx * 10,
          pointerType: 'pen',
        };
        if (idx === 0) beginBrushStroke(ctx, session, sp);
        else continueBrushStroke(ctx, session, sp);
      });
      endBrushStroke(ctx, session);
    };

    if (kind === 'line') {
      tracePolyline([
        { x: x0, y: y0 },
        { x: x1, y: y1 },
      ]);
    } else if (kind === 'rect') {
      tracePolyline([
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
        { x: x0, y: y0 },
      ]);
    } else if (kind === 'ellipse') {
      const rx = (x1 - x0) / 2;
      const ry = (y1 - y0) / 2;
      const cx = x0 + rx;
      const cy = y0 + ry;
      const pts: Array<{ x: number; y: number }> = [];
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
      }
      tracePolyline(pts);
    }
  };

  // Render active TransformState preview back onto the layer canvas
  const redrawTransformPreview = useCallback((tf: TransformState, layerId: string) => {
    const lc = layerCanvasesRef.current.get(layerId);
    const ctx = lc?.getContext('2d');
    if (!lc || !ctx) return;
    ctx.clearRect(0, 0, lc.width, lc.height);
    ctx.drawImage(tf.baseCanvas, 0, 0);
    ctx.save();
    ctx.translate(tf.cx, tf.cy);
    ctx.rotate(tf.rotation);
    ctx.scale(tf.flipX ? -tf.scaleX : tf.scaleX, tf.flipY ? -tf.scaleY : tf.scaleY);
    ctx.drawImage(tf.sourceCanvas, -tf.origW / 2, -tf.origH / 2, tf.origW, tf.origH);
    ctx.restore();
    scheduleRender();
  }, [scheduleRender]);

  // Lift active layer OR selected region into interactive Transform mode
  const startTransform = useCallback(() => {
    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    if (!activeLayer || activeLayer.type === 'group') return;
    const lc = layerCanvasesRef.current.get(activeLayer.id);
    if (!lc) return;

    pushUndoSnapshot(activeLayer.id);
    const sel = selectionRef.current;
    const bounds = sel ? getSelectionBounds(sel) : null;

    const baseCanvas = cloneCanvas(lc);
    const sourceCanvas = document.createElement('canvas');

    if (sel && bounds) {
      sourceCanvas.width = Math.max(2, Math.round(bounds.w));
      sourceCanvas.height = Math.max(2, Math.round(bounds.h));
      const sCtx = sourceCanvas.getContext('2d');
      if (sCtx) {
        sCtx.save();
        sCtx.translate(-bounds.x, -bounds.y);
        traceSelectionPath(sCtx, sel);
        sCtx.clip();
        sCtx.drawImage(lc, 0, 0);
        sCtx.restore();
      }
      const bCtx = baseCanvas.getContext('2d');
      if (bCtx) {
        bCtx.save();
        traceSelectionPath(bCtx, sel);
        bCtx.clip();
        bCtx.clearRect(0, 0, baseCanvas.width, baseCanvas.height);
        bCtx.restore();
      }
      transformRef.current = {
        active: true,
        cx: bounds.x + bounds.w / 2,
        cy: bounds.y + bounds.h / 2,
        origW: sourceCanvas.width,
        origH: sourceCanvas.height,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        flipX: false,
        flipY: false,
        sourceCanvas,
        baseCanvas,
      };
      setSelection(null);
    } else {
      sourceCanvas.width = lc.width;
      sourceCanvas.height = lc.height;
      sourceCanvas.getContext('2d')?.drawImage(lc, 0, 0);
      baseCanvas.getContext('2d')?.clearRect(0, 0, baseCanvas.width, baseCanvas.height);
      transformRef.current = {
        active: true,
        cx: lc.width / 2,
        cy: lc.height / 2,
        origW: lc.width,
        origH: lc.height,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        flipX: false,
        flipY: false,
        sourceCanvas,
        baseCanvas,
      };
    }

    setTool('transform');
    setTransformActive(true);
    setStatusNote('Transform active');
    redrawTransformPreview(transformRef.current, activeLayer.id);
  }, [pushUndoSnapshot, redrawTransformPreview]);

  const applyTransform = useCallback(() => {
    const tf = transformRef.current;
    if (!tf) return;
    transformRef.current = null;
    setTransformActive(false);
    refreshLayerThumbnail(docRef.current.activeLayerId);
    markDirty();
    setTool('brush');
    setStatusNote('Transform applied');
    scheduleRender();
  }, [markDirty, refreshLayerThumbnail, scheduleRender]);

  const cancelTransform = useCallback(() => {
    const tf = transformRef.current;
    if (!tf) return;
    transformRef.current = null;
    setTransformActive(false);
    handleUndo();
    setTool('brush');
    setStatusNote('Transform canceled');
  }, [handleUndo]);

  const deleteSelectionPixels = useCallback(() => {
    const sel = selectionRef.current;
    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    const lc = activeLayer ? layerCanvasesRef.current.get(activeLayer.id) : null;
    if (!sel || !activeLayer || !lc) return;
    pushUndoSnapshot(activeLayer.id);
    const ctx = lc.getContext('2d');
    if (ctx) {
      ctx.save();
      traceSelectionPath(ctx, sel);
      ctx.clip();
      ctx.clearRect(0, 0, lc.width, lc.height);
      ctx.restore();
    }
    setSelection(null);
    refreshLayerThumbnail(activeLayer.id);
    markDirty();
    scheduleRender();
    setStatusNote('Selection cleared');
  }, [markDirty, pushUndoSnapshot, refreshLayerThumbnail, scheduleRender]);

  // Pointer Event Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvasEl = viewportCanvasRef.current;
    if (!canvasEl) return;
    canvasEl.setPointerCapture(e.pointerId);

    const rect = canvasEl.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    cursorPosRef.current = { x: sx, y: sy, visible: true };

    // Track multi-touch pointers for pinch-zoom / rotate / two-finger pan
    if (e.pointerType === 'touch') {
      touchesRef.current.set(e.pointerId, { x: sx, y: sy });
      if (touchesRef.current.size === 2) {
        if (isDrawingRef.current) {
          isDrawingRef.current = false;
          activeSessionRef.current = null;
          const sc = strokeCanvasRef.current;
          sc?.getContext('2d')?.clearRect(0, 0, sc.width, sc.height);
          if (stateRef.current.tool === 'eraser' || stateRef.current.tool === 'smudge') handleUndo();
        }
        const pts = Array.from(touchesRef.current.values()) as Array<{ x: number; y: number }>;
        pinchStateRef.current = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          angle: Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x),
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
          zoom: viewRef.current.zoom,
          rotation: viewRef.current.rotation,
          offsetX: viewRef.current.offsetX,
          offsetY: viewRef.current.offsetY,
        };
        return;
      }
      if (stateRef.current.appSettings.stylusOnlyMode) {
        isPanningRef.current = true;
        panLastRef.current = { x: sx, y: sy };
        activePointerIdRef.current = e.pointerId;
        return;
      }
    }

    // Middle mouse button or spacebar or Hand tool -> Pan
    if (e.button === 1 || isSpaceHeldRef.current || stateRef.current.tool === 'hand') {
      isPanningRef.current = true;
      panLastRef.current = { x: sx, y: sy };
      activePointerIdRef.current = e.pointerId;
      return;
    }

    const ptCanvas = screenToCanvas(e.clientX, e.clientY);

    // Interactive Perspective Guide VP dragging (legacy + advanced 1/2/3-point)
    if (guideConfigRef.current.visible && guideConfigRef.current.type === 'perspective') {
      const gc = guideConfigRef.current;
      const hitR = Math.max(20, 24 / viewRef.current.zoom);
      if (Math.hypot(ptCanvas.x - gc.vp1X, ptCanvas.y - gc.horizonY) < hitR) {
        perspDragRef.current = 'vp1';
        activePointerIdRef.current = e.pointerId;
        return;
      }
      if ((gc.perspectiveMode === '2-point' || gc.perspectiveMode === '3-point') && Math.hypot(ptCanvas.x - gc.vp2X, ptCanvas.y - gc.horizonY) < hitR) {
        perspDragRef.current = 'vp2';
        activePointerIdRef.current = e.pointerId;
        return;
      }
      if (gc.perspectiveMode === '3-point' && Math.hypot(ptCanvas.x - gc.vp3X, ptCanvas.y - gc.vp3Y) < hitR) {
        perspDragRef.current = 'vp3';
        activePointerIdRef.current = e.pointerId;
        return;
      }
    }
    if (stateRef.current.perspective.mode !== 'off') {
      const pg = stateRef.current.perspective;
      const hitR = Math.max(18, 22 / viewRef.current.zoom);
      if (Math.hypot(ptCanvas.x - pg.vp1X, ptCanvas.y - pg.horizonY) < hitR) {
        perspDragRef.current = 'vp1';
        activePointerIdRef.current = e.pointerId;
        return;
      }
      if (pg.mode === '2-point' && Math.hypot(ptCanvas.x - pg.vp2X, ptCanvas.y - pg.horizonY) < hitR) {
        perspDragRef.current = 'vp2';
        activePointerIdRef.current = e.pointerId;
        return;
      }
    }

    // Interactive Transform handle dragging
    if (stateRef.current.tool === 'transform' && transformRef.current?.active) {
      const tf = transformRef.current;
      const dx = ptCanvas.x - tf.cx;
      const dy = ptCanvas.y - tf.cy;
      const cos = Math.cos(-tf.rotation);
      const sin = Math.sin(-tf.rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const hw = (tf.origW * tf.scaleX) / 2;
      const hh = (tf.origH * tf.scaleY) / 2;
      const hitR = Math.max(18, 24 / viewRef.current.zoom);
      const rotDist = hh + Math.max(24, 34 / viewRef.current.zoom);

      let mode: 'move' | 'scale' | 'rotate' = 'move';
      if (Math.hypot(lx, ly + rotDist) < hitR) {
        mode = 'rotate';
      } else if (
        Math.hypot(Math.abs(lx) - hw, Math.abs(ly) - hh) < hitR
      ) {
        mode = 'scale';
      }

      transformDragRef.current = {
        mode,
        startX: ptCanvas.x,
        startY: ptCanvas.y,
        origCx: tf.cx,
        origCy: tf.cy,
        origScaleX: tf.scaleX,
        origScaleY: tf.scaleY,
        origRotation: tf.rotation,
        startDist: Math.max(10, Math.hypot(dx, dy)),
        startAngle: Math.atan2(dy, dx),
      };
      activePointerIdRef.current = e.pointerId;
      return;
    }

    // Interactive Ruler handle drag / body move
    if (stateRef.current.ruler.enabled) {
      const rl = stateRef.current.ruler;
      const dx = ptCanvas.x - rl.x;
      const dy = ptCanvas.y - rl.y;
      const cos = Math.cos(-rl.angle);
      const sin = Math.sin(-rl.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const half = rl.length / 2;
      const handleRadius = Math.max(18, 26 / viewRef.current.zoom);
      if (Math.abs(Math.abs(lx) - half) < handleRadius && Math.abs(ly) < handleRadius) {
        rulerDragRef.current = { mode: 'rotate', startX: ptCanvas.x, startY: ptCanvas.y, origX: rl.x, origY: rl.y, origAngle: rl.angle };
        activePointerIdRef.current = e.pointerId;
        return;
      }
      if (Math.abs(lx) < half - handleRadius && Math.abs(ly) < Math.max(16, 20 / viewRef.current.zoom)) {
        rulerDragRef.current = { mode: 'move', startX: ptCanvas.x, startY: ptCanvas.y, origX: rl.x, origY: rl.y, origAngle: rl.angle };
        activePointerIdRef.current = e.pointerId;
        return;
      }
    }

    // Selection Tools (Rect / Lasso)
    if (stateRef.current.tool === 'select-rect' || stateRef.current.tool === 'select-lasso') {
      activePointerIdRef.current = e.pointerId;
      isDrawingRef.current = true;
      setSelection({
        type: stateRef.current.tool === 'select-rect' ? 'rect' : 'lasso',
        points: [ptCanvas, ptCanvas],
      });
      return;
    }

    // Eyedropper
    if (stateRef.current.tool === 'eyedropper') {
      pickColorAt(ptCanvas.x, ptCanvas.y);
      setTool('brush');
      return;
    }

    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    if (!activeLayer || activeLayer.type === 'group') {
      setStatusNote('Select a raster layer to draw');
      return;
    }
    const activeLayerCanvas = layerCanvasesRef.current.get(activeLayer.id);
    if (!activeLayerCanvas) return;

    // ColorDrop Flood Fill Mode
    if (colorDropActive) {
      pushUndoSnapshot(activeLayer.id);
      const sampleCanvas = colorDropSettings.useReferenceLayer
        ? renderComposite({ width: docRef.current.width, height: docRef.current.height, includePaper: false })
        : activeLayerCanvas;
      const filled = applyColorDropFill(
        activeLayerCanvas,
        sampleCanvas,
        ptCanvas.x,
        ptCanvas.y,
        docRef.current.foregroundColor,
        colorDropSettings,
        selectionRef.current
      );
      if (filled > 0) {
        if (timelapseSettings.recording) {
          timelapseOpsRef.current.push({
            kind: 'fill',
            time: Date.now(),
            layerId: activeLayer.id,
            color: docRef.current.foregroundColor,
            x: ptCanvas.x,
            y: ptCanvas.y,
            threshold: colorDropSettings.threshold,
            contiguous: colorDropSettings.contiguous,
          });
          setTimelapseCount(timelapseOpsRef.current.length);
        }
        refreshLayerThumbnail(activeLayer.id);
        markDirty();
        scheduleRender();
        setStatusNote(`Filled region (${colorDropSettings.threshold}% threshold)`);
      }
      return;
    }

    // Move Layer tool
    if (stateRef.current.tool === 'move') {
      pushUndoSnapshot(activeLayer.id);
      moveLayerOriginRef.current = {
        x: ptCanvas.x,
        y: ptCanvas.y,
        snapshot: cloneCanvas(activeLayerCanvas),
      };
      activePointerIdRef.current = e.pointerId;
      isDrawingRef.current = true;
      return;
    }

    // Shapes (Line, Rect, Ellipse)
    if (stateRef.current.tool === 'line' || stateRef.current.tool === 'rect' || stateRef.current.tool === 'ellipse') {
      pushUndoSnapshot(activeLayer.id);
      shapeStartRef.current = ptCanvas;
      activePointerIdRef.current = e.pointerId;
      isDrawingRef.current = true;
      const sc = strokeCanvasRef.current;
      sc?.getContext('2d')?.clearRect(0, 0, sc.width, sc.height);
      return;
    }

    // Brush / Eraser / Smudge
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    activePointerIdRef.current = e.pointerId;
    isDrawingRef.current = true;

    const snapped = stateRef.current.ruler.enabled
      ? snapToRuler(
          ptCanvas.x,
          ptCanvas.y,
          stateRef.current.ruler.x,
          stateRef.current.ruler.y,
          stateRef.current.ruler.angle
        )
      : ptCanvas;

    const pressure = resolvePressure(
      e.pressure,
      e.pointerType,
      null,
      snapped.x,
      snapped.y,
      e.timeStamp,
      stateRef.current.appSettings.simulatePressureWithMouse
    );

    const startPoint: StrokePoint = {
      x: snapped.x,
      y: snapped.y,
      pressure,
      tiltX: e.tiltX || 0,
      tiltY: e.tiltY || 0,
      time: e.timeStamp,
      pointerType: e.pointerType,
    };
    lastRawPointRef.current = startPoint;
    assistStartRef.current = { x: startPoint.x, y: startPoint.y };
    strokePointsBufferRef.current = [startPoint];
    if (quickShapeTimerRef.current != null) {
      window.clearTimeout(quickShapeTimerRef.current);
      quickShapeTimerRef.current = null;
    }

    const { activeBrush: ab, activeSettings: bs, symmetry: sym } = stateRef.current;
    pushUndoSnapshot(activeLayer.id);

    const editingMask = Boolean(activeLayer.hasMask && activeLayer.editingMask);
    const maskCanvas = editingMask ? layerMasksRef.current.get(activeLayer.id) : undefined;
    const directCanvas = editingMask && maskCanvas ? maskCanvas : activeLayerCanvas;

    const needsReadCanvas = ab.engine === 'oil' || ab.engine === 'blending';
    const session = createBrushSession(
      ab,
      bs,
      editingMask ? (ab.engine === 'eraser' ? '#000000' : '#FFFFFF') : docRef.current.foregroundColor,
      docRef.current.paper,
      sym,
      docRef.current.width,
      docRef.current.height,
      Date.now(),
      needsReadCanvas ? activeLayerCanvas : undefined
    );
    activeSessionRef.current = session;

    const applySelClip = (c: CanvasRenderingContext2D) => {
      if (selectionRef.current) {
        traceSelectionPath(c, selectionRef.current);
        c.clip();
      }
    };

    if (ab.engine === 'eraser' || ab.engine === 'blending' || editingMask) {
      const ctx = directCanvas.getContext('2d');
      if (ctx) {
        ctx.save();
        applySelClip(ctx);
        if (ab.engine === 'eraser') ctx.globalCompositeOperation = 'destination-out';
        beginBrushStroke(ctx, session, startPoint);
        ctx.restore();
      }
    } else {
      const sc = strokeCanvasRef.current;
      const sCtx = sc?.getContext('2d');
      if (sc && sCtx) {
        sCtx.clearRect(0, 0, sc.width, sc.height);
        sCtx.save();
        applySelClip(sCtx);
        beginBrushStroke(sCtx, session, startPoint);
        sCtx.restore();
      }
      pushRecentColor(docRef.current.foregroundColor);
    }

    const pLabel = editingMask
      ? 'Editing Mask'
      : e.pointerType === 'pen'
        ? `Pen · ${Math.round(pressure * 100)}%`
        : e.pointerType === 'touch'
          ? 'Touch'
          : ab.name;
    setStatusNote(pLabel);
    scheduleRender();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvasEl = viewportCanvasRef.current;
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    cursorPosRef.current = { x: sx, y: sy, visible: true };

    // Handle 2-finger pinch zoom/pan/rotate
    if (e.pointerType === 'touch' && touchesRef.current.has(e.pointerId)) {
      touchesRef.current.set(e.pointerId, { x: sx, y: sy });
      if (touchesRef.current.size === 2 && pinchStateRef.current) {
        const pts = Array.from(touchesRef.current.values()) as Array<{ x: number; y: number }>;
        const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const newAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        const newMidX = (pts[0].x + pts[1].x) / 2;
        const newMidY = (pts[0].y + pts[1].y) / 2;
        const ps = pinchStateRef.current;
        const factor = Math.max(0.2, Math.min(5, newDist / Math.max(10, ps.dist)));
        const nextZoom = Math.max(0.1, Math.min(6, ps.zoom * factor));
        viewRef.current = {
          zoom: nextZoom,
          rotation: ps.rotation + (newAngle - ps.angle),
          offsetX: ps.offsetX + (newMidX - ps.midX),
          offsetY: ps.offsetY + (newMidY - ps.midY),
        };
        setZoomPct(Math.round(nextZoom * 100));
        setRotationDeg(Math.round(((viewRef.current.rotation * 180) / Math.PI) % 360));
        scheduleRender();
        return;
      }
    }

    // Pan
    if (isPanningRef.current && activePointerIdRef.current === e.pointerId) {
      viewRef.current.offsetX += sx - panLastRef.current.x;
      viewRef.current.offsetY += sy - panLastRef.current.y;
      panLastRef.current = { x: sx, y: sy };
      scheduleRender();
      return;
    }

    // Perspective guide dragging (legacy + 3-point)
    if (perspDragRef.current && activePointerIdRef.current === e.pointerId) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const which = perspDragRef.current;
      if (guideConfigRef.current.visible && guideConfigRef.current.type === 'perspective') {
        setGuideConfig((prev) => ({
          ...prev,
          horizonY: which === 'vp3' ? prev.horizonY : pt.y,
          vp1X: which === 'vp1' ? pt.x : prev.vp1X,
          vp2X: which === 'vp2' ? pt.x : prev.vp2X,
          vp3X: which === 'vp3' ? pt.x : prev.vp3X,
          vp3Y: which === 'vp3' ? pt.y : prev.vp3Y,
        }));
      } else {
        setPerspective((prev) => ({
          ...prev,
          horizonY: pt.y,
          vp1X: which === 'vp1' ? pt.x : prev.vp1X,
          vp2X: which === 'vp2' ? pt.x : prev.vp2X,
        }));
      }
      return;
    }

    // Transform handle dragging
    if (transformDragRef.current && transformRef.current && activePointerIdRef.current === e.pointerId) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const td = transformDragRef.current;
      const tf = transformRef.current;
      if (td.mode === 'move') {
        tf.cx = td.origCx + (pt.x - td.startX);
        tf.cy = td.origCy + (pt.y - td.startY);
      } else if (td.mode === 'scale') {
        const curDist = Math.max(10, Math.hypot(pt.x - tf.cx, pt.y - tf.cy));
        const ratio = Math.max(0.1, Math.min(8, curDist / td.startDist));
        tf.scaleX = td.origScaleX * ratio;
        tf.scaleY = td.origScaleY * ratio;
      } else if (td.mode === 'rotate') {
        const ang = Math.atan2(pt.y - tf.cy, pt.x - tf.cx);
        tf.rotation = td.origRotation + (ang - td.startAngle);
      }
      redrawTransformPreview(tf, docRef.current.activeLayerId);
      return;
    }

    // Ruler dragging
    if (rulerDragRef.current && activePointerIdRef.current === e.pointerId) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const rd = rulerDragRef.current;
      if (rd.mode === 'move') {
        setRuler((prev) => ({ ...prev, x: rd.origX + (pt.x - rd.startX), y: rd.origY + (pt.y - rd.startY) }));
      } else {
        setRuler((prev) => ({ ...prev, angle: Math.atan2(pt.y - rd.origY, pt.x - rd.origX) }));
      }
      return;
    }

    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) {
      if (stateRef.current.appSettings.showCursorOutline) scheduleRender();
      return;
    }

    // Selection dragging
    if (stateRef.current.tool === 'select-rect' && selectionRef.current) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      setSelection({ type: 'rect', points: [selectionRef.current.points[0], pt] });
      return;
    }
    if (stateRef.current.tool === 'select-lasso' && selectionRef.current) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const pts = selectionRef.current.points;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 4) {
        setSelection({ type: 'lasso', points: [...pts, pt] });
      }
      return;
    }

    // Move layer
    if (stateRef.current.tool === 'move' && moveLayerOriginRef.current?.snapshot) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const lc = layerCanvasesRef.current.get(docRef.current.activeLayerId);
      const ctx = lc?.getContext('2d');
      if (lc && ctx) {
        const dx = pt.x - moveLayerOriginRef.current.x;
        const dy = pt.y - moveLayerOriginRef.current.y;
        ctx.clearRect(0, 0, lc.width, lc.height);
        ctx.drawImage(moveLayerOriginRef.current.snapshot, dx, dy);
        scheduleRender();
      }
      return;
    }

    // Shape preview
    if (
      shapeStartRef.current &&
      (stateRef.current.tool === 'line' || stateRef.current.tool === 'rect' || stateRef.current.tool === 'ellipse')
    ) {
      const sc = strokeCanvasRef.current;
      const sCtx = sc?.getContext('2d');
      if (sc && sCtx) {
        const pt = screenToCanvas(e.clientX, e.clientY);
        sCtx.clearRect(0, 0, sc.width, sc.height);
        sCtx.save();
        if (selectionRef.current) {
          traceSelectionPath(sCtx, selectionRef.current);
          sCtx.clip();
        }
        drawShapeWithGraphite(
          sCtx,
          stateRef.current.tool,
          shapeStartRef.current.x,
          shapeStartRef.current.y,
          pt.x,
          pt.y
        );
        sCtx.restore();
        scheduleRender();
      }
      return;
    }

    // Active stroke across any of the 13 brush engines with coalesced events
    const session = activeSessionRef.current;
    if (!session) return;

    const nativeEvent = e.nativeEvent as PointerEvent;
    const events =
      typeof nativeEvent.getCoalescedEvents === 'function'
        ? nativeEvent.getCoalescedEvents()
        : [nativeEvent];

    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    const editingMask = Boolean(activeLayer?.hasMask && activeLayer?.editingMask);
    const isEraser = stateRef.current.activeBrush.engine === 'eraser';
    const isDirect = isEraser || stateRef.current.activeBrush.engine === 'blending' || editingMask;

    const targetCanvas = editingMask
      ? layerMasksRef.current.get(docRef.current.activeLayerId)
      : isDirect
        ? layerCanvasesRef.current.get(docRef.current.activeLayerId)
        : strokeCanvasRef.current;
    const ctx = targetCanvas?.getContext('2d');
    if (!ctx) return;

    ctx.save();
    if (selectionRef.current) {
      traceSelectionPath(ctx, selectionRef.current);
      ctx.clip();
    }
    if (isEraser) ctx.globalCompositeOperation = 'destination-out';

    for (const ev of events) {
      const ptRaw = screenToCanvas(ev.clientX, ev.clientY);
      const assisted =
        guideConfigRef.current.drawingAssist && assistStartRef.current
          ? snapPointWithDrawingAssist(assistStartRef.current, ptRaw, guideConfigRef.current)
          : ptRaw;
      const snapped = stateRef.current.ruler.enabled
        ? snapToRuler(assisted.x, assisted.y, stateRef.current.ruler.x, stateRef.current.ruler.y, stateRef.current.ruler.angle)
        : assisted;
      const pressure = resolvePressure(
        ev.pressure,
        ev.pointerType,
        lastRawPointRef.current,
        snapped.x,
        snapped.y,
        ev.timeStamp,
        stateRef.current.appSettings.simulatePressureWithMouse
      );
      const nextRaw: StrokePoint = {
        x: snapped.x,
        y: snapped.y,
        pressure,
        tiltX: ev.tiltX || 0,
        tiltY: ev.tiltY || 0,
        time: ev.timeStamp,
        pointerType: ev.pointerType,
      };
      const stabilized = lastRawPointRef.current
        ? stabilizePoint(lastRawPointRef.current, nextRaw, session.data.settings.stabilization)
        : nextRaw;
      lastRawPointRef.current = stabilized;
      strokePointsBufferRef.current.push(stabilized);
      continueBrushStroke(ctx, session, stabilized);
    }

    // QuickShape hold-to-recognize gesture (triggers when artist pauses at end of stroke)
    if (quickShapeEnabled && stateRef.current.tool === 'brush') {
      if (quickShapeTimerRef.current != null) window.clearTimeout(quickShapeTimerRef.current);
      quickShapeTimerRef.current = window.setTimeout(() => {
        const recognized = recognizeQuickShape(strokePointsBufferRef.current, 0.52);
        if (recognized) {
          setPendingQuickShape(recognized);
          setStatusNote(`QuickShape: ${recognized.label}`);
          scheduleRender();
        }
      }, 520);
    }

    ctx.restore();
    scheduleRender();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    touchesRef.current.delete(e.pointerId);
    if (touchesRef.current.size < 2) {
      pinchStateRef.current = null;
    }

    if (isPanningRef.current && activePointerIdRef.current === e.pointerId) {
      isPanningRef.current = false;
      activePointerIdRef.current = null;
      return;
    }

    if (perspDragRef.current && activePointerIdRef.current === e.pointerId) {
      perspDragRef.current = null;
      activePointerIdRef.current = null;
      return;
    }

    if (transformDragRef.current && activePointerIdRef.current === e.pointerId) {
      transformDragRef.current = null;
      activePointerIdRef.current = null;
      return;
    }

    if (rulerDragRef.current && activePointerIdRef.current === e.pointerId) {
      rulerDragRef.current = null;
      activePointerIdRef.current = null;
      return;
    }

    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) return;

    // Finish selection without modifying canvas
    if (stateRef.current.tool === 'select-rect' || stateRef.current.tool === 'select-lasso') {
      isDrawingRef.current = false;
      activePointerIdRef.current = null;
      if (selectionRef.current && !getSelectionBounds(selectionRef.current)) {
        setSelection(null);
      } else {
        setStatusNote('Selection active');
      }
      scheduleRender();
      return;
    }

    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    const activeLayerCanvas = activeLayer ? layerCanvasesRef.current.get(activeLayer.id) : null;
    const sc = strokeCanvasRef.current;

    if (activeSessionRef.current) {
      const editingMask = Boolean(activeLayer?.hasMask && activeLayer?.editingMask);
      const isDirect =
        stateRef.current.activeBrush.engine === 'eraser' ||
        stateRef.current.activeBrush.engine === 'blending' ||
        editingMask;
      const target = editingMask
        ? layerMasksRef.current.get(docRef.current.activeLayerId)
        : isDirect
          ? activeLayerCanvas
          : sc;
      const tCtx = target?.getContext('2d');
      if (tCtx) endBrushStroke(tCtx, activeSessionRef.current);
    }

    if (activeLayer && activeLayerCanvas && sc) {
      const editingMask = Boolean(activeLayer.hasMask && activeLayer.editingMask);
      const isDirect =
        stateRef.current.tool === 'eraser' ||
        stateRef.current.tool === 'smudge' ||
        stateRef.current.tool === 'move' ||
        stateRef.current.activeBrush.engine === 'blending' ||
        editingMask;
      if (!isDirect) {
        const lCtx = activeLayerCanvas.getContext('2d');
        if (lCtx) {
          lCtx.save();
          if (activeLayer.alphaLock) {
            lCtx.globalCompositeOperation = 'source-atop';
          }
          lCtx.drawImage(sc, 0, 0);
          lCtx.restore();
        }
        sc.getContext('2d')?.clearRect(0, 0, sc.width, sc.height);
      }
      refreshLayerThumbnail(activeLayer.id);
      markDirty();
    }

    if (quickShapeTimerRef.current != null) {
      window.clearTimeout(quickShapeTimerRef.current);
      quickShapeTimerRef.current = null;
    }

    // Record compact Time-lapse operation (zero raster copy overhead)
    if (timelapseSettings.recording && activeLayer && strokePointsBufferRef.current.length > 0) {
      const rawPts = strokePointsBufferRef.current;
      const stride = Math.max(1, Math.ceil(rawPts.length / 48));
      const sampled = rawPts
        .filter((_, idx) => idx % stride === 0 || idx === rawPts.length - 1)
        .map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), p: Number(p.pressure.toFixed(2)) }));
      timelapseOpsRef.current.push({
        kind: 'stroke',
        time: Date.now(),
        layerId: activeLayer.id,
        color: docRef.current.foregroundColor,
        size: stateRef.current.activeSettings.size,
        opacity: stateRef.current.activeSettings.opacity,
        isEraser: stateRef.current.activeBrush.engine === 'eraser',
        points: sampled,
      });
      setTimelapseCount(timelapseOpsRef.current.length);
    }

    isDrawingRef.current = false;
    activeSessionRef.current = null;
    lastRawPointRef.current = null;
    assistStartRef.current = null;
    moveLayerOriginRef.current = null;
    shapeStartRef.current = null;
    activePointerIdRef.current = null;
    setStatusNote('Ready');
    scheduleRender();
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    const prevZoom = viewRef.current.zoom;
    const nextZoom = Math.max(0.1, Math.min(8, prevZoom * factor));
    const ratio = nextZoom / prevZoom;
    viewRef.current.offsetX = sx - (sx - viewRef.current.offsetX) * ratio;
    viewRef.current.offsetY = sy - (sy - viewRef.current.offsetY) * ratio;
    viewRef.current.zoom = nextZoom;
    setZoomPct(Math.round(nextZoom * 100));
    scheduleRender();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        isSpaceHeldRef.current = true;
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      } else if (e.key.toLowerCase() === 'b') {
        setTool('brush');
      } else if (e.key.toLowerCase() === 'e') {
        setTool('eraser');
      } else if (e.key.toLowerCase() === 'i') {
        setTool('eyedropper');
      } else if (e.key.toLowerCase() === 'h') {
        setTool('hand');
      } else if (e.key === '[') {
        updateActiveBrushSetting('size', Math.max(1, Math.round(activeSettings.size - Math.max(1, activeSettings.size * 0.15))));
      } else if (e.key === ']') {
        updateActiveBrushSetting('size', Math.min(1000, Math.round(activeSettings.size + Math.max(1, activeSettings.size * 0.15))));
      } else if (e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setQuickMenuOpen((v) => !v);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setLeftOpen((v) => !v);
        setWsLayout((prev) => ({
          ...prev,
          leftDockCollapsed: !prev.leftDockCollapsed,
          rightDockCollapsed: !prev.rightDockCollapsed,
        }));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') isSpaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  // Layer actions
  const addLayer = () => {
    pushUndoSnapshot();
    const id = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const c = makeBlankCanvas(doc.width, doc.height);
    layerCanvasesRef.current.set(id, c);
    setDoc((prev) => ({
      ...prev,
      layers: [
        ...prev.layers,
        {
          id,
          name: `Layer ${prev.layers.length + 1}`,
          visible: true,
          opacity: 1,
          blendMode: 'normal',
          alphaLock: false,
          locked: false,
        },
      ],
      activeLayerId: id,
    }));
    refreshLayerThumbnail(id);
    markDirty();
  };

  const duplicateLayer = (id: string) => {
    const src = doc.layers.find((l) => l.id === id);
    const srcCanvas = layerCanvasesRef.current.get(id);
    if (!src || !srcCanvas) return;
    pushUndoSnapshot();
    const newId = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    layerCanvasesRef.current.set(newId, cloneCanvas(srcCanvas));
    const idx = doc.layers.findIndex((l) => l.id === id);
    const nextLayers = [...doc.layers];
    nextLayers.splice(idx + 1, 0, { ...src, id: newId, name: `${src.name} Copy` });
    setDoc((prev) => ({ ...prev, layers: nextLayers, activeLayerId: newId }));
    refreshLayerThumbnail(newId);
    markDirty();
  };

  const deleteLayer = (id: string) => {
    if (doc.layers.length <= 1) return;
    pushUndoSnapshot();
    const idx = doc.layers.findIndex((l) => l.id === id);
    const nextLayers = doc.layers.filter((l) => l.id !== id);
    layerCanvasesRef.current.delete(id);
    const nextActive =
      doc.activeLayerId === id
        ? nextLayers[Math.max(0, idx - 1)].id
        : doc.activeLayerId;
    setDoc((prev) => ({ ...prev, layers: nextLayers, activeLayerId: nextActive }));
    markDirty();
    scheduleRender();
  };

  const clearLayer = (id: string) => {
    const c = layerCanvasesRef.current.get(id);
    if (!c) return;
    pushUndoSnapshot(id);
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    refreshLayerThumbnail(id);
    markDirty();
    scheduleRender();
  };

  const mergeDown = (id: string) => {
    const idx = doc.layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const upper = doc.layers[idx];
    const lower = doc.layers[idx - 1];
    const upperC = layerCanvasesRef.current.get(upper.id);
    const lowerC = layerCanvasesRef.current.get(lower.id);
    if (!upperC || !lowerC) return;

    pushUndoSnapshot(lower.id);
    const lCtx = lowerC.getContext('2d');
    if (lCtx && upper.visible) {
      lCtx.save();
      lCtx.globalAlpha = upper.opacity;
      lCtx.globalCompositeOperation = BLEND_TO_COMPOSITE[upper.blendMode] ?? 'source-over';
      lCtx.drawImage(upperC, 0, 0);
      lCtx.restore();
    }
    layerCanvasesRef.current.delete(upper.id);
    const nextLayers = doc.layers.filter((l) => l.id !== upper.id);
    setDoc((prev) => ({ ...prev, layers: nextLayers, activeLayerId: lower.id }));
    refreshLayerThumbnail(lower.id);
    markDirty();
    scheduleRender();
  };

  const moveLayerOrder = (id: string, dir: 'up' | 'down') => {
    const idx = doc.layers.findIndex((l) => l.id === id);
    const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (idx < 0 || targetIdx < 0 || targetIdx >= doc.layers.length) return;
    pushUndoSnapshot();
    const next = [...doc.layers];
    const [item] = next.splice(idx, 1);
    next.splice(targetIdx, 0, item);
    setDoc((prev) => ({ ...prev, layers: next }));
    markDirty();
    scheduleRender();
  };

  const addGroup = () => {
    pushUndoSnapshot();
    const id = `group_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setDoc((prev) => ({
      ...prev,
      layers: [
        ...prev.layers,
        {
          id,
          name: `Group ${prev.layers.filter((l) => l.type === 'group').length + 1}`,
          type: 'group',
          isExpanded: true,
          visible: true,
          opacity: 1,
          blendMode: 'normal',
          alphaLock: false,
          locked: false,
        },
      ],
      activeLayerId: id,
    }));
    markDirty();
  };

  const toggleLayerMask = (id: string) => {
    const layer = doc.layers.find((l) => l.id === id);
    if (!layer || layer.type === 'group') return;
    pushUndoSnapshot(id);
    if (layer.hasMask) {
      layerMasksRef.current.delete(id);
      setDoc((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id === id ? { ...l, hasMask: false, maskEnabled: false, editingMask: false, maskDataUrl: undefined } : l
        ),
      }));
    } else {
      const mc = makeBlankCanvas(doc.width, doc.height);
      const mCtx = mc.getContext('2d');
      if (mCtx) {
        mCtx.fillStyle = '#FFFFFF';
        mCtx.fillRect(0, 0, mc.width, mc.height);
      }
      layerMasksRef.current.set(id, mc);
      setDoc((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id === id ? { ...l, hasMask: true, maskEnabled: true, editingMask: true } : l
        ),
      }));
    }
    markDirty();
    scheduleRender();
  };

  const cycleSymmetry = () => {
    const order: SymmetryMode[] = ['off', 'vertical', 'horizontal', 'quad'];
    const next = order[(order.indexOf(symmetry) + 1) % order.length];
    setSymmetry(next);
    setStatusNote(next === 'off' ? 'Symmetry off' : `Symmetry: ${next}`);
  };

  const cyclePerspective = () => {
    const order: PerspectiveMode[] = ['off', '1-point', '2-point'];
    const next = order[(order.indexOf(perspective.mode) + 1) % order.length];
    setPerspective((prev) => ({ ...prev, mode: next }));
    setStatusNote(next === 'off' ? 'Perspective off' : `Perspective: ${next}`);
  };

  const zoomBy = (factor: number) => {
    const next = Math.max(0.1, Math.min(8, viewRef.current.zoom * factor));
    viewRef.current.zoom = next;
    setZoomPct(Math.round(next * 100));
    scheduleRender();
  };

  const handleSaveBrushAsCustom = () => {
    const name = customBrushName.trim() || `${activeBrush.name} Custom`;
    const copy: BrushDefinition = {
      ...activeBrush,
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      isCustom: true,
      defaultSettings: { ...activeSettings },
    };
    onSaveCustomBrush(copy);
    setActiveBrushId(copy.id);
    setBrushSettingsMap((prev) => ({ ...prev, [copy.id]: { ...activeSettings } }));
    setCustomBrushName('');
    setShowSaveBrushRow(false);
    setStatusNote(`Saved "${name}"`);
  };

  const filteredBrushes = allBrushes.filter((b) =>
    brushCategoryFilter === 'all' ? b.engine !== 'eraser' : b.category === brushCategoryFilter
  );
  const eraserBrushes = allBrushes.filter((b) => b.engine === 'eraser');

  // Hydrate workspace layout from IndexedDB once on mount
  useEffect(() => {
    let active = true;
    loadWorkspaceLayoutAsync().then((loaded) => {
      if (active && loaded) {
        setWsLayout(loaded);
      }
      wsHydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace layout cleanly whenever updated
  useEffect(() => {
    if (!wsHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      void saveWorkspaceLayout(wsLayout);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [wsLayout]);

  // Refresh navigator thumbnail when navigator panel is visible or document changes
  const navigatorVisible =
    wsLayout.panels.navigator.visible &&
    (wsLayout.panels.navigator.zone === 'floating' ||
      (wsLayout.panels.navigator.zone === 'left' && !wsLayout.leftDockCollapsed) ||
      (wsLayout.panels.navigator.zone === 'right' && !wsLayout.rightDockCollapsed));

  const overviewVisible = navigatorVisible || showRefCompanion;

  useEffect(() => {
    if (!overviewVisible) return;
    const timer = window.setTimeout(() => {
      const thumb = renderComposite({ width: 240, height: Math.max(80, Math.round(240 * (doc.height / doc.width))), includePaper: !doc.paper.transparent });
      setNavThumbUrl(thumb.toDataURL('image/png'));
    }, 240);
    return () => window.clearTimeout(timer);
  }, [overviewVisible, doc, saveState, undoCount, redoCount, renderComposite]);

  const allWorkspacePresets = [...BUILT_IN_WORKSPACE_PRESETS, ...customPresets];
  const activePresetName =
    allWorkspacePresets.find((p) => p.id === activePresetId)?.name ?? 'Custom Workspace';

  const focusPanel = useCallback((id: PanelId) => {
    setWsLayout((prev) => {
      const target = prev.panels[id];
      if (!target) return prev;
      const nextZ = ++nextZIndexRef.current;
      const nextPanels = {
        ...prev.panels,
        [id]: { ...target, visible: true, collapsed: false, zIndex: nextZ },
      };
      const nextTabs = { ...prev.activeTabByGroup };
      if (target.zone !== 'floating') {
        nextTabs[target.groupId] = id;
      }
      return {
        ...prev,
        leftDockCollapsed: target.zone === 'left' ? false : prev.leftDockCollapsed,
        rightDockCollapsed: target.zone === 'right' ? false : prev.rightDockCollapsed,
        activeTabByGroup: nextTabs,
        panels: nextPanels,
      };
    });
  }, []);

  const togglePanelFromSubheader = useCallback((id: PanelId) => {
    setWsLayout((prev) => {
      const target = prev.panels[id];
      if (!target) return prev;
      const isDockOpen =
        target.zone === 'floating' ||
        (target.zone === 'left' && !prev.leftDockCollapsed) ||
        (target.zone === 'right' && !prev.rightDockCollapsed);
      const isCurrentTab =
        target.zone === 'floating' || prev.activeTabByGroup[target.groupId] === id;

      if (target.visible && isDockOpen && isCurrentTab) {
        if (target.zone === 'floating') {
          return {
            ...prev,
            panels: { ...prev.panels, [id]: { ...target, visible: false } },
          };
        }
        return {
          ...prev,
          leftDockCollapsed: target.zone === 'left' ? true : prev.leftDockCollapsed,
          rightDockCollapsed: target.zone === 'right' ? true : prev.rightDockCollapsed,
        };
      }

      const nextZ = ++nextZIndexRef.current;
      const nextTabs = { ...prev.activeTabByGroup };
      if (target.zone !== 'floating') {
        nextTabs[target.groupId] = id;
      }
      return {
        ...prev,
        leftDockCollapsed: target.zone === 'left' ? false : prev.leftDockCollapsed,
        rightDockCollapsed: target.zone === 'right' ? false : prev.rightDockCollapsed,
        activeTabByGroup: nextTabs,
        panels: {
          ...prev.panels,
          [id]: { ...target, visible: true, collapsed: false, zIndex: nextZ },
        },
      };
    });
  }, []);

  const movePanelToZone = useCallback((id: PanelId, zone: DockZone, dropX?: number, dropY?: number) => {
    setWsLayout((prev) => {
      const target = prev.panels[id];
      if (!target) return prev;
      const nextZ = ++nextZIndexRef.current;
      const nextGroupId =
        zone === 'left' ? 'main_left' : zone === 'right' ? 'main_right' : `flt_${id}`;
      const nextX =
        zone === 'floating'
          ? Math.max(16, Math.min(window.innerWidth - 320, Math.round((dropX ?? 160) - 140)))
          : target.x;
      const nextY =
        zone === 'floating'
          ? Math.max(64, Math.min(window.innerHeight - 240, Math.round((dropY ?? 140) - 20)))
          : target.y;

      const updated: WorkspaceLayout = {
        ...prev,
        leftDockCollapsed: zone === 'left' ? false : prev.leftDockCollapsed,
        rightDockCollapsed: zone === 'right' ? false : prev.rightDockCollapsed,
        activeTabByGroup:
          zone === 'floating'
            ? prev.activeTabByGroup
            : { ...prev.activeTabByGroup, [nextGroupId]: id },
        panels: {
          ...prev.panels,
          [id]: {
            ...target,
            visible: true,
            collapsed: false,
            zone,
            groupId: nextGroupId,
            x: nextX,
            y: nextY,
            zIndex: nextZ,
          },
        },
      };
      return updated;
    });
  }, []);

  const { drag: activePanelDrag, startDrag: startPanelDrag } = usePanelDragController(
    (panelId, zone, dropX, dropY) => {
      movePanelToZone(panelId, zone, dropX, dropY);
    }
  );

  const handleReorderSubheader = useCallback((fromIndex: number, toIndex: number) => {
    setWsLayout((prev) => {
      const next = [...prev.subheaderItems];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return { ...prev, subheaderItems: next };
    });
  }, []);

  const handleSaveWorkspacePreset = useCallback(
    (name: string) => {
      const preset: WorkspacePreset = {
        id: `ws_${Date.now()}`,
        name,
        description: `Custom layout with ${wsLayout.subheaderItems.length} pinned subheader panels.`,
        isBuiltIn: false,
        updatedAt: Date.now(),
        layout: cloneLayout(wsLayout),
      };
      const next = [...customPresets, preset];
      setCustomPresets(next);
      setActivePresetId(preset.id);
      saveActivePresetId(preset.id);
      void saveCustomWorkspacePresets(next);
      setStatusNote(`Saved workspace "${name}"`);
    },
    [wsLayout, customPresets]
  );

  const handleApplyWorkspacePreset = useCallback((preset: WorkspacePreset) => {
    setWsLayout(cloneLayout(preset.layout));
    setActivePresetId(preset.id);
    saveActivePresetId(preset.id);
    setStatusNote(`Loaded "${preset.name}"`);
  }, []);

  const handleDeleteWorkspacePreset = useCallback(
    (id: string) => {
      const next = customPresets.filter((p) => p.id !== id);
      setCustomPresets(next);
      void saveCustomWorkspacePresets(next);
      if (activePresetId === id) {
        setActivePresetId('preset-default');
        saveActivePresetId('preset-default');
      }
    },
    [customPresets, activePresetId]
  );

  const handleResetWorkspace = useCallback(() => {
    const def = createDefaultLayout();
    setWsLayout(def);
    setLeftOpen(true);
    setActivePresetId('preset-default');
    saveActivePresetId('preset-default');
    void saveWorkspaceLayout(def);
    setStatusNote('Default mode restored');
  }, []);

  const handleSetZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(0.15, Math.min(8, nextZoom));
      viewRef.current.zoom = clamped;
      setZoomPct(Math.round(clamped * 100));
      scheduleRender();
    },
    [scheduleRender]
  );

  const handleSaveNamedBrushPreset = useCallback(
    (name: string) => {
      const copy: BrushDefinition = {
        ...activeBrush,
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        isCustom: true,
        defaultSettings: { ...activeSettings },
      };
      onSaveCustomBrush(copy);
      setActiveBrushId(copy.id);
      setBrushSettingsMap((prev) => ({ ...prev, [copy.id]: { ...activeSettings } }));
      setStatusNote(`Saved "${name}"`);
    },
    [activeBrush, activeSettings, onSaveCustomBrush]
  );

  const renderPanelContent = (panelId: PanelId): React.ReactNode => {
    switch (panelId) {
      case 'brushes':
        return (
          <div className="p-3.5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setBrushCategoryFilter('all')}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  brushCategoryFilter === 'all'
                    ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                    : 'bg-[#FFFFFF] text-[#5F5A52] border-[#DCD6CA] hover:bg-[#EFECE5]'
                }`}
              >
                All
              </button>
              {BRUSH_CATEGORIES.filter((c) => c.id !== 'eraser').map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setBrushCategoryFilter(cat.id)}
                  className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    brushCategoryFilter === cat.id
                      ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                      : 'bg-[#FFFFFF] text-[#5F5A52] border-[#DCD6CA] hover:bg-[#EFECE5]'
                  }`}
                >
                  {cat.shortName}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#5F5A52]">
                {brushCategoryFilter === 'all'
                  ? `All Brushes (${filteredBrushes.length})`
                  : `${BRUSH_CATEGORIES.find((c) => c.id === brushCategoryFilter)?.name ?? 'Brushes'} (${filteredBrushes.length})`}
              </div>
              <div className="space-y-2">
                {filteredBrushes.map((brush) => {
                  const isBlend = brush.engine === 'blending';
                  const selected = isBlend
                    ? tool === 'smudge' && activeBlenderId === brush.id
                    : tool !== 'eraser' && tool !== 'smudge' && activeBrushId === brush.id;
                  const isFav = favouriteBrushIds.includes(brush.id);
                  return (
                    <div
                      key={brush.id}
                      onClick={() => {
                        if (isBlend) {
                          setActiveBlenderId(brush.id);
                          setTool('smudge');
                        } else {
                          setActiveBrushId(brush.id);
                          setTool('brush');
                        }
                      }}
                      className={`card-shine-sm rounded-xl border p-3 space-y-2 cursor-pointer ${
                        selected
                          ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                          : 'border-[#E0DAD0] bg-[#FFFFFF] hover:border-[#BDB19E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#1B1917] truncate">
                            {brush.name}
                          </div>
                          <div className="text-[10px] text-[#7B746A] capitalize">
                            {brush.category.replace('-', ' ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavouriteBrush(brush.id);
                          }}
                          className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-[#E7E2D8] cursor-pointer ${
                            isFav ? 'text-[#8C6F4D]' : 'text-[#8C857A] hover:text-[#1B1917]'
                          }`}
                          aria-label={`Favourite ${brush.name}`}
                        >
                          <Star className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                      <BrushPreviewCanvas
                        brush={brush}
                        settings={brushSettingsMap[brush.id] ?? brush.defaultSettings}
                        color={doc.foregroundColor}
                        paperColor={doc.paper.transparent ? '#F7F3EB' : doc.paper.color}
                        paperSurface={doc.paper.surface}
                        width={250}
                        height={38}
                        className="w-full"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#E5E0D6]">
              <div className="text-xs font-semibold text-[#5F5A52]">Erasers</div>
              <div className="space-y-2">
                {eraserBrushes.map((brush) => {
                  const selected = tool === 'eraser' && activeEraserId === brush.id;
                  return (
                    <div
                      key={brush.id}
                      onClick={() => {
                        setActiveEraserId(brush.id);
                        setTool('eraser');
                      }}
                      className={`card-shine-sm rounded-xl border p-3 space-y-2 cursor-pointer ${
                        selected
                          ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                          : 'border-[#E0DAD0] bg-[#FFFFFF] hover:border-[#BDB19E]'
                      }`}
                    >
                      <div className="text-sm font-medium text-[#1B1917]">{brush.name}</div>
                      <BrushPreviewCanvas
                        brush={brush}
                        settings={brushSettingsMap[brush.id] ?? brush.defaultSettings}
                        width={250}
                        height={32}
                        className="w-full"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case 'brush-settings':
        return (
          <div className="p-3.5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#1B1917] truncate">{activeBrush.name}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setBrushSettingsMap((prev) => ({
                        ...prev,
                        [activeBrush.id]: { ...activeBrush.defaultSettings },
                      }))
                    }
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                    title="Reset brush to default"
                    aria-label="Reset brush"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSaveBrushRow((v) => !v)}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#8C6F4D] hover:bg-[#ECE7DD] cursor-pointer"
                    title="Save custom brush preset"
                    aria-label="Save custom preset"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#6B655C] leading-snug">{activeBrush.description}</p>
            </div>

            {showSaveBrushRow && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveBrushAsCustom();
                }}
              >
                <input
                  type="text"
                  value={customBrushName}
                  onChange={(e) => setCustomBrushName(e.target.value)}
                  placeholder="Preset name"
                  className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#1B1917]"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 min-h-[40px] rounded-lg bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}

            <BrushTestPad
              brush={activeBrush}
              settings={activeSettings}
              color={doc.foregroundColor}
              paper={doc.paper}
              height={96}
            />

            <div className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#5F5A52]">Size</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={Math.round(activeSettings.size)}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (!Number.isNaN(n)) updateActiveBrushSetting('size', Math.max(1, Math.min(1000, Math.round(n))));
                      }}
                      className="w-16 rounded-md border border-[#D4CCC0] bg-[#FFFFFF] px-1.5 py-0.5 text-right font-mono-num text-[#1B1917] font-medium focus:border-[#8C6F4D] focus:outline-none"
                      aria-label="Brush size pixels"
                    />
                    <span className="text-[#6B655C] font-mono-num">px</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={1}
                  value={Math.round(Math.sqrt(Math.max(0, activeSettings.size - 1) / 999) * 1000)}
                  onChange={(e) => {
                    const t = Number(e.target.value) / 1000;
                    updateActiveBrushSetting('size', Math.max(1, Math.min(1000, Math.round(1 + t * t * 999))));
                  }}
                  className="studio-slider"
                  aria-label="Brush size slider"
                />
              </div>
              <BrushSlider label="Opacity" value={activeSettings.opacity} min={0.05} max={1} step={0.01} display={`${Math.round(activeSettings.opacity * 100)}%`} onChange={(v) => updateActiveBrushSetting('opacity', v)} />
              <BrushSlider label="Flow" value={activeSettings.flow} min={0.05} max={1} step={0.01} display={`${Math.round(activeSettings.flow * 100)}%`} onChange={(v) => updateActiveBrushSetting('flow', v)} />
              <BrushSlider label="Paint Density" value={activeSettings.paintDensity} min={0.05} max={1} step={0.02} display={`${Math.round(activeSettings.paintDensity * 100)}%`} onChange={(v) => updateActiveBrushSetting('paintDensity', v)} />
              <BrushSlider label="Wetness" value={activeSettings.wetness} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.wetness * 100)}%`} onChange={(v) => updateActiveBrushSetting('wetness', v)} />
              <BrushSlider label="Color Mixing" value={activeSettings.colorMixing} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.colorMixing * 100)}%`} onChange={(v) => updateActiveBrushSetting('colorMixing', v)} />
              <BrushSlider label="Nib / Bristle Angle" value={activeSettings.rotation} min={-180} max={180} step={1} display={`${Math.round(activeSettings.rotation)}°`} onChange={(v) => updateActiveBrushSetting('rotation', v)} />
              <BrushSlider label="Pressure Sensitivity" value={activeSettings.pressureSensitivity} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.pressureSensitivity * 100)}%`} onChange={(v) => updateActiveBrushSetting('pressureSensitivity', v)} />
              <BrushSlider label="Tilt Shading" value={activeSettings.tiltSensitivity} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.tiltSensitivity * 100)}%`} onChange={(v) => updateActiveBrushSetting('tiltSensitivity', v)} />
              <BrushSlider label="Paper Grain Bite" value={activeSettings.grain} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.grain * 100)}%`} onChange={(v) => updateActiveBrushSetting('grain', v)} />
              <BrushSlider label="Stabilization" value={activeSettings.stabilization} min={0} max={0.9} step={0.02} display={`${Math.round(activeSettings.stabilization * 100)}%`} onChange={(v) => updateActiveBrushSetting('stabilization', v)} />
              <BrushSlider label="Spacing" value={activeSettings.spacing} min={0.03} max={0.6} step={0.01} display={`${Math.round(activeSettings.spacing * 100)}%`} onChange={(v) => updateActiveBrushSetting('spacing', v)} />
              <BrushSlider label="Scatter" value={activeSettings.scatter} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.scatter * 100)}%`} onChange={(v) => updateActiveBrushSetting('scatter', v)} />
              <BrushSlider label="Jitter" value={activeSettings.jitter} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.jitter * 100)}%`} onChange={(v) => updateActiveBrushSetting('jitter', v)} />
            </div>

            <BrushDynamicsPanel
              dynamics={brushDynamics}
              activeBrush={activeBrush}
              allCustomBrushes={allBrushes.filter((b) => b.isCustom)}
              onChangeDynamics={(patch) => setBrushDynamics((prev) => ({ ...prev, ...patch }))}
              onImportBrushes={(imported) => {
                imported.forEach((b) => onSaveCustomBrush(b));
                setStatusNote(`Imported ${imported.length} custom brush(es)`);
              }}
            />
          </div>
        );

      case 'color':
        return (
          <div className="p-3.5">
            <ColorStudioPanel
              foregroundColor={doc.foregroundColor}
              backgroundColor={doc.backgroundColor}
              recentColors={recentColors}
              palettes={palettes}
              onSelectForeground={(hex) => {
                setDoc((prev) => ({ ...prev, foregroundColor: hex }));
                markDirty();
              }}
              onSwapColors={() => {
                setDoc((prev) => ({
                  ...prev,
                  foregroundColor: prev.backgroundColor,
                  backgroundColor: prev.foregroundColor,
                }));
              }}
              onActivateEyedropper={() => setTool('eyedropper')}
              onAddPaletteColor={(palId, hex) => {
                const next = palettes.map((p) =>
                  p.id === palId && !p.colors.includes(hex)
                    ? { ...p, colors: [...p.colors, hex] }
                    : p
                );
                onUpdatePalettes(next);
              }}
              onCreatePalette={(name) => {
                const next: ColorPalette[] = [
                  ...palettes,
                  {
                    id: `pal_${Date.now()}`,
                    name,
                    colors: [doc.foregroundColor],
                  },
                ];
                onUpdatePalettes(next);
              }}
              onDeletePalette={(palId) => {
                onUpdatePalettes(palettes.filter((p) => p.id !== palId));
              }}
            />
          </div>
        );

      case 'layers':
        return (
          <div className="p-3.5">
            <LayersPanel
              layers={doc.layers}
              activeLayerId={doc.activeLayerId}
              layerThumbnails={layerThumbs}
              onSelectLayer={(id) => setDoc((prev) => ({ ...prev, activeLayerId: id }))}
              onAddLayer={addLayer}
              onAddGroup={addGroup}
              onDuplicateLayer={duplicateLayer}
              onDeleteLayer={deleteLayer}
              onClearLayer={clearLayer}
              onMergeDown={mergeDown}
              onToggleVisibility={(id) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
                }));
                markDirty();
              }}
              onToggleAlphaLock={(id) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, alphaLock: !l.alphaLock } : l)),
                }));
                markDirty();
              }}
              onToggleClippingMask={(id) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, clippingMask: !l.clippingMask } : l)),
                }));
                markDirty();
              }}
              onToggleGroupExpanded={(id) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === id ? { ...l, isExpanded: l.isExpanded === false ? true : false } : l
                  ),
                }));
              }}
              onAssignParent={(id, parentId) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, parentId } : l)),
                }));
                markDirty();
              }}
              onToggleLayerMask={toggleLayerMask}
              onToggleMaskEnabled={(id) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === id ? { ...l, maskEnabled: l.maskEnabled === false ? true : false } : l
                  ),
                }));
                markDirty();
              }}
              onSelectEditingMask={(id, editingMask) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, editingMask } : l)),
                }));
              }}
              onChangeOpacity={(id, opacity) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, opacity } : l)),
                }));
                markDirty();
              }}
              onChangeBlendMode={(id, blendMode) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, blendMode } : l)),
                }));
                markDirty();
              }}
              onRenameLayer={(id, name) => {
                setDoc((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) => (l.id === id ? { ...l, name } : l)),
                }));
                markDirty();
              }}
              onMoveLayer={moveLayerOrder}
            />
          </div>
        );

      case 'media-library':
        return (
          <div className="p-3.5">
            <MediaLibraryPanel
              allBrushes={allBrushes}
              activeCategory={brushCategoryFilter}
              onSelectCategory={(cat) => {
                setBrushCategoryFilter(cat);
                focusPanel('brushes');
              }}
            />
          </div>
        );

      case 'brush-presets':
        return (
          <div className="p-3.5">
            <BrushPresetsPanel
              allBrushes={allBrushes}
              favouriteBrushIds={favouriteBrushIds}
              activeBrushId={activeBrush.id}
              activeBrushName={activeBrush.name}
              foregroundColor={doc.foregroundColor}
              paper={doc.paper}
              brushSettingsMap={brushSettingsMap}
              onSelectBrush={(brush) => {
                if (brush.engine === 'eraser') {
                  setActiveEraserId(brush.id);
                  setTool('eraser');
                } else if (brush.engine === 'blending') {
                  setActiveBlenderId(brush.id);
                  setTool('smudge');
                } else {
                  setActiveBrushId(brush.id);
                  setTool('brush');
                }
              }}
              onToggleFavourite={onToggleFavouriteBrush}
              onSaveCustomPreset={handleSaveNamedBrushPreset}
            />
          </div>
        );

      case 'symmetry':
        return (
          <div className="p-3.5">
            <SymmetryPanel
              symmetry={symmetry}
              onChangeSymmetry={setSymmetry}
              perspective={perspective}
              onChangePerspective={(mode) => setPerspective((prev) => ({ ...prev, mode }))}
              ruler={ruler}
              onToggleRuler={() => setRuler((r) => ({ ...r, enabled: !r.enabled }))}
              onResetRulerAngle={() => setRuler((r) => ({ ...r, angle: 0 }))}
            />
          </div>
        );

      case 'navigator':
        return (
          <NavigatorPanel
            thumbnailUrl={navThumbUrl}
            canvasWidth={doc.width}
            canvasHeight={doc.height}
            paperColor={doc.paper.color}
            paperTransparent={doc.paper.transparent}
            zoom={viewRef.current.zoom}
            rotationDeg={rotationDeg}
            flippedX={viewFlipH}
            onChangeZoom={handleSetZoom}
            onFitView={fitCanvasToView}
            onResetRotation={() => {
              viewRef.current.rotation = 0;
              setRotationDeg(0);
              scheduleRender();
            }}
            onToggleFlipX={() => {
              setViewFlipH((v) => !v);
              setStatusNote(!viewFlipH ? 'View flipped horizontally' : 'View restored');
            }}
          />
        );

      case 'history':
        return (
          <HistoryPanel
            items={historyLog}
            undoCount={undoCount}
            redoCount={redoCount}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
        );

      case 'paper-texture':
        return (
          <PaperTexturePanel
            paper={doc.paper}
            onChangePaper={(next) => {
              setDoc((prev) => ({ ...prev, paper: next }));
              markDirty();
              scheduleRender();
            }}
          />
        );

      case 'reference-images':
        return (
          <ReferenceImagesPanel
            images={referenceImages}
            onAddImage={(item) => setReferenceImages((prev) => [item, ...prev])}
            onUpdateOpacity={(id, opacity) =>
              setReferenceImages((prev) => prev.map((img) => (img.id === id ? { ...img, opacity } : img)))
            }
            onRemoveImage={(id) =>
              setReferenceImages((prev) => prev.filter((img) => img.id !== id))
            }
          />
        );

      case 'tool-options':
        return (
          <ToolOptionsPanel
            activeTool={tool}
            activeBrushName={activeBrush.name}
            brushSettings={activeSettings}
            stylusOnlyMode={appSettings.stylusOnlyMode}
            rulerEnabled={ruler.enabled}
            symmetryMode={symmetry}
            perspectiveMode={perspective.mode}
            onUpdateBrush={(patch) => {
              setBrushSettingsMap((prev) => ({
                ...prev,
                [activeBrush.id]: {
                  ...(prev[activeBrush.id] ?? activeBrush.defaultSettings),
                  ...patch,
                },
              }));
            }}
            onToggleStylusOnly={() =>
              onUpdateAppSettings({ ...appSettings, stylusOnlyMode: !appSettings.stylusOnlyMode })
            }
            onToggleRuler={() => setRuler((r) => ({ ...r, enabled: !r.enabled }))}
            onCycleSymmetry={cycleSymmetry}
            onCyclePerspective={cyclePerspective}
          />
        );

      case 'drawing-guides':
        return (
          <DrawingGuidePanel
            guide={guideConfig}
            onChange={(patch) => {
              setGuideConfig((prev) => {
                const next = { ...prev, ...patch };
                if (patch.symmetry) {
                  setSymmetry(patch.symmetry === 'radial' ? 'off' : patch.symmetry);
                }
                return next;
              });
              scheduleRender();
            }}
            onResetVanishingPoints={() => {
              setGuideConfig((prev) => ({
                ...prev,
                horizonY: doc.height * 0.45,
                vp1X: doc.width * 0.25,
                vp2X: doc.width * 0.75,
                vp3X: doc.width * 0.5,
                vp3Y: doc.height * 0.9,
              }));
              scheduleRender();
            }}
          />
        );

      case 'page-assist':
        return (
          <PageAssistPanel
            pages={pages}
            activePageId={activePageId}
            onSelectPage={(targetId) => {
              if (targetId === activePageId) return;
              // Save current active page layers into state before switching
              const savedLayers: Record<string, string> = {};
              const savedMasks: Record<string, string> = {};
              for (const l of docRef.current.layers) {
                const lc = layerCanvasesRef.current.get(l.id);
                if (lc) savedLayers[l.id] = lc.toDataURL('image/png');
                const lm = layerMasksRef.current.get(l.id);
                if (lm) savedMasks[l.id] = lm.toDataURL('image/png');
              }
              const curThumb = renderComposite({ width: 160, height: Math.max(80, Math.round(160 * (doc.height / doc.width))), includePaper: !doc.paper.transparent }).toDataURL('image/png');
              const updatedPages = pages.map((p) =>
                p.id === activePageId
                  ? {
                      ...p,
                      layers: docRef.current.layers.map((l) => ({ ...l })),
                      activeLayerId: docRef.current.activeLayerId,
                      paper: { ...docRef.current.paper },
                      layerDataUrls: savedLayers,
                      maskDataUrls: savedMasks,
                      thumbnailDataUrl: curThumb,
                    }
                  : p
              );
              const nextPage = updatedPages.find((p) => p.id === targetId);
              if (!nextPage) return;
              setPages(updatedPages);
              setActivePageId(targetId);

              // Load target page layers cleanly
              const nextMap = new Map<string, HTMLCanvasElement>();
              const nextMasks = new Map<string, HTMLCanvasElement>();
              for (const l of nextPage.layers) {
                const c = makeBlankCanvas(doc.width, doc.height);
                nextMap.set(l.id, c);
                const dUrl = nextPage.layerDataUrls[l.id];
                if (dUrl) {
                  const img = new Image();
                  img.onload = () => {
                    c.getContext('2d')?.drawImage(img, 0, 0, doc.width, doc.height);
                    refreshLayerThumbnail(l.id);
                    scheduleRender();
                  };
                  img.src = dUrl;
                }
                if (l.hasMask) {
                  const mc = makeBlankCanvas(doc.width, doc.height);
                  nextMasks.set(l.id, mc);
                  const mUrl = nextPage.maskDataUrls[l.id];
                  if (mUrl) {
                    const img = new Image();
                    img.onload = () => {
                      mc.getContext('2d')?.drawImage(img, 0, 0, doc.width, doc.height);
                      scheduleRender();
                    };
                    img.src = mUrl;
                  }
                }
              }
              layerCanvasesRef.current = nextMap;
              layerMasksRef.current = nextMasks;
              setDoc((prev) => ({
                ...prev,
                layers: nextPage.layers.map((l) => ({ ...l })),
                activeLayerId: nextPage.activeLayerId,
                paper: { ...nextPage.paper },
              }));
              markDirty();
              scheduleRender();
            }}
            onAddPage={() => {
              const newLayerId = `layer_${Date.now()}`;
              const newPage: SketchbookPage = {
                id: `page_${Date.now()}`,
                name: `Page ${pages.length + 1}`,
                layers: [
                  {
                    id: newLayerId,
                    name: 'Layer 1',
                    visible: true,
                    opacity: 1,
                    blendMode: 'normal',
                    alphaLock: false,
                    locked: false,
                  },
                ],
                activeLayerId: newLayerId,
                paper: { ...doc.paper },
                layerDataUrls: {},
                maskDataUrls: {},
              };
              setPages((prev) => [...prev, newPage]);
              setStatusNote(`Added ${newPage.name}`);
            }}
            onDuplicatePage={(id) => {
              const src = pages.find((p) => p.id === id);
              if (!src) return;
              const copy: SketchbookPage = {
                ...src,
                id: `page_${Date.now()}`,
                name: `${src.name} Copy`,
                layers: src.layers.map((l) => ({ ...l })),
                paper: { ...src.paper },
                layerDataUrls: { ...src.layerDataUrls },
                maskDataUrls: { ...src.maskDataUrls },
              };
              setPages((prev) => [...prev, copy]);
            }}
            onDeletePage={(id) => {
              if (pages.length <= 1) return;
              setPages((prev) => prev.filter((p) => p.id !== id));
              if (activePageId === id) {
                const fallback = pages.find((p) => p.id !== id);
                if (fallback) setActivePageId(fallback.id);
              }
            }}
            onReorderPage={(from, to) => {
              setPages((prev) => {
                const next = [...prev];
                const [item] = next.splice(from, 1);
                if (!item) return prev;
                next.splice(to, 0, item);
                return next;
              });
            }}
            onExportPdfPrint={() => {
              const curThumb = renderComposite({ width: doc.width, height: doc.height, includePaper: !doc.paper.transparent }).toDataURL('image/png');
              const win = window.open('', '_blank');
              if (!win) {
                setStatusNote('Allow pop-ups to export PDF print sheet');
                return;
              }
              const imgsHtml = pages
                .map((p, idx) => {
                  const src = p.id === activePageId ? curThumb : p.thumbnailDataUrl || curThumb;
                  return `<div style="page-break-after:always;display:flex;align-items:center;justify-content:center;height:100vh;background:#fff;"><img src="${src}" alt="Page ${idx + 1}" style="max-width:100%;max-height:100%;object-fit:contain;" /></div>`;
                })
                .join('');
              win.document.write(`<html><head><title>${doc.name} — Sketchbook PDF</title></head><body style="margin:0;">${imgsHtml}<script>window.onload=()=>window.print();<\/script></body></html>`);
              win.document.close();
            }}
          />
        );
    }
  };

  const floatingPanels = Object.values(wsLayout.panels)
    .filter((p) => p.visible && p.zone === 'floating')
    .sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#EAE5DC] text-[#23211E] flex flex-col select-none">
      {/* TOP TOOLBAR */}
      {!fullscreen && (
        <header className="h-15 shrink-0 px-3 sm:px-4 border-b border-[#DCD6CA] bg-[#FAF8F4] flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={async () => {
                if (dirtyRef.current) await handleSave();
                onBackToDashboard();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#23211E] hover:bg-[#ECE7DD] transition-colors cursor-pointer shrink-0 min-h-[44px]"
              title="Save and return to dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Studio</span>
            </button>

            <span className="h-5 w-px bg-[#DCD6CA] mx-0.5 hidden sm:block" />

            <input
              type="text"
              value={doc.name}
              onChange={(e) => {
                setDoc((prev) => ({ ...prev, name: e.target.value }));
                markDirty();
              }}
              aria-label="Project name"
              className="bg-transparent text-sm font-semibold text-[#1B1917] px-2.5 py-2 rounded-lg border border-transparent hover:border-[#D4CCC0] focus:border-[#8C6F4D] focus:bg-[#FFFFFF] focus:outline-none min-w-0 w-32 sm:w-48 truncate"
            />
            <span className="hidden md:inline text-xs text-[#6B655C] whitespace-nowrap">
              {saveState === 'saving' ? 'Saving...' : saveState === 'dirty' ? 'Unsaved' : 'Saved'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#23211E] hover:bg-[#ECE7DD] disabled:opacity-30 cursor-pointer"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#23211E] hover:bg-[#ECE7DD] disabled:opacity-30 cursor-pointer"
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
            >
              <Redo2 className="w-5 h-5" />
            </button>

            <span className="h-5 w-px bg-[#DCD6CA] mx-1 hidden sm:block" />

            <button
              type="button"
              onClick={() => setQuickMenuOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer min-h-[44px]"
              title="Open QuickMenu (Q)"
            >
              <Grid2x2 className="w-4 h-4 text-[#2563EB]" />
              <span className="hidden lg:inline">QuickMenu</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRefCompanion((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer min-h-[44px] ${
                showRefCompanion
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
              }`}
              title="Toggle Floating Reference Companion"
            >
              <ImagePlus className="w-4 h-4" />
              <span className="hidden xl:inline">Ref</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#D6CFC3] bg-[#FFFFFF] text-sm font-medium text-[#23211E] hover:bg-[#EFECE5] cursor-pointer min-h-[44px]"
              title="Save project locally (Ctrl+S)"
            >
              <Save className="w-4 h-4" />
              <span className="hidden sm:inline">Save</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCanvasSettings(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#D6CFC3] bg-[#FFFFFF] text-sm font-medium text-[#23211E] hover:bg-[#EFECE5] cursor-pointer min-h-[44px]"
              title="Canvas and paper settings"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden lg:inline">Canvas</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-semibold hover:bg-[#1B1917] transition-colors cursor-pointer min-h-[44px]"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          </div>
        </header>
      )}

      {/* CUSTOMIZABLE STUDIO SUBHEADER */}
      {!fullscreen && (
        <WorkspaceSubheader
          layout={wsLayout}
          activePresetName={activePresetName}
          onTogglePanel={togglePanelFromSubheader}
          onReorderSubheader={handleReorderSubheader}
          onRemoveFromSubheader={(id) =>
            setWsLayout((prev) => ({
              ...prev,
              subheaderItems: prev.subheaderItems.filter((item) => item !== id),
            }))
          }
          onOpenCustomize={() => setShowCustomizeWorkspace(true)}
          onToggleLeftDock={() =>
            setWsLayout((prev) => ({ ...prev, leftDockCollapsed: !prev.leftDockCollapsed }))
          }
          onToggleRightDock={() =>
            setWsLayout((prev) => ({ ...prev, rightDockCollapsed: !prev.rightDockCollapsed }))
          }
          onResetWorkspace={handleResetWorkspace}
        />
      )}

      {/* MAIN BODY */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* LEFT TOOLBAR */}
        {!fullscreen && leftOpen && (
          <aside className="w-16 shrink-0 border-r border-[#DCD6CA] bg-[#FAF8F4] flex flex-col items-center py-2.5 gap-1.5 overflow-y-auto z-10">
            <ToolBtn active={tool === 'brush'} onClick={() => setTool('brush')} label="Brush / Pencil (B)">
              <Pencil className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'eraser'} onClick={() => setTool('eraser')} label="Eraser (E)">
              <Eraser className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'smudge'} onClick={() => setTool('smudge')} label="Smudge / Blend">
              <Droplet className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'eyedropper'} onClick={() => setTool('eyedropper')} label="Color Picker (I)">
              <Pipette className="w-5 h-5" />
            </ToolBtn>

            <div className="w-8 h-px bg-[#DFD9CE] my-1" />

            <ToolBtn active={tool === 'select-rect'} onClick={() => setTool('select-rect')} label="Rectangle Selection">
              <BoxSelect className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'select-lasso'} onClick={() => setTool('select-lasso')} label="Lasso Selection">
              <Lasso className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'transform'} onClick={startTransform} label="Transform / Scale / Rotate">
              <Maximize2 className="w-4 h-4" />
            </ToolBtn>
            <ToolBtn active={tool === 'move'} onClick={() => setTool('move')} label="Move Layer">
              <Move className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'hand'} onClick={() => setTool('hand')} label="Hand / Pan (H)">
              <Hand className="w-5 h-5" />
            </ToolBtn>

            <div className="w-8 h-px bg-[#DFD9CE] my-1" />

            <ToolBtn active={tool === 'line'} onClick={() => setTool('line')} label="Straight Line">
              <Minus className="w-5 h-5 -rotate-45" />
            </ToolBtn>
            <ToolBtn active={tool === 'rect'} onClick={() => setTool('rect')} label="Rectangle">
              <Square className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'ellipse'} onClick={() => setTool('ellipse')} label="Ellipse">
              <Circle className="w-5 h-5" />
            </ToolBtn>

            <div className="w-8 h-px bg-[#DFD9CE] my-1" />

            <ToolBtn
              active={ruler.enabled}
              onClick={() => setRuler((r) => ({ ...r, enabled: !r.enabled }))}
              label="Straight-Edge Ruler Guide"
            >
              <Ruler className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn
              active={perspective.mode !== 'off'}
              onClick={cyclePerspective}
              label={`Perspective Guide: ${perspective.mode}`}
            >
              <Compass className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn
              active={symmetry !== 'off' || guideConfig.symmetry !== 'off'}
              onClick={cycleSymmetry}
              label={`Symmetry: ${symmetry}`}
            >
              <FlipHorizontal2 className="w-5 h-5" />
            </ToolBtn>

            <div className="w-8 h-px bg-[#BFDBFE] my-1" />

            <ToolBtn
              active={colorDropActive}
              onClick={() => setColorDropActive((v) => !v)}
              label="ColorDrop Fill"
              variant="blue"
            >
              <PaintBucket className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn
              active={quickShapeEnabled}
              onClick={() => setQuickShapeEnabled((v) => !v)}
              label={quickShapeEnabled ? 'QuickShape Hold: On' : 'QuickShape Hold: Off'}
              variant="blue"
            >
              <Shapes className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn
              active={showLiquifyModal}
              onClick={() => setShowLiquifyModal(true)}
              label="Liquify & Warp Studio"
              variant="blue"
            >
              <Waves className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn
              active={showEffectsModal}
              onClick={() => setShowEffectsModal(true)}
              label="Effects Studio"
              variant="blue"
            >
              <Sparkles className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn
              active={showTimelapseModal}
              onClick={() => setShowTimelapseModal(true)}
              label="Time-lapse Studio"
              variant="blue"
            >
              <Video className="w-5 h-5" />
            </ToolBtn>

            <div className="mt-auto pt-2 flex flex-col gap-1.5">
              <ToolBtn active={false} onClick={() => setFullscreen(true)} label="Full-screen canvas">
                <Maximize2 className="w-5 h-5" />
              </ToolBtn>
              <ToolBtn active={false} onClick={() => setLeftOpen(false)} label="Collapse toolbar">
                <PanelLeftClose className="w-5 h-5" />
              </ToolBtn>
            </div>
          </aside>
        )}

        {/* LEFT DOCKABLE PANEL COLUMN */}
        {!fullscreen && (
          <DockColumn
            side="left"
            layout={wsLayout}
            renderPanelContent={renderPanelContent}
            onSelectTab={(groupId, panelId) =>
              setWsLayout((prev) => ({
                ...prev,
                activeTabByGroup: { ...prev.activeTabByGroup, [groupId]: panelId },
              }))
            }
            onMovePanelZone={(id, zone) => movePanelToZone(id, zone)}
            onTogglePanelCollapse={(id) =>
              setWsLayout((prev) => ({
                ...prev,
                panels: {
                  ...prev.panels,
                  [id]: { ...prev.panels[id], collapsed: !prev.panels[id].collapsed },
                },
              }))
            }
            onClosePanel={(id) =>
              setWsLayout((prev) => ({
                ...prev,
                panels: { ...prev.panels, [id]: { ...prev.panels[id], visible: false } },
              }))
            }
            onResizeDock={(side, width) =>
              setWsLayout((prev) =>
                side === 'left' ? { ...prev, leftDockWidth: width } : { ...prev, rightDockWidth: width }
              )
            }
            onSplitGroup={(id) =>
              setWsLayout((prev) => ({
                ...prev,
                panels: {
                  ...prev.panels,
                  [id]: { ...prev.panels[id], groupId: `split_${id}_${Date.now()}` },
                },
              }))
            }
            onMergeIntoGroup={(id, targetGroupId) =>
              setWsLayout((prev) => ({
                ...prev,
                activeTabByGroup: { ...prev.activeTabByGroup, [targetGroupId]: id },
                panels: { ...prev.panels, [id]: { ...prev.panels[id], groupId: targetGroupId } },
              }))
            }
            onStartPanelDrag={startPanelDrag}
          />
        )}

        {/* CENTER INTERACTIVE CANVAS */}
        <div ref={viewportContainerRef} className="flex-1 min-w-0 h-full relative overflow-hidden bg-[#EAE5DC]">
          <canvas
            ref={viewportCanvasRef}
            className={`w-full h-full block canvas-surface ${
              tool === 'hand'
                ? 'cursor-grab active:cursor-grabbing'
                : tool === 'eyedropper'
                  ? 'cursor-crosshair'
                  : tool === 'move'
                    ? 'cursor-move'
                    : 'cursor-none'
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              cursorPosRef.current.visible = false;
              scheduleRender();
            }}
            onWheel={handleWheel}
            onContextMenu={(e) => e.preventDefault()}
          />

          {/* Compact floating buttons when panels are collapsed or fullscreen */}
          {fullscreen && (
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="fixed top-4 right-4 z-40 inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#CFC7B9] bg-[#FAF8F4]/95 backdrop-blur-sm text-sm font-medium text-[#1B1917] hover:bg-[#EFECE5] cursor-pointer shadow-lg"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Exit Full Screen</span>
            </button>
          )}
          {!fullscreen && !leftOpen && (
            <button
              type="button"
              onClick={() => setLeftOpen(true)}
              className="absolute top-3 left-3 z-20 min-w-[46px] min-h-[46px] flex items-center justify-center rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/95 text-[#23211E] hover:bg-[#EFECE5] cursor-pointer shadow-md"
              aria-label="Open left toolbar"
            >
              <PanelLeftOpen className="w-5 h-5" />
            </button>
          )}
          {/* Floating Action Bar for Active Selection */}
          {selection && !transformActive && (
            <div className="card-shine-sm absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[#D4CCC0] bg-[#FAF8F4]/95 backdrop-blur-sm">
              <button
                type="button"
                onClick={startTransform}
                className="px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1B1917] cursor-pointer"
              >
                Transform
              </button>
              <button
                type="button"
                onClick={deleteSelectionPixels}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] text-xs font-medium text-[#23211E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#5F5A52] hover:bg-[#ECE7DD] cursor-pointer"
              >
                Deselect
              </button>
            </div>
          )}

          {/* Floating Action Bar for Recognized QuickShape */}
          {pendingQuickShape && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="card-shine-sm absolute top-4 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center gap-2 px-3 py-2 rounded-2xl border border-[#2563EB] bg-[#EFF6FF]/95 backdrop-blur-sm text-xs shadow-lg"
            >
              <span className="font-bold text-[#1E3A8A] px-1">{pendingQuickShape.label}</span>
              <label className="flex items-center gap-1 text-[11px] text-[#1E40AF]">
                <span>Rot</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={Math.round((pendingQuickShape.rotation * 180) / Math.PI)}
                  onChange={(e) => {
                    const rad = (Number(e.target.value) * Math.PI) / 180;
                    setPendingQuickShape((prev) => (prev ? { ...prev, rotation: rad } : null));
                    scheduleRender();
                  }}
                  className="w-16 accent-[#2563EB]"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px] text-[#1E40AF]">
                <span>Scale</span>
                <input
                  type="range"
                  min={40}
                  max={220}
                  value={Math.round(pendingQuickShape.scale * 100)}
                  onChange={(e) => {
                    const s = Number(e.target.value) / 100;
                    setPendingQuickShape((prev) => (prev ? { ...prev, scale: s } : null));
                    scheduleRender();
                  }}
                  className="w-16 accent-[#2563EB]"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
                  const target = activeLayer ? layerCanvasesRef.current.get(activeLayer.id) : null;
                  const ctx = target?.getContext('2d');
                  if (activeLayer && target && ctx && pendingQuickShape) {
                    pushUndoSnapshot(activeLayer.id);
                    const pts = quickShapeToStrokePoints(pendingQuickShape, 0.72, Math.max(2, activeSettings.size * 0.14));
                    const session = createBrushSession(
                      activeBrush,
                      activeSettings,
                      docRef.current.foregroundColor,
                      docRef.current.paper,
                      symmetry,
                      docRef.current.width,
                      docRef.current.height,
                      Date.now()
                    );
                    beginBrushStroke(ctx, session, pts[0]);
                    for (let i = 1; i < pts.length; i++) continueBrushStroke(ctx, session, pts[i]);
                    endBrushStroke(ctx, session);
                    refreshLayerThumbnail(activeLayer.id);
                    markDirty();
                    setStatusNote(`Committed ${pendingQuickShape.label}`);
                  }
                  setPendingQuickShape(null);
                  scheduleRender();
                }}
                className="min-h-[34px] px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Commit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingQuickShape(null);
                  scheduleRender();
                }}
                className="min-h-[34px] px-2.5 rounded-xl bg-[#DBEAFE] hover:bg-[#BFDBFE] text-[#1E40AF] font-semibold cursor-pointer"
              >
                Discard
              </button>
            </div>
          )}

          {/* Floating Action Bar for Active Transform */}
          {transformActive && (
            <div className="card-shine-sm absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[#D4CCC0] bg-[#FAF8F4]/95 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => {
                  const tf = transformRef.current;
                  if (!tf) return;
                  tf.flipX = !tf.flipX;
                  redrawTransformPreview(tf, docRef.current.activeLayerId);
                }}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] text-[#23211E] hover:bg-[#EFECE5] cursor-pointer"
                title="Flip Horizontal"
              >
                <FlipHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const tf = transformRef.current;
                  if (!tf) return;
                  tf.flipY = !tf.flipY;
                  redrawTransformPreview(tf, docRef.current.activeLayerId);
                }}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] text-[#23211E] hover:bg-[#EFECE5] cursor-pointer"
                title="Flip Vertical"
              >
                <FlipVertical className="w-4 h-4" />
              </button>
              <span className="h-5 w-px bg-[#DCD6CA] mx-0.5" />
              <button
                type="button"
                onClick={cancelTransform}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#5F5A52] hover:bg-[#ECE7DD] cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={applyTransform}
                className="inline-flex items-center gap-1 px-4 py-2 min-h-[40px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1B1917] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Apply</span>
              </button>
            </div>
          )}

        </div>

        {/* RIGHT DOCKABLE PANEL COLUMN */}
        {!fullscreen && (
          <DockColumn
            side="right"
            layout={wsLayout}
            renderPanelContent={renderPanelContent}
            onSelectTab={(groupId, panelId) =>
              setWsLayout((prev) => ({
                ...prev,
                activeTabByGroup: { ...prev.activeTabByGroup, [groupId]: panelId },
              }))
            }
            onMovePanelZone={(id, zone) => movePanelToZone(id, zone)}
            onTogglePanelCollapse={(id) =>
              setWsLayout((prev) => ({
                ...prev,
                panels: {
                  ...prev.panels,
                  [id]: { ...prev.panels[id], collapsed: !prev.panels[id].collapsed },
                },
              }))
            }
            onClosePanel={(id) =>
              setWsLayout((prev) => ({
                ...prev,
                panels: { ...prev.panels, [id]: { ...prev.panels[id], visible: false } },
              }))
            }
            onResizeDock={(side, width) =>
              setWsLayout((prev) =>
                side === 'left' ? { ...prev, leftDockWidth: width } : { ...prev, rightDockWidth: width }
              )
            }
            onSplitGroup={(id) =>
              setWsLayout((prev) => ({
                ...prev,
                panels: {
                  ...prev.panels,
                  [id]: { ...prev.panels[id], groupId: `split_${id}_${Date.now()}` },
                },
              }))
            }
            onMergeIntoGroup={(id, targetGroupId) =>
              setWsLayout((prev) => ({
                ...prev,
                activeTabByGroup: { ...prev.activeTabByGroup, [targetGroupId]: id },
                panels: { ...prev.panels, [id]: { ...prev.panels[id], groupId: targetGroupId } },
              }))
            }
            onStartPanelDrag={startPanelDrag}
          />
        )}

        {/* FLOATING DETACHED PANEL WINDOWS */}
        {!fullscreen &&
          floatingPanels.map((placement) => (
            <FloatingPanelWindow
              key={placement.id}
              placement={placement}
              content={renderPanelContent(placement.id)}
              onBringToFront={(id) =>
                setWsLayout((prev) => ({
                  ...prev,
                  panels: {
                    ...prev.panels,
                    [id]: { ...prev.panels[id], zIndex: ++nextZIndexRef.current },
                  },
                }))
              }
              onMove={(id, x, y) =>
                setWsLayout((prev) => ({
                  ...prev,
                  panels: { ...prev.panels, [id]: { ...prev.panels[id], x, y } },
                }))
              }
              onResize={(id, width, height) =>
                setWsLayout((prev) => ({
                  ...prev,
                  panels: { ...prev.panels, [id]: { ...prev.panels[id], width, height } },
                }))
              }
              onDock={(id, zone) => movePanelToZone(id, zone)}
              onToggleCollapse={(id) =>
                setWsLayout((prev) => ({
                  ...prev,
                  panels: {
                    ...prev.panels,
                    [id]: { ...prev.panels[id], collapsed: !prev.panels[id].collapsed },
                  },
                }))
              }
              onClose={(id) =>
                setWsLayout((prev) => ({
                  ...prev,
                  panels: { ...prev.panels, [id]: { ...prev.panels[id], visible: false } },
                }))
              }
            />
          ))}

        {/* DROP ZONE OVERLAY WHILE DRAGGING A PANEL */}
        <DockDropOverlay drag={activePanelDrag} />
      </div>

      {/* BOTTOM QUICK BAR */}
      {!fullscreen && (
        <footer className="h-14 shrink-0 px-3 sm:px-4 border-t border-[#DCD6CA] bg-[#FAF8F4] flex items-center justify-between gap-4 text-xs z-20 overflow-x-auto">
          <div className="flex items-center gap-4 shrink-0">
            {/* Quick color swatch */}
            <button
              type="button"
              onClick={() => focusPanel('color')}
              className="flex items-center gap-2.5 px-2.5 py-1.5 min-h-[40px] rounded-xl hover:bg-[#ECE7DD] cursor-pointer"
              title="Open Color Studio"
            >
              <span
                className="w-6 h-6 rounded-lg border-2 border-[#2B2825]/60"
                style={{ backgroundColor: doc.foregroundColor }}
              />
              <span className="font-mono-num text-[#23211E] font-medium hidden sm:inline">
                {doc.foregroundColor}
              </span>
            </button>

            {/* Quick size (curved 1–1000px for fine low-end precision) */}
            <div className="flex items-center gap-2.5">
              <span className="text-[#5F5A52] whitespace-nowrap font-medium">Size</span>
              <input
                type="range"
                min={0}
                max={1000}
                step={1}
                value={Math.round(Math.sqrt(Math.max(0, activeSettings.size - 1) / 999) * 1000)}
                onChange={(e) => {
                  const t = Number(e.target.value) / 1000;
                  updateActiveBrushSetting('size', Math.max(1, Math.min(1000, Math.round(1 + t * t * 999))));
                }}
                className="studio-slider w-28 sm:w-40"
                aria-label="Brush size"
              />
              <span className="font-mono-num text-[#1B1917] font-medium w-14 text-right">
                {Math.round(activeSettings.size)}px
              </span>
            </div>

            {/* Quick opacity */}
            <div className="hidden sm:flex items-center gap-2.5">
              <span className="text-[#5F5A52] whitespace-nowrap font-medium">Opacity</span>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.01}
                value={activeSettings.opacity}
                onChange={(e) => updateActiveBrushSetting('opacity', Number(e.target.value))}
                className="studio-slider w-24 sm:w-28"
                aria-label="Brush opacity"
              />
              <span className="font-mono-num text-[#1B1917] font-medium w-10 text-right">
                {Math.round(activeSettings.opacity * 100)}%
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[#5F5A52] hidden lg:inline whitespace-nowrap">
              {activeBrush.name} · {statusNote}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => zoomBy(0.85)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#23211E] hover:bg-[#ECE7DD] cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={fitCanvasToView}
                className="px-2.5 py-2 min-h-[40px] rounded-xl font-mono-num font-medium text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                title="Fit canvas to screen"
              >
                {zoomPct}%
              </button>
              <button
                type="button"
                onClick={() => zoomBy(1.18)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#23211E] hover:bg-[#ECE7DD] cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {rotationDeg !== 0 && (
                <button
                  type="button"
                  onClick={() => {
                    viewRef.current.rotation = 0;
                    setRotationDeg(0);
                    scheduleRender();
                  }}
                  className="px-2.5 py-2 min-h-[40px] rounded-xl font-mono-num font-medium text-[#8C6F4D] hover:bg-[#ECE7DD] cursor-pointer"
                  title="Reset canvas rotation"
                >
                  {rotationDeg}°
                </button>
              )}
            </div>
          </div>
        </footer>
      )}

      {/* MODALS */}
      <CanvasSettingsModal
        open={showCanvasSettings}
        onClose={() => setShowCanvasSettings(false)}
        width={doc.width}
        height={doc.height}
        dpi={doc.dpi}
        paper={doc.paper}
        appSettings={appSettings}
        onChangePaper={(next: PaperSettings) => {
          setDoc((prev) => ({ ...prev, paper: next }));
          markDirty();
          scheduleRender();
        }}
        onChangeAppSettings={onUpdateAppSettings}
        onFlipCanvasHorizontal={() => {
          setViewFlipH((v) => !v);
          setStatusNote(!viewFlipH ? 'View flipped horizontally' : 'View restored');
        }}
      />

      <ExportModal
        open={showExportModal}
        onClose={() => setShowExportModal(false)}
        document={doc}
        onRenderComposite={renderComposite}
        onExportPetalsFile={() => exportPetalsFile(buildSerializedDocument())}
      />

      <WorkspaceCustomizeModal
        open={showCustomizeWorkspace}
        layout={wsLayout}
        presets={allWorkspacePresets}
        activePresetId={activePresetId}
        onClose={() => setShowCustomizeWorkspace(false)}
        onApplyPreset={handleApplyWorkspacePreset}
        onSavePreset={handleSaveWorkspacePreset}
        onDeletePreset={handleDeleteWorkspacePreset}
        onResetWorkspace={handleResetWorkspace}
        onToggleSubheaderLabels={() =>
          setWsLayout((prev) => ({ ...prev, showSubheaderLabels: !prev.showSubheaderLabels }))
        }
        onAddSubheaderItem={(id) =>
          setWsLayout((prev) => ({
            ...prev,
            subheaderItems: prev.subheaderItems.includes(id)
              ? prev.subheaderItems
              : [...prev.subheaderItems, id],
          }))
        }
        onRemoveSubheaderItem={(id) =>
          setWsLayout((prev) => ({
            ...prev,
            subheaderItems: prev.subheaderItems.filter((item) => item !== id),
          }))
        }
        onReorderSubheader={handleReorderSubheader}
        onSetPanelVisibility={(id, visible) =>
          setWsLayout((prev) => ({
            ...prev,
            leftDockCollapsed: visible && prev.panels[id].zone === 'left' ? false : prev.leftDockCollapsed,
            rightDockCollapsed: visible && prev.panels[id].zone === 'right' ? false : prev.rightDockCollapsed,
            panels: { ...prev.panels, [id]: { ...prev.panels[id], visible } },
          }))
        }
        onMovePanelZone={(id, zone) => movePanelToZone(id, zone)}
      />

      {/* MODULE 3: QuickMenu Radial Shortcut Wheel */}
      <QuickMenuModal
        open={quickMenuOpen}
        slots={quickMenuSlots}
        onClose={() => setQuickMenuOpen(false)}
        onUpdateSlot={(slotIdx, action) => {
          setQuickMenuSlots((prev) => {
            const next = [...prev];
            next[slotIdx] = action;
            try {
              localStorage.setItem('petals_quickmenu_slots_v1', JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }}
        onExecuteAction={(action) => {
          switch (action) {
            case 'undo':
              handleUndo();
              break;
            case 'redo':
              handleRedo();
              break;
            case 'brush':
              setColorDropActive(false);
              setTool('brush');
              break;
            case 'eraser':
              setColorDropActive(false);
              setTool('eraser');
              break;
            case 'eyedropper':
              setColorDropActive(false);
              setTool('eyedropper');
              break;
            case 'selection':
              setTool('select-rect');
              break;
            case 'transform':
              startTransform();
              break;
            case 'quickshape-toggle':
              setQuickShapeEnabled((v) => !v);
              break;
            case 'symmetry-cycle':
              cycleSymmetry();
              break;
            case 'guides-toggle':
              focusPanel('drawing-guides');
              break;
            case 'colordrop-toggle':
              setColorDropActive((v) => !v);
              break;
            case 'reference-companion':
              setShowRefCompanion((v) => !v);
              break;
            case 'canvas-flip':
              setViewFlipH((v) => !v);
              break;
            case 'liquify':
              setShowLiquifyModal(true);
              break;
            case 'effects':
              setShowEffectsModal(true);
              break;
            case 'timelapse':
              setShowTimelapseModal(true);
              break;
            case 'page-assist':
              focusPanel('page-assist');
              break;
            case 'clear-layer':
              clearLayer(doc.activeLayerId);
              break;
          }
        }}
      />

      {/* MODULE 4: Floating Reference Companion */}
      <ReferenceCompanion
        open={showRefCompanion}
        images={referenceImages}
        liveCanvasUrl={navThumbUrl}
        onClose={() => setShowRefCompanion(false)}
        onAddImage={(item) => setReferenceImages((prev) => [item, ...prev])}
        onRemoveImage={(id) => setReferenceImages((prev) => prev.filter((img) => img.id !== id))}
        onPickColor={(hex) => {
          setDoc((prev) => ({ ...prev, foregroundColor: hex }));
          setStatusNote(`Sampled ${hex} from reference`);
        }}
      />

      {/* MODULE 5: Time-lapse Studio */}
      <TimelapseStudioModal
        open={showTimelapseModal}
        ops={timelapseOpsRef.current}
        settings={timelapseSettings}
        docWidth={doc.width}
        docHeight={doc.height}
        paperColor={doc.paper.transparent ? '#FAF8F4' : doc.paper.color}
        onClose={() => setShowTimelapseModal(false)}
        onUpdateSettings={(patch) => setTimelapseSettings((prev) => ({ ...prev, ...patch }))}
        onClearRecording={() => {
          timelapseOpsRef.current = [];
          setTimelapseCount(0);
        }}
      />

      {/* MODULE 6: ColorDrop Bar */}
      <ColorDropBar
        active={colorDropActive}
        color={doc.foregroundColor}
        settings={colorDropSettings}
        onChange={(patch) => setColorDropSettings((prev) => ({ ...prev, ...patch }))}
        onClose={() => setColorDropActive(false)}
      />

      {/* MODULE 7: Liquify & Warp Studio */}
      <LiquifyStudioModal
        open={showLiquifyModal}
        sourceLayerCanvas={layerCanvasesRef.current.get(doc.activeLayerId) ?? null}
        paperColor={doc.paper.transparent ? '#FFFFFF' : doc.paper.color}
        onCancel={() => setShowLiquifyModal(false)}
        onApply={(resultCanvas) => {
          const target = layerCanvasesRef.current.get(doc.activeLayerId);
          const ctx = target?.getContext('2d');
          if (target && ctx) {
            pushUndoSnapshot(doc.activeLayerId);
            ctx.clearRect(0, 0, target.width, target.height);
            ctx.drawImage(resultCanvas, 0, 0);
            refreshLayerThumbnail(doc.activeLayerId);
            markDirty();
            scheduleRender();
            setStatusNote('Liquify applied');
          }
          setShowLiquifyModal(false);
        }}
      />

      {/* MODULE 8: Effects Studio */}
      <EffectsStudioModal
        open={showEffectsModal}
        sourceLayerCanvas={layerCanvasesRef.current.get(doc.activeLayerId) ?? null}
        paperColor={doc.paper.transparent ? '#FFFFFF' : doc.paper.color}
        onCancel={() => setShowEffectsModal(false)}
        onApply={(resultCanvas, label) => {
          const target = layerCanvasesRef.current.get(doc.activeLayerId);
          const ctx = target?.getContext('2d');
          if (target && ctx) {
            pushUndoSnapshot(doc.activeLayerId);
            ctx.clearRect(0, 0, target.width, target.height);
            ctx.drawImage(resultCanvas, 0, 0);
            refreshLayerThumbnail(doc.activeLayerId);
            markDirty();
            scheduleRender();
            setStatusNote(`Applied ${label}`);
          }
          setShowEffectsModal(false);
        }}
      />
    </div>
  );
};

const ToolBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  label: string;
  variant?: 'default' | 'blue';
  children: React.ReactNode;
}> = ({ active, onClick, label, variant = 'default', children }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    aria-pressed={active}
    className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
      variant === 'blue'
        ? active
          ? 'bg-[#2563EB] text-white shadow-sm'
          : 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE]'
        : active
        ? 'bg-[#2B2825] text-[#FAF8F4] shadow-xs'
        : 'text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#ECE7DD]'
    }`}
  >
    {children}
  </button>
);

const BrushSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1.5">
      <span className="text-[#5F5A52]">{label}</span>
      <span className="font-mono-num text-[#1B1917] font-medium">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider"
    />
  </div>
);
