import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, rgbToCss, seededRand, shiftRgbLightness } from '../core/engineUtils';

export interface AcrylicSession {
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
  bristleOffsets: Array<{ off: number; width: number; tint: number; drop: number }>;
}

export function createAcrylicSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): AcrylicSession {
  const rand = seededRand(seed & 0x7fffffff);
  const count = brush.bristleCount ?? (brush.subtype === 'acrylic-fan' ? 18 : 14);
  const bristleOffsets: AcrylicSession['bristleOffsets'] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    bristleOffsets.push({
      off: t + (rand() - 0.5) * 0.05,
      width: 0.75 + rand() * 0.65,
      tint: (rand() - 0.5) * 26,
      drop: rand(),
    });
  }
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
    rand,
    bristleOffsets,
  };
}

function stampAcrylic(
  ctx: CanvasRenderingContext2D,
  session: AcrylicSession,
  x: number,
  y: number,
  pressure: number,
  strokeAngle: number
): void {
  const { brush, settings, rgb, rand, bristleOffsets } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.08, 1);
  const width = Math.max(2.5, settings.size * brush.widthScale * (0.45 + p * 0.65));
  const thickness = brush.subtype === 'palette-knife' ? Math.max(2, width * 0.16) : Math.max(2, width * 0.28);
  const alpha = clamp(settings.opacity * settings.flow * brush.maxDarkness * (0.65 + settings.paintDensity * 0.35), 0.06, 1);

  ctx.save();
  ctx.translate(x, y);
  const angle = strokeAngle + (settings.rotation * Math.PI) / 180;
  ctx.rotate(angle);

  if (brush.subtype === 'palette-knife') {
    // Crisp scraped flat blade edge with high-relief impasto ridge
    const bladeLen = width * 1.15;
    const scrape = shiftRgbLightness(rgb, (rand() - 0.5) * 18);
    ctx.fillStyle = rgbToCss(scrape.r, scrape.g, scrape.b, 1);
    ctx.globalAlpha = alpha * (0.85 + rand() * 0.15);
    ctx.fillRect(-thickness / 2, -bladeLen / 2, thickness, bladeLen);

    // Highlight bevel along blade edge
    const hi = shiftRgbLightness(rgb, 34);
    ctx.fillStyle = rgbToCss(hi.r, hi.g, hi.b, 1);
    ctx.globalAlpha = alpha * 0.42;
    ctx.fillRect(-thickness / 2, -bladeLen / 2, Math.max(1, thickness * 0.28), bladeLen);

    // Shadow trough on opposite side
    const lo = shiftRgbLightness(rgb, -32);
    ctx.fillStyle = rgbToCss(lo.r, lo.g, lo.b, 1);
    ctx.globalAlpha = alpha * 0.34;
    ctx.fillRect(thickness * 0.22, -bladeLen / 2, Math.max(1, thickness * 0.28), bladeLen);
  } else {
    // Multi-bristle acrylic mark with subtle impasto ridge highlights/shadows
    const isImpasto = brush.subtype === 'acrylic-impasto';
    const isFan = brush.subtype === 'acrylic-fan';
    const isFilbert = brush.subtype === 'acrylic-filbert';
    const spread = isFan ? width * 1.4 : width;

    for (let i = 0; i < bristleOffsets.length; i++) {
      const b = bristleOffsets[i];
      // Fan brush leaves deliberate gaps between bristle tufts
      if (isFan && i % 3 === 1 && rand() < 0.38) continue;
      const arch = isFilbert ? 1 - Math.pow(b.off * 1.9, 2) * 0.45 : 1;
      const by = b.off * spread;
      const bw = Math.max(1, (spread / bristleOffsets.length) * b.width * (isFan ? 0.65 : 1.18));
      const bl = thickness * arch * (0.85 + b.drop * 0.3);

      const tone = shiftRgbLightness(rgb, b.tint * (isImpasto ? 1.25 : 0.7));
      ctx.fillStyle = rgbToCss(tone.r, tone.g, tone.b, 1);
      ctx.globalAlpha = alpha * (isFan ? 0.72 : 0.88 + rand() * 0.12);
      ctx.fillRect(-bl / 2, by - bw / 2, bl, bw);

      // Subtle impasto specular micro-ridge
      if (isImpasto || i % 3 === 0) {
        const hi = shiftRgbLightness(rgb, isImpasto ? 36 : 22);
        ctx.fillStyle = rgbToCss(hi.r, hi.g, hi.b, 1);
        ctx.globalAlpha = alpha * (isImpasto ? 0.28 : 0.12);
        ctx.fillRect(-bl / 2, by - bw / 2, bl, Math.max(0.8, bw * 0.26));
      }
    }
  }

  ctx.restore();
}

export function beginAcrylicStroke(
  ctx: CanvasRenderingContext2D,
  session: AcrylicSession,
  point: StrokePoint
): void {
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampAcrylic(ctx, session, pt.x, pt.y, point.pressure, 0);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueAcrylicStroke(
  ctx: CanvasRenderingContext2D,
  session: AcrylicSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginAcrylicStroke(ctx, session, point);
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
      stampAcrylic(ctx, session, pt.x, pt.y, s.pressure, s.angle);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}
