import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../types/studio';
import {
  GraphiteStrokeSession,
  createGraphiteSession,
  beginGraphiteStroke,
  continueGraphiteStroke,
} from './graphite/graphiteEngine';
import {
  ColoredPencilSession,
  createColoredPencilSession,
  beginColoredPencilStroke,
  continueColoredPencilStroke,
} from './colored-pencil/coloredPencilEngine';
import {
  CrayonSession,
  createCrayonSession,
  beginCrayonStroke,
  continueCrayonStroke,
} from './crayon/crayonEngine';
import {
  CharcoalSession,
  createCharcoalSession,
  beginCharcoalStroke,
  continueCharcoalStroke,
} from './charcoal/charcoalEngine';
import {
  PastelSession,
  createPastelSession,
  beginPastelStroke,
  continuePastelStroke,
} from './pastel/pastelEngine';
import {
  InkSession,
  createInkSession,
  beginInkStroke,
  continueInkStroke,
  endInkStroke,
} from './ink/inkEngine';
import {
  AirbrushSession,
  createAirbrushSession,
  beginAirbrushStroke,
  continueAirbrushStroke,
} from './airbrush/airbrushEngine';
import {
  WatercolorSession,
  createWatercolorSession,
  beginWatercolorStroke,
  continueWatercolorStroke,
  endWatercolorStroke,
} from './watercolor/watercolorEngine';
import {
  GouacheSession,
  createGouacheSession,
  beginGouacheStroke,
  continueGouacheStroke,
} from './gouache/gouacheEngine';
import {
  AcrylicSession,
  createAcrylicSession,
  beginAcrylicStroke,
  continueAcrylicStroke,
} from './acrylic/acrylicEngine';
import {
  OilSession,
  createOilSession,
  beginOilStroke,
  continueOilStroke,
} from './oil/oilEngine';
import {
  BlendingSession,
  createBlendingSession,
  beginBlendingStroke,
  continueBlendingStroke,
} from './blending/blendingEngine';

export type AnyBrushSession =
  | { kind: 'graphite'; data: GraphiteStrokeSession }
  | { kind: 'colored-pencil'; data: ColoredPencilSession }
  | { kind: 'crayon'; data: CrayonSession }
  | { kind: 'charcoal'; data: CharcoalSession }
  | { kind: 'pastel'; data: PastelSession }
  | { kind: 'ink'; data: InkSession }
  | { kind: 'airbrush'; data: AirbrushSession }
  | { kind: 'watercolor'; data: WatercolorSession }
  | { kind: 'gouache'; data: GouacheSession }
  | { kind: 'acrylic'; data: AcrylicSession }
  | { kind: 'oil'; data: OilSession }
  | { kind: 'blending'; data: BlendingSession };

export function createBrushSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now(),
  readCanvas?: HTMLCanvasElement
): AnyBrushSession {
  switch (brush.engine) {
    case 'colored-pencil':
      return { kind: 'colored-pencil', data: createColoredPencilSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'crayon':
      return { kind: 'crayon', data: createCrayonSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'charcoal':
      return { kind: 'charcoal', data: createCharcoalSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'pastel':
      return { kind: 'pastel', data: createPastelSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'ink':
      return { kind: 'ink', data: createInkSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'airbrush':
      return { kind: 'airbrush', data: createAirbrushSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'watercolor':
      return { kind: 'watercolor', data: createWatercolorSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'gouache':
      return { kind: 'gouache', data: createGouacheSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'acrylic':
      return { kind: 'acrylic', data: createAcrylicSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
    case 'oil':
      return { kind: 'oil', data: createOilSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed, readCanvas) };
    case 'blending':
      return { kind: 'blending', data: createBlendingSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed, readCanvas) };
    case 'eraser':
    case 'graphite':
    default:
      return { kind: 'graphite', data: createGraphiteSession(brush, settings, color, paper, symmetry, canvasWidth, canvasHeight, seed) };
  }
}

export function beginBrushStroke(
  ctx: CanvasRenderingContext2D,
  session: AnyBrushSession,
  point: StrokePoint
): void {
  switch (session.kind) {
    case 'colored-pencil': beginColoredPencilStroke(ctx, session.data, point); break;
    case 'crayon': beginCrayonStroke(ctx, session.data, point); break;
    case 'charcoal': beginCharcoalStroke(ctx, session.data, point); break;
    case 'pastel': beginPastelStroke(ctx, session.data, point); break;
    case 'ink': beginInkStroke(ctx, session.data, point); break;
    case 'airbrush': beginAirbrushStroke(ctx, session.data, point); break;
    case 'watercolor': beginWatercolorStroke(ctx, session.data, point); break;
    case 'gouache': beginGouacheStroke(ctx, session.data, point); break;
    case 'acrylic': beginAcrylicStroke(ctx, session.data, point); break;
    case 'oil': beginOilStroke(ctx, session.data, point); break;
    case 'blending': beginBlendingStroke(ctx, session.data, point); break;
    case 'graphite': beginGraphiteStroke(ctx, session.data, point); break;
  }
}

export function continueBrushStroke(
  ctx: CanvasRenderingContext2D,
  session: AnyBrushSession,
  point: StrokePoint
): void {
  switch (session.kind) {
    case 'colored-pencil': continueColoredPencilStroke(ctx, session.data, point); break;
    case 'crayon': continueCrayonStroke(ctx, session.data, point); break;
    case 'charcoal': continueCharcoalStroke(ctx, session.data, point); break;
    case 'pastel': continuePastelStroke(ctx, session.data, point); break;
    case 'ink': continueInkStroke(ctx, session.data, point); break;
    case 'airbrush': continueAirbrushStroke(ctx, session.data, point); break;
    case 'watercolor': continueWatercolorStroke(ctx, session.data, point); break;
    case 'gouache': continueGouacheStroke(ctx, session.data, point); break;
    case 'acrylic': continueAcrylicStroke(ctx, session.data, point); break;
    case 'oil': continueOilStroke(ctx, session.data, point); break;
    case 'blending': continueBlendingStroke(ctx, session.data, point); break;
    case 'graphite': continueGraphiteStroke(ctx, session.data, point); break;
  }
}

export function endBrushStroke(
  ctx: CanvasRenderingContext2D,
  session: AnyBrushSession
): void {
  if (session.kind === 'ink') endInkStroke(ctx, session.data);
  if (session.kind === 'watercolor') endWatercolorStroke(ctx, session.data);
}

/**
 * Renders an authentic live preview stroke across any of the 13 brush engines.
 */
export function renderAnyBrushPreview(
  canvas: HTMLCanvasElement,
  brush: BrushDefinition,
  settings: BrushSettings,
  color = '#2A2826',
  paperColor = '#F7F3EB',
  paperSurface: PaperSettings['surface'] = 'cold-pressed'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = paperColor;
  ctx.fillRect(0, 0, w, h);

  const previewPaper: PaperSettings = {
    surface: paperSurface,
    color: paperColor,
    transparent: false,
    grainIntensity: 0.65,
    roughness: 0.58,
    scale: 0.85,
    visible: true,
  };

  const previewScale = Math.min(1, Math.max(0.42, (h * 0.4) / Math.max(8, settings.size)));
  const previewSettings: BrushSettings = {
    ...settings,
    size: Math.max(3, Math.min(28, settings.size * previewScale)),
  };

  const strokeLayer = document.createElement('canvas');
  strokeLayer.width = w;
  strokeLayer.height = h;
  const sCtx = strokeLayer.getContext('2d');
  if (!sCtx) return;

  if (brush.engine === 'eraser') {
    sCtx.fillStyle = '#3B3734';
    sCtx.globalAlpha = 0.72;
    sCtx.fillRect(10, h * 0.22, w - 20, h * 0.56);
    sCtx.globalAlpha = 1;
    sCtx.globalCompositeOperation = 'destination-out';
  } else if (brush.engine === 'blending') {
    // Draw a two-tone swatch so the smudge/blend action is visibly demonstrated
    const grad = sCtx.createLinearGradient(12, 0, w - 12, 0);
    grad.addColorStop(0, '#3D5A80');
    grad.addColorStop(0.5, '#C87D55');
    grad.addColorStop(1, '#E8C59A');
    sCtx.fillStyle = grad;
    sCtx.fillRect(12, h * 0.22, w - 24, h * 0.56);
  } else if (brush.engine === 'oil') {
    // Subtle contrasting underpainting streak so oil mixing shines in previews
    sCtx.fillStyle = '#D9CBB8';
    sCtx.globalAlpha = 0.65;
    sCtx.fillRect(w * 0.36, h * 0.16, w * 0.28, h * 0.68);
    sCtx.globalAlpha = 1;
  }

  const readCanvas = brush.engine === 'oil' || brush.engine === 'blending' ? strokeLayer : undefined;

  const session = createBrushSession(
    brush,
    previewSettings,
    brush.engine === 'watercolor' && color === '#2A2826' ? '#3B6E8C' : color,
    previewPaper,
    'off',
    w,
    h,
    1337,
    readCanvas
  );

  const steps = 44;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = 16 + t * (w - 32);
    const y = h * 0.5 + Math.sin(t * Math.PI * 2) * (h * 0.22);
    const pressure = Math.max(0.12, Math.sin(t * Math.PI) * 0.94);
    const pt: StrokePoint = {
      x,
      y,
      pressure,
      tiltX: t > 0.55 ? 24 : 0,
      tiltY: 0,
      time: i * 16,
      pointerType: 'pen',
    };
    if (i === 0) beginBrushStroke(sCtx, session, pt);
    else continueBrushStroke(sCtx, session, pt);
  }
  endBrushStroke(sCtx, session);

  ctx.drawImage(strokeLayer, 0, 0);
}
