import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, rgbToCss, seededRand, shiftRgbLightness } from '../core/engineUtils';

export interface WatercolorSession {
  brush: BrushDefinition;
  settings: BrushSettings;
  color: string;
  rgb: { r: number; g: number; b: number };
  edgeRgb: { r: number; g: number; b: number };
  paper: PaperSettings;
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad';
  canvasWidth: number;
  canvasHeight: number;
  lastPoint: StrokePoint | null;
  carryDistance: number;
  rand: () => number;
  heightmap: Float32Array;
  dabCount: number;
}

export function createWatercolorSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): WatercolorSession {
  const rgb = hexToRgb(color);
  // Capillary drying edge pools slightly darker, richer pigment
  const edgeRgb = shiftRgbLightness(rgb, -28);
  return {
    brush,
    settings,
    color,
    rgb,
    edgeRgb,
    paper,
    symmetry,
    canvasWidth,
    canvasHeight,
    lastPoint: null,
    carryDistance: 0,
    rand: seededRand(seed & 0x7fffffff),
    heightmap: getPaperHeightmap(paper.surface),
    dabCount: 0,
  };
}

function stampWash(
  ctx: CanvasRenderingContext2D,
  session: WatercolorSession,
  x: number,
  y: number,
  pressure: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, rand, rgb, edgeRgb } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.08, 1);
  const wetness = clamp(settings.wetness, 0.05, 1);
  const baseRadius = Math.max(3, (settings.size * brush.widthScale * (0.42 + p * 0.72)) / 2);

  const tooth = samplePaperTooth(heightmap, x, y, paper.scale * 0.9);
  const grainAmount = settings.grain * (paper.visible ? Math.max(0.28, paper.grainIntensity) : 0.35);

  const isFlat = brush.subtype === 'wc-flat' || brush.subtype === 'wc-wash';
  const isGran = brush.subtype === 'wc-granulation';
  const isBloom = brush.subtype === 'wc-bloom';
  const isWetOnWet = brush.subtype === 'wc-wet-on-wet';

  // Watercolor builds transparently via thin pigment layers
  const baseAlpha = clamp(
    settings.opacity *
      settings.flow *
      brush.maxDarkness *
      (0.08 + settings.paintDensity * 0.24) *
      (0.5 + p * 0.5) *
      (isGran ? 0.85 : 1),
    0.015,
    0.42
  );

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(strokeAngle + (settings.rotation * Math.PI) / 180 + (rand() - 0.5) * 0.35);

  const rx = baseRadius * (isFlat ? brush.aspectRatio : 1 + (rand() - 0.5) * 0.16);
  const ry = baseRadius * (isFlat ? 0.62 : 1 + (rand() - 0.5) * 0.16);

  // 1) Wet-on-wet outer soft capillary bleed
  if (isWetOnWet || isBloom || wetness > 0.45) {
    const bleedR = Math.max(rx, ry) * (isBloom ? 1.55 + rand() * 0.45 : 1.25 + wetness * 0.35);
    const bleedGrad = ctx.createRadialGradient(0, 0, Math.min(rx, ry) * 0.25, 0, 0, bleedR);
    bleedGrad.addColorStop(0, rgbToCss(rgb.r, rgb.g, rgb.b, baseAlpha * (isBloom ? 0.14 : 0.28)));
    bleedGrad.addColorStop(0.68, rgbToCss(rgb.r, rgb.g, rgb.b, baseAlpha * (isBloom ? 0.26 : 0.18)));
    bleedGrad.addColorStop(1, rgbToCss(rgb.r, rgb.g, rgb.b, 0));
    ctx.fillStyle = bleedGrad;
    ctx.beginPath();
    ctx.arc(0, 0, bleedR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2) Core translucent pigment wash (modulated by paper tooth)
  const toothWash = 1 - grainAmount * 0.38 + tooth * grainAmount * 0.48;
  const washGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  if (isBloom) {
    // Classic watercolor backrun: pale center pushing pigment to wet rim
    washGrad.addColorStop(0, rgbToCss(rgb.r, rgb.g, rgb.b, baseAlpha * 0.08));
    washGrad.addColorStop(0.7, rgbToCss(rgb.r, rgb.g, rgb.b, baseAlpha * 0.48 * toothWash));
    washGrad.addColorStop(0.92, rgbToCss(edgeRgb.r, edgeRgb.g, edgeRgb.b, baseAlpha * 0.95));
    washGrad.addColorStop(1, rgbToCss(edgeRgb.r, edgeRgb.g, edgeRgb.b, 0));
  } else {
    washGrad.addColorStop(0, rgbToCss(rgb.r, rgb.g, rgb.b, baseAlpha * 0.72 * toothWash));
    washGrad.addColorStop(0.76, rgbToCss(rgb.r, rgb.g, rgb.b, baseAlpha * 0.62 * toothWash));
    // Simulated capillary drying rim
    washGrad.addColorStop(0.9, rgbToCss(edgeRgb.r, edgeRgb.g, edgeRgb.b, baseAlpha * (0.45 + wetness * 0.75)));
    washGrad.addColorStop(1, rgbToCss(edgeRgb.r, edgeRgb.g, edgeRgb.b, 0));
  }
  ctx.fillStyle = washGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3) Pigment granulation settling in paper valleys
  if (isGran || (grainAmount > 0.42 && session.dabCount % 2 === 0)) {
    const dots = isGran ? 9 : 4;
    ctx.fillStyle = rgbToCss(edgeRgb.r, edgeRgb.g, edgeRgb.b, 1);
    for (let i = 0; i < dots; i++) {
      const a = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * Math.max(rx, ry) * 0.9;
      const gx = Math.cos(a) * dist;
      const gy = Math.sin(a) * dist;
      const gTooth = samplePaperTooth(heightmap, x + gx, y + gy, paper.scale * 1.3);
      // Granulation settles in VALLEYS (low tooth height)
      if (gTooth < 0.56) {
        ctx.globalAlpha = baseAlpha * (isGran ? 0.95 : 0.48) * (1 - gTooth * 0.6);
        ctx.beginPath();
        ctx.arc(gx, gy, 0.7 + rand() * (isGran ? 2.1 : 1.3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
  session.dabCount++;
}

export function beginWatercolorStroke(
  ctx: CanvasRenderingContext2D,
  session: WatercolorSession,
  point: StrokePoint
): void {
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampWash(ctx, session, pt.x, pt.y, point.pressure, 0);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueWatercolorStroke(
  ctx: CanvasRenderingContext2D,
  session: WatercolorSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginWatercolorStroke(ctx, session, point);
    return;
  }
  const spacingPx = Math.max(1.5, session.settings.size * session.brush.widthScale * Math.max(0.08, session.settings.spacing));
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
      stampWash(ctx, session, pt.x, pt.y, s.pressure, s.angle);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}

export function endWatercolorStroke(ctx: CanvasRenderingContext2D, session: WatercolorSession): void {
  // Subtle capillary water-ring bloom where brush lifted
  if (session.lastPoint && session.settings.wetness > 0.3) {
    const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
    const r = Math.max(4, (session.settings.size * session.brush.widthScale) / 2);
    ctx.save();
    ctx.strokeStyle = rgbToCss(session.edgeRgb.r, session.edgeRgb.g, session.edgeRgb.b, 1);
    ctx.globalAlpha = clamp(session.settings.opacity * session.settings.wetness * 0.16, 0.02, 0.2);
    ctx.lineWidth = Math.max(1, r * 0.12);
    for (const tf of transforms) {
      const pt = tf(session.lastPoint.x, session.lastPoint.y);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
