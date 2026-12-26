import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, lruSet, rgbToCss, seededRand } from '../core/engineUtils';

const tipCache = new Map<string, HTMLCanvasElement>();
const tintedCache = new Map<string, HTMLCanvasElement>();

function getWaxTipMask(subtype: string, edgeRoughness: number): HTMLCanvasElement {
  const key = `cp_${subtype}_${edgeRoughness.toFixed(1)}`;
  const cached = tipCache.get(key);
  if (cached) return cached;

  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = seededRand(subtype.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 43, 19));
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const dist = Math.hypot(nx, ny);
      if (dist > 1) continue;

      const angle = Math.atan2(ny, nx);
      const edge =
        0.08 * edgeRoughness * Math.sin(angle * 6 + 0.4) +
        (rand() - 0.5) * 0.16 * edgeRoughness;
      const rEff = dist + edge;
      if (rEff >= 1) continue;

      let alpha = 1;
      if (subtype === 'water-soluble') {
        const soft = Math.pow(Math.max(0, 1 - rEff), 1.15);
        const pigment = 0.62 + rand() * 0.38;
        alpha = soft * pigment;
      } else if (subtype === 'burnishing') {
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.55) * (0.85 + rand() * 0.15);
      } else if (subtype === 'hard-colored') {
        const ridge = 0.5 + 0.5 * Math.sin(ny * 16 + rand() * 0.6);
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.72) * (0.55 + ridge * 0.45);
      } else {
        // Waxy directional streaks
        const streak = 0.48 + 0.52 * Math.sin(ny * 12 + nx * 1.4);
        const clump = rand() < 0.14 * rEff ? 0.25 : 0.65 + rand() * 0.35;
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.78) * streak * clump;
      }

      const p = (y * size + x) * 4;
      d[p] = 255;
      d[p + 1] = 255;
      d[p + 2] = 255;
      d[p + 3] = Math.round(clamp(alpha, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  lruSet(tipCache, key, c, 32);
  return c;
}

function getTintedTip(brush: BrushDefinition, color: string): HTMLCanvasElement {
  const key = `cp_${brush.subtype}_${brush.edgeRoughness.toFixed(1)}_${color}`;
  const cached = tintedCache.get(key);
  if (cached) return cached;

  const mask = getWaxTipMask(brush.subtype, brush.edgeRoughness);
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

export interface ColoredPencilSession {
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

export function createColoredPencilSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): ColoredPencilSession {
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
  session: ColoredPencilSession,
  x: number,
  y: number,
  pressure: number,
  tiltX: number,
  tiltY: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, rand, tipCanvas, rgb } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.06, 1);
  const tiltMag = Math.min(1, Math.hypot(tiltX, tiltY) / 60);
  const tiltFactor = tiltMag * settings.tiltSensitivity * brush.tiltWidening;

  let sx = x;
  let sy = y;
  if (settings.scatter > 0.01) {
    const spread = settings.scatter * settings.size * 0.7;
    sx += (rand() - 0.5) * 2 * spread;
    sy += (rand() - 0.5) * 2 * spread;
  }

  const sizeJit = 1 + (rand() - 0.5) * 0.28 * settings.jitter;
  const baseDiam = Math.max(1.2, settings.size * brush.widthScale * (0.4 + p * 0.7) * sizeJit);
  const rx = baseDiam * (1 + tiltFactor * 1.1) * brush.aspectRatio;
  const ry = baseDiam * Math.max(0.55, 1 - tiltFactor * 0.14);

  const tooth = samplePaperTooth(heightmap, sx, sy, paper.scale);
  const grainAmount = settings.grain * (paper.visible ? Math.max(0.3, paper.grainIntensity) : 0.4);
  // Colored pencils build wax in layers — heavy pressure burnishes valleys closed
  const isBurnish = brush.subtype === 'burnishing';
  const threshold = isBurnish ? 0.08 * grainAmount : brush.toothThreshold * grainAmount * (1 - p * 0.82);
  const toothCatch = tooth >= threshold ? clamp(0.38 + (tooth - threshold) * 1.5, 0.2, 1) : clamp(0.12 * tooth, 0.02, 0.2);

  const density = 0.55 + settings.paintDensity * 0.45;
  const alpha = clamp(
    brush.maxDarkness *
      settings.opacity *
      settings.flow *
      density *
      (0.18 + Math.pow(p, isBurnish ? 0.8 : 1.15) * 0.82) *
      (1 - grainAmount * 0.52 + toothCatch * grainAmount * 0.78) *
      (0.38 + Math.min(0.62, settings.spacing * 2.1)),
    0.02,
    0.94
  );

  const angle =
    (settings.rotation * Math.PI) / 180 +
    strokeAngle +
    (rand() - 0.5) * (0.2 + settings.jitter * 0.55);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);

  // Water-soluble pencils lay down a faint moist halo around the core
  if (brush.subtype === 'water-soluble' && settings.wetness > 0.12) {
    const washR = Math.max(rx, ry) * (0.72 + settings.wetness * 0.45);
    ctx.globalAlpha = alpha * 0.2 * settings.wetness;
    ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
    ctx.beginPath();
    ctx.arc(0, 0, washR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = alpha;
  ctx.drawImage(tipCanvas, -rx / 2, -ry / 2, rx, ry);

  // Burnishing adds a subtle waxy sheen highlight when pressed firm
  if (isBurnish && p > 0.45) {
    ctx.globalAlpha = alpha * 0.18 * p;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.08, -ry * 0.08, rx * 0.34, ry * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Secondary micro wax grain fibers for rich artist colored pencil feel
  if ((brush.subtype === 'soft-colored' || brush.subtype === 'artist') && tooth > 0.4 && rx > 4) {
    ctx.globalAlpha = alpha * 0.42;
    const ox = (rand() - 0.5) * rx * 0.42;
    const oy = (rand() - 0.5) * ry * 0.42;
    ctx.drawImage(tipCanvas, ox - rx * 0.26, oy - ry * 0.22, rx * 0.52, ry * 0.44);
  }

  ctx.restore();
}

export function beginColoredPencilStroke(
  ctx: CanvasRenderingContext2D,
  session: ColoredPencilSession,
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

export function continueColoredPencilStroke(
  ctx: CanvasRenderingContext2D,
  session: ColoredPencilSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginColoredPencilStroke(ctx, session, point);
    return;
  }
  const spacingPx = Math.max(0.8, session.settings.size * session.brush.widthScale * session.settings.spacing);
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
