import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, lruSet, rgbToCss, seededRand } from '../core/engineUtils';

const tipCache = new Map<string, HTMLCanvasElement>();
const tintedCache = new Map<string, HTMLCanvasElement>();

function getPastelMask(subtype: string, edgeRoughness: number): HTMLCanvasElement {
  const key = `ps_${subtype}_${edgeRoughness.toFixed(1)}`;
  const cached = tipCache.get(key);
  if (cached) return cached;

  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = seededRand(subtype.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 83, 307));
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const dist =
        subtype === 'chalk' || subtype === 'hard-pastel'
          ? Math.max(Math.abs(nx) * 0.9, Math.abs(ny) * 1.15)
          : Math.hypot(nx, ny);
      if (dist > 1) continue;

      const angle = Math.atan2(ny, nx);
      const lump =
        0.13 * edgeRoughness * Math.sin(angle * 5 - 0.5) +
        (rand() - 0.5) * 0.2 * edgeRoughness;
      const rEff = dist + lump;
      if (rEff >= 1) continue;

      let alpha = 1;
      if (subtype === 'oil-pastel') {
        // Thick buttery smeared pigment chunks
        const smear = 0.65 + 0.35 * Math.sin(ny * 10 + nx * 3);
        const hole = rand() < 0.12 * rEff ? 0.18 : 1;
        alpha = (rEff < 0.78 ? 0.98 : (1 - rEff) / 0.22) * smear * hole;
      } else if (subtype === 'chalk') {
        const dusty = 0.32 + rand() * 0.68;
        alpha = Math.pow(Math.max(0, 1 - rEff), 1.05) * dusty;
      } else {
        // Soft & hard pastel chalky clusters
        const cluster = 0.38 + rand() * 0.62;
        const falloff = subtype === 'soft-pastel' ? 1.25 : 0.75;
        alpha = Math.pow(Math.max(0, 1 - rEff), falloff) * cluster;
      }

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
  const key = `ps_${brush.subtype}_${brush.edgeRoughness.toFixed(1)}_${color}`;
  const cached = tintedCache.get(key);
  if (cached) return cached;

  const mask = getPastelMask(brush.subtype, brush.edgeRoughness);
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

export interface PastelSession {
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

export function createPastelSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): PastelSession {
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
  session: PastelSession,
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

  const baseDiam = Math.max(2, settings.size * brush.widthScale * (0.5 + p * 0.65));
  const rx = baseDiam * (1 + tiltFactor * 1.25) * brush.aspectRatio;
  const ry = baseDiam * Math.max(0.62, 1 - tiltFactor * 0.12);

  const tooth = samplePaperTooth(heightmap, x, y, paper.scale * 1.15);
  const grainAmount = Math.max(0.35, settings.grain * (paper.visible ? Math.max(0.45, paper.grainIntensity) : 0.6));
  const thr = brush.toothThreshold * grainAmount * (1 - p * 0.66);
  const catchVal = tooth >= thr ? clamp(0.34 + (tooth - thr) * 1.75, 0.25, 1) : 0.12;

  const isOil = brush.subtype === 'oil-pastel';
  const alpha = clamp(
    brush.maxDarkness *
      settings.opacity *
      settings.flow *
      (0.5 + settings.paintDensity * 0.5) *
      (0.28 + p * 0.72) *
      catchVal,
    0.04,
    0.96
  );

  const angle = (settings.rotation * Math.PI) / 180 + strokeAngle + (rand() - 0.5) * (0.4 + settings.jitter * 0.9);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(tipCanvas, -rx / 2, -ry / 2, rx, ry);

  // Chalky powder halo for soft pastel & chalk
  if (!isOil) {
    ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
    for (let i = 0; i < 4; i++) {
      if (rand() > 0.62) continue;
      const fx = (rand() - 0.5) * rx * 1.35;
      const fy = (rand() - 0.5) * ry * 1.35;
      ctx.globalAlpha = alpha * (0.14 + rand() * 0.25);
      ctx.beginPath();
      ctx.arc(fx, fy, 0.8 + rand() * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function beginPastelStroke(
  ctx: CanvasRenderingContext2D,
  session: PastelSession,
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

export function continuePastelStroke(
  ctx: CanvasRenderingContext2D,
  session: PastelSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginPastelStroke(ctx, session, point);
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
