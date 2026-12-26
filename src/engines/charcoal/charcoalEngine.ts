import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, lruSet, rgbToCss, seededRand } from '../core/engineUtils';

const tipCache = new Map<string, HTMLCanvasElement>();
const tintedCache = new Map<string, HTMLCanvasElement>();

function getCharcoalTipMask(subtype: string, edgeRoughness: number): HTMLCanvasElement {
  const key = `ch_${subtype}_${edgeRoughness.toFixed(1)}`;
  const cached = tipCache.get(key);
  if (cached) return cached;

  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = seededRand(subtype.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 71, 211));
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const dist =
        subtype === 'charcoal-block'
          ? Math.max(Math.abs(nx) * 0.92, Math.abs(ny) * 1.15)
          : Math.hypot(nx, ny);
      if (dist > 1) continue;

      const angle = Math.atan2(ny, nx);
      const ragged =
        0.16 * edgeRoughness * Math.sin(angle * 7 + 0.3) +
        0.11 * edgeRoughness * Math.cos(angle * 13 - 1.1) +
        (rand() - 0.5) * 0.22 * edgeRoughness;
      const rEff = dist + ragged;
      if (rEff >= 1) continue;

      let alpha = 1;
      if (subtype === 'vine' || subtype === 'willow') {
        // Light, airy, dusty carbon fiber grain
        const powder = Math.pow(rand(), 0.72);
        const soft = Math.pow(Math.max(0, 1 - rEff), 1.35);
        alpha = soft * powder * 0.78;
      } else if (subtype === 'compressed') {
        // Deep velvety dense carbon
        const grain = 0.45 + rand() * 0.55;
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.72) * grain;
      } else if (subtype === 'charcoal-block') {
        // Broad fibrous edge for dramatic massing
        const streak = 0.52 + 0.48 * Math.sin(ny * 20 + rand() * 1.5);
        alpha = (rEff < 0.75 ? 0.92 : Math.max(0, (1 - rEff) / 0.25)) * streak * (0.48 + rand() * 0.52);
      } else {
        // Charcoal pencil
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.92) * (0.52 + rand() * 0.48);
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
  const key = `ch_${brush.subtype}_${brush.edgeRoughness.toFixed(1)}_${color}`;
  const cached = tintedCache.get(key);
  if (cached) return cached;

  const mask = getCharcoalTipMask(brush.subtype, brush.edgeRoughness);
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

export interface CharcoalSession {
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

export function createCharcoalSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): CharcoalSession {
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
  session: CharcoalSession,
  x: number,
  y: number,
  pressure: number,
  tiltX: number,
  tiltY: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, rand, tipCanvas, rgb } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.05, 1);
  const tiltMag = Math.min(1, Math.hypot(tiltX, tiltY) / 60);
  const tiltFactor = tiltMag * settings.tiltSensitivity * brush.tiltWidening;

  const isVine = brush.subtype === 'vine' || brush.subtype === 'willow';
  const baseDiam = Math.max(1.5, settings.size * brush.widthScale * (0.45 + p * 0.72));
  const rx = baseDiam * (1 + tiltFactor * 1.45) * brush.aspectRatio;
  const ry = baseDiam * Math.max(0.58, 1 - tiltFactor * 0.14);

  const tooth = samplePaperTooth(heightmap, x, y, paper.scale * 1.1);
  const grainAmount = Math.max(0.35, settings.grain * (paper.visible ? Math.max(0.42, paper.grainIntensity) : 0.55));
  const thr = brush.toothThreshold * grainAmount * (1 - p * 0.72);
  const bite = tooth >= thr ? clamp(0.3 + (tooth - thr) * 1.65, 0.2, 1) : 0.14;

  const alpha = clamp(
    brush.maxDarkness *
      settings.opacity *
      settings.flow *
      (0.2 + Math.pow(p, isVine ? 1.25 : 0.85) * 0.8) *
      bite *
      (isVine ? 0.58 : 0.92),
    0.02,
    0.95
  );

  const angle =
    brush.subtype === 'charcoal-block'
      ? (settings.rotation * Math.PI) / 180 + tiltMag * 0.4 + (rand() - 0.5) * 0.18
      : strokeAngle + (rand() - 0.5) * Math.PI * (0.5 + settings.jitter * 0.9);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(tipCanvas, -rx / 2, -ry / 2, rx, ry);

  // Dusty airborne charcoal powder scatter around the stroke edge
  const dustCount = isVine ? 5 : 3;
  const spread = Math.max(rx, ry) * (0.85 + settings.scatter * 0.9);
  ctx.fillStyle = rgbToCss(rgb.r, rgb.g, rgb.b, 1);
  for (let i = 0; i < dustCount; i++) {
    if (rand() > 0.55) continue;
    const dx = (rand() - 0.5) * spread * 1.5;
    const dy = (rand() - 0.5) * spread * 1.5;
    const dr = 0.6 + rand() * 1.6;
    ctx.globalAlpha = alpha * (0.1 + rand() * 0.24);
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function beginCharcoalStroke(
  ctx: CanvasRenderingContext2D,
  session: CharcoalSession,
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

export function continueCharcoalStroke(
  ctx: CanvasRenderingContext2D,
  session: CharcoalSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginCharcoalStroke(ctx, session, point);
    return;
  }
  const spacingPx = Math.max(1.0, session.settings.size * session.brush.widthScale * session.settings.spacing);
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
