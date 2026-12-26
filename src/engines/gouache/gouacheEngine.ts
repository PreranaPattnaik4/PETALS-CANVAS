import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, rgbToCss, seededRand, shiftRgbLightness } from '../core/engineUtils';

export interface GouacheSession {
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
  heightmap: Float32Array;
}

export function createGouacheSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): GouacheSession {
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
    heightmap: getPaperHeightmap(paper.surface),
  };
}

function stampGouache(
  ctx: CanvasRenderingContext2D,
  session: GouacheSession,
  x: number,
  y: number,
  pressure: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, rand, rgb } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.08, 1);
  const w = Math.max(2, settings.size * brush.widthScale * (0.48 + p * 0.62));
  const h = brush.subtype === 'gouache-flat' ? w * 0.42 : w * 0.88;
  const isDry = brush.subtype === 'gouache-dry';
  const isThick = brush.subtype === 'gouache-thick';

  const tooth = samplePaperTooth(heightmap, x, y, paper.scale);
  const density = 0.65 + settings.paintDensity * 0.35;
  const baseAlpha = clamp(
    settings.opacity * settings.flow * brush.maxDarkness * density * (isDry ? 0.65 : 0.96),
    0.05,
    1
  );

  ctx.save();
  ctx.translate(x, y);
  const angle = strokeAngle + (settings.rotation * Math.PI) / 180;
  ctx.rotate(angle);

  if (isDry) {
    // Broken matte bristles showing paper texture underneath
    const bristles = Math.max(6, Math.round(brush.bristleCount ?? 12));
    for (let i = 0; i < bristles; i++) {
      const oy = ((i / (bristles - 1)) - 0.5) * w * 0.9;
      if (tooth < 0.38 && rand() < 0.65) continue;
      const tone = shiftRgbLightness(rgb, (rand() - 0.5) * 14);
      ctx.fillStyle = rgbToCss(tone.r, tone.g, tone.b, 1);
      ctx.globalAlpha = baseAlpha * (0.45 + rand() * 0.55) * (0.5 + tooth * 0.6);
      const bw = Math.max(1.2, (w / bristles) * (0.85 + rand() * 0.65));
      ctx.fillRect(-h * 0.45, oy - bw / 2, h * 0.9, bw);
    }
  } else {
    // Crisp velvety matte opaque gouache body
    ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
    ctx.globalAlpha = baseAlpha;
    if (brush.subtype === 'gouache-flat') {
      ctx.fillRect(-h / 2, -w / 2, h, w);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, h / 2, w / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle matte velvet edge texture for thick gouache
    if (isThick) {
      const edgeLight = shiftRgbLightness(rgb, 18);
      const edgeDark = shiftRgbLightness(rgb, -18);
      ctx.strokeStyle = rgbToCss(edgeLight.r, edgeLight.g, edgeLight.b, 0.32);
      ctx.lineWidth = Math.max(1, w * 0.08);
      ctx.beginPath();
      ctx.arc(-h * 0.08, -w * 0.08, Math.min(h, w) * 0.4, Math.PI * 0.9, Math.PI * 1.65);
      ctx.stroke();

      ctx.strokeStyle = rgbToCss(edgeDark.r, edgeDark.g, edgeDark.b, 0.25);
      ctx.beginPath();
      ctx.arc(h * 0.06, w * 0.06, Math.min(h, w) * 0.42, Math.PI * -0.1, Math.PI * 0.65);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function beginGouacheStroke(
  ctx: CanvasRenderingContext2D,
  session: GouacheSession,
  point: StrokePoint
): void {
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampGouache(ctx, session, pt.x, pt.y, point.pressure, 0);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueGouacheStroke(
  ctx: CanvasRenderingContext2D,
  session: GouacheSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginGouacheStroke(ctx, session, point);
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
      stampGouache(ctx, session, pt.x, pt.y, s.pressure, s.angle);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}
