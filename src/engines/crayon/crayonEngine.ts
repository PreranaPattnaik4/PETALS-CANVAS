import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, lruSet, rgbToCss, seededRand } from '../core/engineUtils';

const tipCache = new Map<string, HTMLCanvasElement>();
const tintedCache = new Map<string, HTMLCanvasElement>();

function getCrayonTipMask(subtype: string, edgeRoughness: number): HTMLCanvasElement {
  const key = `cr_${subtype}_${edgeRoughness.toFixed(1)}`;
  const cached = tipCache.get(key);
  if (cached) return cached;

  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = seededRand(subtype.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 59, 101));
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      // Chunky squared-off wax stick silhouette
      const boxDist = Math.max(Math.abs(nx), Math.abs(ny));
      const radDist = Math.hypot(nx, ny);
      const dist = subtype === 'chunky-crayon' ? boxDist * 0.6 + radDist * 0.48 : radDist;
      if (dist > 1) continue;

      const angle = Math.atan2(ny, nx);
      const lump =
        0.14 * edgeRoughness * Math.sin(angle * 4 + 1.1) +
        0.1 * Math.cos(angle * 7 - 0.6) +
        (rand() - 0.5) * 0.24 * edgeRoughness;
      const rEff = dist + lump;
      if (rEff >= 1) continue;

      // Coarse wax pockets & voids that define real crayons
      const pocket =
        Math.sin(nx * 14 + Math.cos(ny * 9)) * 0.5 + 0.5 > 0.34 ? 1 : subtype === 'wax-crayon' ? 0.16 : 0.28;
      const crumb = rand() < 0.22 * (0.4 + rEff) ? 0.1 : 0.72 + rand() * 0.28;
      const core = rEff < 0.72 ? 1 : Math.max(0, (1 - rEff) / 0.28);
      const alpha = core * pocket * crumb;

      const p = (y * size + x) * 4;
      d[p] = 255;
      d[p + 1] = 255;
      d[p + 2] = 255;
      d[p + 3] = Math.round(clamp(alpha, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  lruSet(tipCache, key, c, 24);
  return c;
}

function getTintedTip(brush: BrushDefinition, color: string): HTMLCanvasElement {
  const key = `cr_${brush.subtype}_${brush.edgeRoughness.toFixed(1)}_${color}`;
  const cached = tintedCache.get(key);
  if (cached) return cached;

  const mask = getCrayonTipMask(brush.subtype, brush.edgeRoughness);
  const c = document.createElement('canvas');
  c.width = mask.width;
  c.height = mask.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    const { r, g, b } = hexToRgb(color);
    ctx.fillStyle = rgbToCss(r, g, b, 1);
    ctx.fillRect(0, 0, c.width, c.height);
  }
  lruSet(tintedCache, key, c, 64);
  return c;
}

export interface CrayonSession {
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
  tipCanvas: HTMLCanvasElement;
}

export function createCrayonSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): CrayonSession {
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
    tipCanvas: getTintedTip(brush, color),
  };
}

function stampDab(
  ctx: CanvasRenderingContext2D,
  session: CrayonSession,
  x: number,
  y: number,
  pressure: number,
  tiltX: number,
  tiltY: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, rand, tipCanvas, rgb } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.08, 1);
  const tiltMag = Math.min(1, Math.hypot(tiltX, tiltY) / 60);
  const tiltFactor = tiltMag * settings.tiltSensitivity * brush.tiltWidening;

  const baseDiam = Math.max(2, settings.size * brush.widthScale * (0.55 + p * 0.6));
  const rx = baseDiam * (1 + tiltFactor * 1.15) * brush.aspectRatio;
  const ry = baseDiam * Math.max(0.65, 1 - tiltFactor * 0.1);

  const tooth = samplePaperTooth(heightmap, x, y, paper.scale * 1.25);
  const grainAmount = Math.max(0.4, settings.grain * (paper.visible ? Math.max(0.5, paper.grainIntensity) : 0.65));
  // Heavy peak-catching skip: crayons leave raw paper valleys visible!
  const skipThreshold = brush.toothThreshold * grainAmount * (1 - p * 0.58);
  if (tooth < skipThreshold * 0.85 && rand() < 0.72) {
    return;
  }

  const density = 0.5 + settings.paintDensity * 0.5;
  const alpha = clamp(
    brush.maxDarkness *
      settings.opacity *
      settings.flow *
      density *
      (0.32 + p * 0.68) *
      clamp((tooth - skipThreshold * 0.5) * 1.9, 0.25, 1),
    0.05,
    0.96
  );

  const angle =
    (settings.rotation * Math.PI) / 180 +
    strokeAngle +
    (rand() - 0.5) * Math.PI * (0.35 + settings.jitter * 0.8);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(tipCanvas, -rx / 2, -ry / 2, rx, ry);

  // Scattered wax flecks along outer perimeter
  const fleckCount = brush.subtype === 'chunky-crayon' ? 4 : 2;
  ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
  for (let i = 0; i < fleckCount; i++) {
    if (rand() > 0.58) continue;
    const fx = (rand() - 0.5) * rx * 1.18;
    const fy = (rand() - 0.5) * ry * 1.18;
    const ft = samplePaperTooth(heightmap, x + fx, y + fy, paper.scale);
    if (ft > 0.44) {
      ctx.globalAlpha = alpha * (0.45 + rand() * 0.4);
      const fr = Math.max(0.8, rx * (0.05 + rand() * 0.08));
      ctx.fillRect(fx, fy, fr, fr * 0.8);
    }
  }
  ctx.restore();
}

export function beginCrayonStroke(
  ctx: CanvasRenderingContext2D,
  session: CrayonSession,
  point: StrokePoint
): void {
  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);
  for (const tf of transforms) {
    const pt = tf(point.x, point.y);
    stampDab(ctx, session, pt.x, pt.y, point.pressure, point.tiltX, point.tiltY, 0);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueCrayonStroke(
  ctx: CanvasRenderingContext2D,
  session: CrayonSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginCrayonStroke(ctx, session, point);
    return;
  }
  const spacingPx = Math.max(1.2, session.settings.size * session.brush.widthScale * session.settings.spacing);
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
      stampDab(ctx, session, pt.x, pt.y, s.pressure, s.tiltX, s.tiltY, s.angle);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}
