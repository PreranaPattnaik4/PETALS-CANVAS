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
  PanelRightClose,
  PanelRightOpen,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Star,
  Copy,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BlendMode,
  BrushDefinition,
  BrushSettings,
  CanvasDocument,
  ColorPalette,
  LayerData,
  PaperSettings,
  RulerState,
  StrokePoint,
  StudioAppSettings,
  SymmetryMode,
  ToolId,
} from '../../types/studio';
import {
  beginGraphiteStroke,
  continueGraphiteStroke,
  createGraphiteSession,
  GraphiteStrokeSession,
} from '../../engines/graphite/graphiteEngine';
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

type RightTab = 'brushes' | 'settings' | 'color' | 'layers';

interface HistoryEntry {
  layers: LayerData[];
  activeLayerId: string;
  canvases: Map<string, HTMLCanvasElement>;
}

const BLEND_TO_COMPOSITE: Record<BlendMode, GlobalCompositeOperation> = {
  normal: 'source-over',
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
  'soft-light': 'soft-light',
  'hard-light': 'hard-light',
  darken: 'darken',
  lighten: 'lighten',
  'color-dodge': 'color-dodge',
  'color-burn': 'color-burn',
};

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
  const [brushSettingsMap, setBrushSettingsMap] = useState<Record<string, BrushSettings>>(() => {
    const map: Record<string, BrushSettings> = {};
    for (const b of allBrushes) map[b.id] = { ...b.defaultSettings };
    return map;
  });

  const [rightTab, setRightTab] = useState<RightTab>('brushes');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );
  const [fullscreen, setFullscreen] = useState(false);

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
  const strokeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const cursorPosRef = useRef<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });

  const viewRef = useRef({
    offsetX: 0,
    offsetY: 0,
    zoom: 0.5,
    rotation: 0, // radians
  });

  const activeSessionRef = useRef<GraphiteStrokeSession | null>(null);
  const lastRawPointRef = useRef<StrokePoint | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const isSpaceHeldRef = useRef(false);
  const panLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const moveLayerOriginRef = useRef<{ x: number; y: number; snapshot: HTMLCanvasElement | null } | null>(null);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const rulerDragRef = useRef<{ mode: 'move' | 'rotate'; startX: number; startY: number; origX: number; origY: number; origAngle: number } | null>(null);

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

  const activeToolBrushId = tool === 'eraser' ? activeEraserId : activeBrushId;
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
    appSettings,
  });
  stateRef.current = { tool, activeBrush, activeSettings, symmetry, viewFlipH, ruler, appSettings };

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
    const { viewFlipH: flipH, symmetry: sym, ruler: rl, tool: curTool, activeSettings: bs, activeBrush: ab, appSettings: aSet } = stateRef.current;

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

    // Composite all visible layers
    const strokeCanvas = strokeCanvasRef.current;
    for (const layer of currentDoc.layers) {
      if (!layer.visible) continue;
      const layerCanvas = layerCanvasesRef.current.get(layer.id);
      if (!layerCanvas) continue;

      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.globalCompositeOperation = BLEND_TO_COMPOSITE[layer.blendMode] ?? 'source-over';
      ctx.drawImage(layerCanvas, 0, 0);

      // Show active graphite/shape stroke in-place inside active layer stack
      if (
        isDrawingRef.current &&
        strokeCanvas &&
        layer.id === currentDoc.activeLayerId &&
        curTool !== 'eraser'
      ) {
        ctx.drawImage(strokeCanvas, 0, 0);
      }
      ctx.restore();
    }

    // Symmetry guides
    if (sym !== 'off') {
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

      // Center snap edge line
      ctx.strokeStyle = 'rgba(231, 216, 195, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(half, 0);
      ctx.stroke();

      // Rotate handles on ends
      const handleR = Math.max(6, 9 / zoom);
      ctx.fillStyle = '#D4BEA0';
      ctx.beginPath();
      ctx.arc(-half, 0, handleR, 0, Math.PI * 2);
      ctx.arc(half, 0, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // end artboard clip
    ctx.restore(); // end artboard transform

    // Crisp brush size cursor circle in screen space
    if (
      aSet.showCursorOutline &&
      cursorPosRef.current.visible &&
      !isPanningRef.current &&
      (curTool === 'brush' || curTool === 'eraser' || curTool === 'line' || curTool === 'rect' || curTool === 'ellipse')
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

  // Initialize offscreen layer canvases & load persisted PNG data
  useEffect(() => {
    const map = new Map<string, HTMLCanvasElement>();
    strokeCanvasRef.current = makeBlankCanvas(initialDocument.width, initialDocument.height);

    let active = true;
    const promises = initialDocument.layers.map(
      (layer) =>
        new Promise<void>((resolve) => {
          const c = makeBlankCanvas(initialDocument.width, initialDocument.height);
          map.set(layer.id, c);
          if (layer.dataUrl) {
            const img = new Image();
            img.onload = () => {
              if (!active) return resolve();
              const ctx = c.getContext('2d');
              if (ctx) ctx.drawImage(img, 0, 0, c.width, c.height);
              refreshLayerThumbnail(layer.id);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = layer.dataUrl;
          } else {
            refreshLayerThumbnail(layer.id);
            resolve();
          }
        })
    );

    layerCanvasesRef.current = map;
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
  }, [doc, symmetry, viewFlipH, ruler, scheduleRender]);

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

  // Build snapshot entry for Undo/Redo
  const pushUndoSnapshot = useCallback(
    (modifiedLayerId?: string) => {
      const currentDoc = docRef.current;
      const canvases = new Map<string, HTMLCanvasElement>();
      for (const l of currentDoc.layers) {
        const c = layerCanvasesRef.current.get(l.id);
        if (!c) continue;
        // Clone only the targeted layer, share references for untouched layers
        if (!modifiedLayerId || l.id === modifiedLayerId) {
          canvases.set(l.id, cloneCanvas(c));
        } else {
          canvases.set(l.id, c);
        }
      }
      undoStackRef.current.push({
        layers: currentDoc.layers.map((l) => ({ ...l })),
        activeLayerId: currentDoc.activeLayerId,
        canvases,
      });
      const limit = appSettings.maxUndoSteps;
      if (undoStackRef.current.length > limit) {
        undoStackRef.current.shift();
      }
      redoStackRef.current = [];
      setCanUndo(undoStackRef.current.length > 0);
      setCanRedo(false);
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
      for (const l of entry.layers) {
        const c = entry.canvases.get(l.id);
        nextMap.set(l.id, c ? cloneCanvas(c) : makeBlankCanvas(docRef.current.width, docRef.current.height));
      }
      layerCanvasesRef.current = nextMap;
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
    for (const l of docRef.current.layers) {
      const c = layerCanvasesRef.current.get(l.id);
      if (c) currentCanvases.set(l.id, cloneCanvas(c));
    }
    redoStackRef.current.push({
      layers: docRef.current.layers.map((l) => ({ ...l })),
      activeLayerId: docRef.current.activeLayerId,
      canvases: currentCanvases,
    });
    restoreEntry(prevEntry);
    setCanUndo(stack.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
    setStatusNote('Undo');
  }, [restoreEntry]);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;
    const nextEntry = stack.pop()!;
    const currentCanvases = new Map<string, HTMLCanvasElement>();
    for (const l of docRef.current.layers) {
      const c = layerCanvasesRef.current.get(l.id);
      if (c) currentCanvases.set(l.id, cloneCanvas(c));
    }
    undoStackRef.current.push({
      layers: docRef.current.layers.map((l) => ({ ...l })),
      activeLayerId: docRef.current.activeLayerId,
      canvases: currentCanvases,
    });
    restoreEntry(nextEntry);
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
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

      for (const layer of currentDoc.layers) {
        if (!layer.visible) continue;
        const lc = layerCanvasesRef.current.get(layer.id);
        if (!lc) continue;
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.globalCompositeOperation = BLEND_TO_COMPOSITE[layer.blendMode] ?? 'source-over';
        ctx.drawImage(lc, 0, 0, width, height);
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
      return {
        ...l,
        dataUrl: lc ? lc.toDataURL('image/png') : l.dataUrl,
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

  // Draw shape perimeter with real graphite engine
  const drawShapeWithGraphite = (
    ctx: CanvasRenderingContext2D,
    kind: 'line' | 'rect' | 'ellipse',
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => {
    const { activeBrush: ab, activeSettings: bs, symmetry: sym } = stateRef.current;
    const session = createGraphiteSession(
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
        if (idx === 0) beginGraphiteStroke(ctx, session, sp);
        else continueGraphiteStroke(ctx, session, sp);
      });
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
        // Cancel any in-progress accidental single-touch mark
        if (isDrawingRef.current) {
          isDrawingRef.current = false;
          activeSessionRef.current = null;
          const sc = strokeCanvasRef.current;
          sc?.getContext('2d')?.clearRect(0, 0, sc.width, sc.height);
          // Undo the accidental start snapshot if erasing
          if (stateRef.current.tool === 'eraser') handleUndo();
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
      // Palm rejection: if stylus-only mode is on, single touch pans instead of drawing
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
        rulerDragRef.current = {
          mode: 'rotate',
          startX: ptCanvas.x,
          startY: ptCanvas.y,
          origX: rl.x,
          origY: rl.y,
          origAngle: rl.angle,
        };
        activePointerIdRef.current = e.pointerId;
        return;
      }
      if (Math.abs(lx) < half - handleRadius && Math.abs(ly) < Math.max(16, 20 / viewRef.current.zoom)) {
        rulerDragRef.current = {
          mode: 'move',
          startX: ptCanvas.x,
          startY: ptCanvas.y,
          origX: rl.x,
          origY: rl.y,
          origAngle: rl.angle,
        };
        activePointerIdRef.current = e.pointerId;
        return;
      }
    }

    // Eyedropper
    if (stateRef.current.tool === 'eyedropper') {
      pickColorAt(ptCanvas.x, ptCanvas.y);
      setTool('brush');
      return;
    }

    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    const activeLayerCanvas = activeLayer ? layerCanvasesRef.current.get(activeLayer.id) : null;
    if (!activeLayer || !activeLayerCanvas) return;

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

    // Brush / Eraser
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

    const { activeBrush: ab, activeSettings: bs, symmetry: sym } = stateRef.current;
    pushUndoSnapshot(activeLayer.id);

    const session = createGraphiteSession(
      ab,
      bs,
      docRef.current.foregroundColor,
      docRef.current.paper,
      sym,
      docRef.current.width,
      docRef.current.height,
      Date.now()
    );
    activeSessionRef.current = session;

    if (ab.engine === 'eraser') {
      const ctx = activeLayerCanvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        beginGraphiteStroke(ctx, session, startPoint);
        ctx.restore();
      }
    } else {
      const sc = strokeCanvasRef.current;
      const sCtx = sc?.getContext('2d');
      if (sc && sCtx) {
        sCtx.clearRect(0, 0, sc.width, sc.height);
        beginGraphiteStroke(sCtx, session, startPoint);
      }
      pushRecentColor(docRef.current.foregroundColor);
    }

    const pLabel = e.pointerType === 'pen' ? `Pen · ${Math.round(pressure * 100)}%` : e.pointerType === 'touch' ? 'Touch' : 'Drawing';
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

    // Ruler dragging
    if (rulerDragRef.current && activePointerIdRef.current === e.pointerId) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const rd = rulerDragRef.current;
      if (rd.mode === 'move') {
        setRuler((prev) => ({
          ...prev,
          x: rd.origX + (pt.x - rd.startX),
          y: rd.origY + (pt.y - rd.startY),
        }));
      } else {
        const angle = Math.atan2(pt.y - rd.origY, pt.x - rd.origX);
        setRuler((prev) => ({ ...prev, angle }));
      }
      return;
    }

    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) {
      if (stateRef.current.appSettings.showCursorOutline) scheduleRender();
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
        drawShapeWithGraphite(
          sCtx,
          stateRef.current.tool,
          shapeStartRef.current.x,
          shapeStartRef.current.y,
          pt.x,
          pt.y
        );
        scheduleRender();
      }
      return;
    }

    // Graphite / Eraser stroke with coalesced events for gap-free fast strokes!
    const session = activeSessionRef.current;
    if (!session) return;

    const nativeEvent = e.nativeEvent as PointerEvent;
    const events =
      typeof nativeEvent.getCoalescedEvents === 'function'
        ? nativeEvent.getCoalescedEvents()
        : [nativeEvent];

    const isEraser = session.isEraser;
    const targetCanvas = isEraser
      ? layerCanvasesRef.current.get(docRef.current.activeLayerId)
      : strokeCanvasRef.current;
    const ctx = targetCanvas?.getContext('2d');
    if (!ctx) return;

    if (isEraser) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
    }

    for (const ev of events) {
      const ptRaw = screenToCanvas(ev.clientX, ev.clientY);
      const snapped = stateRef.current.ruler.enabled
        ? snapToRuler(
            ptRaw.x,
            ptRaw.y,
            stateRef.current.ruler.x,
            stateRef.current.ruler.y,
            stateRef.current.ruler.angle
          )
        : ptRaw;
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
        ? stabilizePoint(lastRawPointRef.current, nextRaw, session.settings.stabilization)
        : nextRaw;
      lastRawPointRef.current = stabilized;
      continueGraphiteStroke(ctx, session, stabilized);
    }

    if (isEraser) ctx.restore();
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

    if (rulerDragRef.current && activePointerIdRef.current === e.pointerId) {
      rulerDragRef.current = null;
      activePointerIdRef.current = null;
      return;
    }

    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) return;

    const activeLayer = docRef.current.layers.find((l) => l.id === docRef.current.activeLayerId);
    const activeLayerCanvas = activeLayer ? layerCanvasesRef.current.get(activeLayer.id) : null;
    const sc = strokeCanvasRef.current;

    if (activeLayer && activeLayerCanvas && sc) {
      // Commit buffered stroke / shape onto layer canvas (honoring Alpha Lock!)
      if (stateRef.current.tool !== 'eraser' && stateRef.current.tool !== 'move') {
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

    isDrawingRef.current = false;
    activeSessionRef.current = null;
    lastRawPointRef.current = null;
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
        updateActiveBrushSetting('size', Math.min(200, Math.round(activeSettings.size + Math.max(1, activeSettings.size * 0.15))));
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setLeftOpen((v) => !v);
        setRightOpen((v) => !v);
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

  const cycleSymmetry = () => {
    const order: SymmetryMode[] = ['off', 'vertical', 'horizontal', 'quad'];
    const next = order[(order.indexOf(symmetry) + 1) % order.length];
    setSymmetry(next);
    setStatusNote(next === 'off' ? 'Symmetry off' : `Symmetry: ${next}`);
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

  const graphiteBrushes = allBrushes.filter((b) => b.engine !== 'eraser');
  const eraserBrushes = allBrushes.filter((b) => b.engine === 'eraser');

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

      {/* MAIN BODY */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* LEFT TOOLBAR */}
        {!fullscreen && leftOpen && (
          <aside className="w-16 shrink-0 border-r border-[#DCD6CA] bg-[#FAF8F4] flex flex-col items-center py-2.5 gap-1.5 overflow-y-auto z-10">
            <ToolBtn active={tool === 'brush'} onClick={() => setTool('brush')} label="Graphite Pencil (B)">
              <Pencil className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'eraser'} onClick={() => setTool('eraser')} label="Eraser (E)">
              <Eraser className="w-5 h-5" />
            </ToolBtn>
            <ToolBtn active={tool === 'eyedropper'} onClick={() => setTool('eyedropper')} label="Color Picker (I)">
              <Pipette className="w-5 h-5" />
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
              active={symmetry !== 'off'}
              onClick={cycleSymmetry}
              label={`Symmetry: ${symmetry}`}
            >
              <FlipHorizontal2 className="w-5 h-5" />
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
          {!fullscreen && !rightOpen && (
            <button
              type="button"
              onClick={() => setRightOpen(true)}
              className="absolute top-3 right-3 z-20 min-w-[46px] min-h-[46px] flex items-center justify-center rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/95 text-[#23211E] hover:bg-[#EFECE5] cursor-pointer shadow-md"
              aria-label="Open right panel"
            >
              <PanelRightOpen className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* RIGHT PANEL */}
        {!fullscreen && rightOpen && (
          <aside className="w-80 xl:w-[340px] shrink-0 border-l border-[#DCD6CA] bg-[#FAF8F4] flex flex-col z-10 absolute md:relative right-0 top-0 bottom-0 shadow-2xl md:shadow-none">
            {/* Panel Tabs */}
            <div className="flex items-center border-b border-[#E0DAD0] px-2 pt-2 gap-1">
              {([
                ['brushes', 'Brushes'],
                ['settings', 'Studio'],
                ['color', 'Color'],
                ['layers', 'Layers'],
              ] as Array<[RightTab, string]>).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRightTab(id)}
                  className={`flex-1 py-2.5 min-h-[42px] text-xs font-semibold rounded-t-lg border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    rightTab === id
                      ? 'border-[#2B2825] text-[#1B1917]'
                      : 'border-transparent text-[#6B655C] hover:text-[#1B1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRightOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center mb-1 rounded-lg text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                title="Collapse right panel"
                aria-label="Collapse right panel"
              >
                <PanelRightClose className="w-5 h-5" />
              </button>
            </div>

            {/* Panel Body */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {/* TAB: BRUSHES */}
              {rightTab === 'brushes' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#5F5A52]">Graphite Pencils</div>
                    <div className="space-y-2">
                      {graphiteBrushes.map((brush) => {
                        const selected = tool !== 'eraser' && activeBrushId === brush.id;
                        const isFav = favouriteBrushIds.includes(brush.id);
                        return (
                          <div
                            key={brush.id}
                            onClick={() => {
                              setActiveBrushId(brush.id);
                              if (tool === 'eraser' || tool === 'hand' || tool === 'eyedropper' || tool === 'move') {
                                setTool('brush');
                              }
                            }}
                            className={`rounded-xl border p-3 space-y-2 cursor-pointer transition-colors ${
                              selected
                                ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                                : 'border-[#E0DAD0] bg-[#FFFFFF] hover:border-[#BDB19E]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium text-[#1B1917] truncate">
                                {brush.name}
                              </span>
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
                            className={`rounded-xl border p-3 space-y-2 cursor-pointer transition-colors ${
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
              )}

              {/* TAB: BRUSH STUDIO SETTINGS */}
              {rightTab === 'settings' && (
                <div className="space-y-4 text-xs">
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
                    <BrushSlider label="Size" value={activeSettings.size} min={1} max={160} step={1} display={`${Math.round(activeSettings.size)} px`} onChange={(v) => updateActiveBrushSetting('size', v)} />
                    <BrushSlider label="Opacity" value={activeSettings.opacity} min={0.05} max={1} step={0.01} display={`${Math.round(activeSettings.opacity * 100)}%`} onChange={(v) => updateActiveBrushSetting('opacity', v)} />
                    <BrushSlider label="Flow" value={activeSettings.flow} min={0.05} max={1} step={0.01} display={`${Math.round(activeSettings.flow * 100)}%`} onChange={(v) => updateActiveBrushSetting('flow', v)} />
                    <BrushSlider label="Pressure Sensitivity" value={activeSettings.pressureSensitivity} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.pressureSensitivity * 100)}%`} onChange={(v) => updateActiveBrushSetting('pressureSensitivity', v)} />
                    <BrushSlider label="Tilt Shading" value={activeSettings.tiltSensitivity} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.tiltSensitivity * 100)}%`} onChange={(v) => updateActiveBrushSetting('tiltSensitivity', v)} />
                    <BrushSlider label="Paper Grain Bite" value={activeSettings.grain} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.grain * 100)}%`} onChange={(v) => updateActiveBrushSetting('grain', v)} />
                    <BrushSlider label="Stabilization" value={activeSettings.stabilization} min={0} max={0.9} step={0.02} display={`${Math.round(activeSettings.stabilization * 100)}%`} onChange={(v) => updateActiveBrushSetting('stabilization', v)} />
                    <BrushSlider label="Spacing" value={activeSettings.spacing} min={0.03} max={0.6} step={0.01} display={`${Math.round(activeSettings.spacing * 100)}%`} onChange={(v) => updateActiveBrushSetting('spacing', v)} />
                    <BrushSlider label="Scatter" value={activeSettings.scatter} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.scatter * 100)}%`} onChange={(v) => updateActiveBrushSetting('scatter', v)} />
                    <BrushSlider label="Jitter" value={activeSettings.jitter} min={0} max={1} step={0.02} display={`${Math.round(activeSettings.jitter * 100)}%`} onChange={(v) => updateActiveBrushSetting('jitter', v)} />
                  </div>
                </div>
              )}

              {/* TAB: COLOR STUDIO */}
              {rightTab === 'color' && (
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
              )}

              {/* TAB: LAYERS */}
              {rightTab === 'layers' && (
                <LayersPanel
                  layers={doc.layers}
                  activeLayerId={doc.activeLayerId}
                  layerThumbnails={layerThumbs}
                  onSelectLayer={(id) => setDoc((prev) => ({ ...prev, activeLayerId: id }))}
                  onAddLayer={addLayer}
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
              )}
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM QUICK BAR */}
      {!fullscreen && (
        <footer className="h-14 shrink-0 px-3 sm:px-4 border-t border-[#DCD6CA] bg-[#FAF8F4] flex items-center justify-between gap-4 text-xs z-20 overflow-x-auto">
          <div className="flex items-center gap-4 shrink-0">
            {/* Quick color swatch */}
            <button
              type="button"
              onClick={() => {
                setRightTab('color');
                setRightOpen(true);
              }}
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

            {/* Quick size */}
            <div className="flex items-center gap-2.5">
              <span className="text-[#5F5A52] whitespace-nowrap font-medium">Size</span>
              <input
                type="range"
                min={1}
                max={120}
                value={activeSettings.size}
                onChange={(e) => updateActiveBrushSetting('size', Number(e.target.value))}
                className="studio-slider w-24 sm:w-32"
                aria-label="Brush size"
              />
              <span className="font-mono-num text-[#1B1917] font-medium w-10 text-right">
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
    </div>
  );
};

const ToolBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}> = ({ active, onClick, label, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    aria-pressed={active}
    className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
      active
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
