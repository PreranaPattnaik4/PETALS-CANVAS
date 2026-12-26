import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, rgbToCss, seededRand } from '../core/engineUtils';

export interface AirbrushSession {
  brush: BrushDefinition;
  settings: BrushSettings;
  color: string;
  rgb: { r: number; g: number; b: number };
  paper: PaperSettings;
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad';
  canvasWidth: number;
  canvasHeight: number;
  lastPoint: StrokePoint | null;
  carryDistance: number;
  rand: () => number;
}

export function createAirbrushSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): AirbrushSession {
  return {
    brush,
    settings,
    color,
    rgb: hexToRgb(color),
    paper,
    symmetry,
    canvasWidth,
    canvasHeight,
    lastPoint: null,
    carryDistance: 0,
    rand: seededRand(seed & 0x7fffffff),
  };
}

function stampSpray(
  ctx: CanvasRenderingContext2D,
  session: AirbrushSession,
  x: number,
  y: number,
  pressure: number
): void {
  const { brush, settings, rgb, rand } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.05, 1);
  const radius = Math.max(4, (settings.size * brush.widthScale * (0.55 + p * 0.55)) / 2);
  const alpha = clamp(settings.opacity * settings.flow * (0.08 + p * 0.28) * (0.5 + settings.paintDensity * 0.5), 0.015, 0.65);

  ctx.save();
  if (brush.subtype === 'fine-spray' || brush.subtype === 'wide-spray') {
    const count = Math.max(8, Math.round((brush.subtype === 'wide-spray' ? 28 : 18) * (0.4 + p * 0.8) * (0.5 + settings.paintDensity * 0.7)));
    ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
    for (let i = 0; i < count; i++) {
      // Gaussian-like radial falloff
      const u = rand();
      const rDist = radius * Math.pow(u, brush.subtype === 'wide-spray' ? 0.62 : 0.85);
      const theta = rand() * Math.PI * 2;
      const px = x + Math.cos(theta) * rDist;
      const py = y + Math.sin(theta) * rDist;
      const dotR = 0.55 + rand() * (brush.subtype === 'wide-spray' ? 1.85 : 1.05);
      ctx.globalAlpha = alpha * (1 - (rDist / radius) * 0.55) * (0.5 + rand() * 0.5);
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    const hardStop = brush.subtype === 'hard-airbrush' ? clamp(settings.hardness * 0.68, 0.35, 0.75) : 0.12;
    grad.addColorStop(0, rgbToCss(rgb.r, rgb.g, rgb.b, alpha));
    grad.addColorStop(hardStop, rgbToCss(rgb.r, rgb.g, rgb.b, alpha * (brush.subtype === 'hard-airbrush' ? 0.82 : 0.48)));
    grad.addColorStop(1, rgbToCss(rgb.r, rgb.g, rgb.b, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function beginAirbrushStroke(
  ctx: CanvasRenderingContext2D,
  session: AirbrushSession,
  point: StrokePoint
): void {
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampSpray(ctx, session, pt.x, pt.y, point.pressure);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueAirbrushStroke(
  ctx: CanvasRenderingContext2D,
  session: AirbrushSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginAirbrushStroke(ctx, session, point);
    return;
  }
  const spacingPx = Math.max(1.8, session.settings.size * session.brush.widthScale * Math.max(0.08, session.settings.spacing));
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
      stampSpray(ctx, session, pt.x, pt.y, s.pressure);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}
