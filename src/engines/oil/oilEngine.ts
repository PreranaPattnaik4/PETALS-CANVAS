import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, mixRgb, rgbToCss, seededRand, shiftRgbLightness } from '../core/engineUtils';

export interface OilSession {
  brush: BrushDefinition;
  settings: BrushSettings;
  color: string;
  rgb: { r: number; g: number; b: number };
  loadedRgb: { r: number; g: number; b: number };
  paper: PaperSettings;
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad';
  canvasWidth: number;
  canvasHeight: number;
  lastPoint: StrokePoint | null;
  carryDistance: number;
  rand: () => number;
  readCtx: CanvasRenderingContext2D | null;
  bristles: Array<{ off: number; width: number; tint: number }>;
}

export function createOilSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now(),
  readCanvas?: HTMLCanvasElement
): OilSession {
  const rand = seededRand(seed & 0x7fffffff);
  const rgb = hexToRgb(color);
  const count = brush.bristleCount ?? 12;
  const bristles: OilSession['bristles'] = [];
  for (let i = 0; i < count; i++) {
    bristles.push({
      off: count === 1 ? 0 : i / (count - 1) - 0.5,
      width: 0.8 + rand() * 0.55,
      tint: (rand() - 0.5) * 20,
    });
  }
  return {
    brush,
    settings,
    color,
    rgb,
    loadedRgb: { ...rgb },
    paper,
    symmetry,
    canvasWidth,
    canvasHeight,
    lastPoint: null,
    carryDistance: 0,
    rand,
    readCtx: readCanvas ? readCanvas.getContext('2d') : null,
    bristles,
  };
}

function sampleUnderlying(session: OilSession, x: number, y: number): { r: number; g: number; b: number; a: number } | null {
  const { readCtx, canvasWidth, canvasHeight } = session;
  if (!readCtx) return null;
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= canvasWidth || iy >= canvasHeight) return null;
  try {
    const px = readCtx.getImageData(ix, iy, 1, 1).data;
    if (px[3] < 20) return null;
    return { r: px[0], g: px[1], b: px[2], a: px[3] / 255 };
  } catch {
    return null;
  }
}

function stampOil(
  ctx: CanvasRenderingContext2D,
  session: OilSession,
  x: number,
  y: number,
  pressure: number,
  strokeAngle: number
): void {
  const { brush, settings, bristles } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.08, 1);
  const isGlaze = brush.subtype === 'oil-glaze';
  const isImpasto = brush.subtype === 'oil-impasto';
  const isSoft = brush.subtype === 'oil-soft';

  // Live wet color mixing with underlying painted pixels
  const mixAmt = clamp(settings.colorMixing, 0, 1);
  if (mixAmt > 0.04) {
    const under = sampleUnderlying(session, x, y);
    if (under) {
      const pull = mixAmt * 0.28 * (0.4 + under.a * 0.6);
      session.loadedRgb = mixRgb(session.loadedRgb, under, pull);
      // Gradually replenish brush with loaded paint color so strokes blend forward
      session.loadedRgb = mixRgb(session.loadedRgb, session.rgb, 0.06 * (1 - mixAmt * 0.6));
    } else {
      session.loadedRgb = mixRgb(session.loadedRgb, session.rgb, 0.14);
    }
  } else {
    session.loadedRgb = session.rgb;
  }

  const width = Math.max(2.5, settings.size * brush.widthScale * (0.45 + p * 0.65));
  const thickness = Math.max(2.2, width * (isGlaze ? 0.55 : 0.36));
  const density = isGlaze ? 0.28 + settings.paintDensity * 0.25 : 0.6 + settings.paintDensity * 0.4;
  const alpha = clamp(
    settings.opacity * settings.flow * brush.maxDarkness * density * (isSoft ? 0.65 : 0.94),
    0.04,
    0.98
  );

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(strokeAngle + (settings.rotation * Math.PI) / 180);

  if (isGlaze) {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.55);
    grad.addColorStop(0, rgbToCss(session.loadedRgb.r, session.loadedRgb.g, session.loadedRgb.b, alpha * 0.65));
    grad.addColorStop(0.7, rgbToCss(session.loadedRgb.r, session.loadedRgb.g, session.loadedRgb.b, alpha * 0.35));
    grad.addColorStop(1, rgbToCss(session.loadedRgb.r, session.loadedRgb.g, session.loadedRgb.b, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, thickness, width * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (isSoft) {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.52);
    grad.addColorStop(0, rgbToCss(session.loadedRgb.r, session.loadedRgb.g, session.loadedRgb.b, alpha));
    grad.addColorStop(0.65, rgbToCss(session.loadedRgb.r, session.loadedRgb.g, session.loadedRgb.b, alpha * 0.72));
    grad.addColorStop(1, rgbToCss(session.loadedRgb.r, session.loadedRgb.g, session.loadedRgb.b, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, width * 0.42, width * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rich viscous oil bristles with buttery ridge sheen
    const isFilbert = brush.subtype === 'oil-filbert';
    for (let i = 0; i < bristles.length; i++) {
      const b = bristles[i];
      const arch = isFilbert ? 1 - Math.pow(b.off * 1.9, 2) * 0.42 : 1;
      const by = b.off * width;
      const bw = Math.max(1.2, (width / bristles.length) * b.width * 1.24);
      const bl = thickness * arch;
      const tone = shiftRgbLightness(session.loadedRgb, b.tint * (isImpasto ? 1.2 : 0.65));

      ctx.fillStyle = rgbToCss(tone.r, tone.g, tone.b, 1);
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillRect(-bl / 2, by - bw / 2, bl, bw);

      // Glossy oil ridge specular
      const hi = shiftRgbLightness(session.loadedRgb, isImpasto ? 42 : 24);
      ctx.fillStyle = rgbToCss(hi.r, hi.g, hi.b, 1);
      ctx.globalAlpha = alpha * (isImpasto ? 0.34 : 0.14);
      ctx.fillRect(-bl / 2, by - bw / 2, bl, Math.max(0.8, bw * 0.25));
    }
  }

  ctx.restore();
}

export function beginOilStroke(
  ctx: CanvasRenderingContext2D,
  session: OilSession,
  point: StrokePoint
): void {
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampOil(ctx, session, pt.x, pt.y, point.pressure, 0);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueOilStroke(
  ctx: CanvasRenderingContext2D,
  session: OilSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginOilStroke(ctx, session, point);
    return;
  }
  const spacingPx = Math.max(1.2, session.settings.size * session.brush.widthScale * Math.max(0.06, session.settings.spacing));
  const { samples, nextCarry } = interpolateSegmentPoints(
    session.lastPoint,
    point,
    spacingPx,
    session.carryDistance
  );
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const s of samples) {
    for (let i = 0; i < transforms.length; i++) {
      const pt = transforms[i](s.x, s.y);
      stampOil(ctx, session, pt.x, pt.y, s.pressure, s.angle);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}
