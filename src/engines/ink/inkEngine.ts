import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, rgbToCss, seededRand } from '../core/engineUtils';

export interface InkSession {
  brush: BrushDefinition;
  settings: BrushSettings;
  color: string;
  rgb: { r: number; g: number; b: number };
  paper: PaperSettings;
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad';
  canvasWidth: number;
  canvasHeight: number;
  lastPoint: StrokePoint | null;
  lastWidth: number;
  carryDistance: number;
  rand: () => number;
}

export function createInkSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): InkSession {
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
    lastWidth: settings.size * brush.widthScale * 0.5,
    carryDistance: 0,
    rand: seededRand(seed & 0x7fffffff),
  };
}

function computeInkWidth(
  session: InkSession,
  pressure: number,
  speedPxPerMs: number
): number {
  const { brush, settings } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.05, 1);
  const base = Math.max(0.8, settings.size * brush.widthScale);

  if (brush.subtype === 'technical-pen') {
    return base * (0.9 + p * 0.14);
  }
  if (brush.subtype === 'fine-liner') {
    return base * (0.7 + p * 0.35);
  }
  if (brush.subtype === 'brush-pen') {
    const speedThin = clamp(1 - speedPxPerMs * 0.16, 0.45, 1.08);
    return base * (0.14 + Math.pow(p, 1.08) * 1.15) * speedThin;
  }
  if (brush.subtype === 'dip-pen') {
    const speedThin = clamp(1 - speedPxPerMs * 0.22, 0.35, 1.12);
    return base * (0.12 + Math.pow(p, 1.25) * 1.25) * speedThin;
  }
  // Calligraphy nib
  return base * (0.45 + p * 0.65);
}

function stampInkDab(
  ctx: CanvasRenderingContext2D,
  session: InkSession,
  x: number,
  y: number,
  width: number,
  strokeAngle: number,
  speedPxPerMs: number
): void {
  const { brush, settings, rgb, rand } = session;
  const alpha = clamp(settings.opacity * settings.flow * brush.maxDarkness, 0.08, 1);

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
  ctx.globalAlpha = alpha;

  if (brush.subtype === 'calligraphy') {
    // Crisp flat chisel nib locked to user's nib rotation angle (default 38 deg)
    const nibAngle = ((settings.rotation || 38) * Math.PI) / 180;
    ctx.rotate(nibAngle);
    const rw = width * brush.aspectRatio;
    const rh = Math.max(0.8, width * 0.22);
    ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
  } else {
    ctx.rotate(strokeAngle);
    const rx = width / 2;
    const ry = (width / 2) * (brush.subtype === 'dip-pen' ? 0.85 : 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(0.45, rx), Math.max(0.45, ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle dip-pen splatter on very fast flicks
  if ((brush.subtype === 'dip-pen' || brush.subtype === 'brush-pen') && speedPxPerMs > 1.4 && rand() < 0.22) {
    const dist = width * (1.2 + rand() * 2.2);
    const ang = strokeAngle + (rand() - 0.5) * 1.6;
    ctx.globalAlpha = alpha * (0.45 + rand() * 0.45);
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, Math.max(0.5, width * (0.08 + rand() * 0.14)), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function beginInkStroke(
  ctx: CanvasRenderingContext2D,
  session: InkSession,
  point: StrokePoint
): void {
  const width = computeInkWidth(session, point.pressure, 0);
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampInkDab(ctx, session, pt.x, pt.y, width, 0, 0);
  }
  session.lastPoint = point;
  session.lastWidth = width;
  session.carryDistance = 0;
}

export function continueInkStroke(
  ctx: CanvasRenderingContext2D,
  session: InkSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginInkStroke(ctx, session, point);
    return;
  }
  const dist = Math.hypot(point.x - session.lastPoint.x, point.y - session.lastPoint.y);
  const dt = Math.max(4, point.time - session.lastPoint.time);
  const speed = dist / dt;
  const targetWidth = computeInkWidth(session, point.pressure, speed);
  const spacingPx = Math.max(0.55, Math.min(2.2, Math.min(session.lastWidth, targetWidth) * Math.max(0.08, session.settings.spacing)));

  const { samples, nextCarry } = interpolateSegmentPoints(
    session.lastPoint,
    point,
    spacingPx,
    session.carryDistance
  );

  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  const total = Math.max(1, samples.length);
  for (let sIdx = 0; sIdx < samples.length; sIdx++) {
    const s = samples[sIdx];
    const t = (sIdx + 1) / total;
    const w = session.lastWidth + (targetWidth - session.lastWidth) * t;
    for (let i = 0; i < transforms.length; i++) {
      const pt = transforms[i](s.x, s.y);
      stampInkDab(ctx, session, pt.x, pt.y, w, s.angle, speed);
    }
  }

  session.lastPoint = point;
  session.lastWidth = targetWidth;
  session.carryDistance = nextCarry;
}

export function endInkStroke(ctx: CanvasRenderingContext2D, session: InkSession): void {
  // Subtle ink pooling dot on dip-pen stop
  if (session.brush.subtype === 'dip-pen' && session.lastPoint && session.settings.wetness > 0.2) {
    const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
    ctx.save();
    ctx.fillStyle = rgbToCss(session.rgb.r, session.rgb.g, session.rgb.b, 1);
    ctx.globalAlpha = clamp(session.settings.opacity * 0.28, 0.05, 0.4);
    for (const tf of transforms) {
      const pt = tf(session.lastPoint.x, session.lastPoint.y);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, session.lastWidth * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
