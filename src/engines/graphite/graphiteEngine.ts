import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { hexToRgb } from '../../utils/color';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { interpolateSegmentPoints, getSymmetryTransforms } from '../core/strokeMath';

/**
 * Deterministic lightweight PRNG per stroke for organic repeatability without flickering.
 */
function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cache of procedural mineral graphite tip alpha masks by subtype
const tipMaskCache = new Map<string, HTMLCanvasElement>();

function getGraphiteTipMask(subtype: string, edgeRoughness: number, crosshatchAngle?: number): HTMLCanvasElement {
  const key = `${subtype}_${Math.round(edgeRoughness * 10)}_${crosshatchAngle ?? 0}`;
  const cached = tipMaskCache.get(key);
  if (cached) return cached;

  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = seededRand(
    subtype.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 42)
  );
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
      // Organic chipped graphite edge profile
      const edgeNoise =
        0.09 * edgeRoughness * Math.sin(angle * 5 + 0.7) +
        0.06 * edgeRoughness * Math.cos(angle * 9 - 1.2) +
        (rand() - 0.5) * 0.14 * edgeRoughness;
      const rEff = dist + edgeNoise;
      if (rEff >= 1) continue;

      let alpha = 1;
      if (subtype === 'eraser-soft') {
        alpha = Math.pow(Math.max(0, 1 - rEff), 1.35);
      } else if (subtype === 'eraser-hard') {
        alpha = rEff < 0.78 ? 1 : Math.max(0, (1 - rEff) / 0.22);
      } else if (subtype === 'eraser-kneaded') {
        const grain = 0.55 + rand() * 0.45;
        alpha = Math.pow(Math.max(0, 1 - rEff), 1.65) * grain;
      } else if (subtype === 'mechanical') {
        // Sharp consistent core
        alpha = rEff < 0.65 ? 0.96 : Math.pow(Math.max(0, (1 - rEff) / 0.35), 1.2);
      } else if (subtype === 'crosshatch') {
        const rad = ((crosshatchAngle ?? 42) * Math.PI) / 180;
        const proj = nx * Math.cos(rad) + ny * Math.sin(rad);
        const stripe = 0.5 + 0.5 * Math.sin(proj * Math.PI * 11);
        const lineMask = stripe > 0.36 ? 1 : 0.08;
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.7) * lineMask * (0.65 + rand() * 0.35);
      } else if (subtype === 'shading') {
        // Broad porous graphite side profile
        const clump = 0.42 + rand() * 0.58;
        alpha = Math.pow(Math.max(0, 1 - rEff), 0.95) * clump;
      } else {
        // Classic graphite pencils (HB, 2B, 4B, 6B, sketch)
        const falloffPow = subtype === 'hb' ? 0.9 : subtype === '2b' ? 0.8 : 0.68;
        const core = Math.pow(Math.max(0, 1 - rEff), falloffPow);
        // Granular crystalline mineral speckle
        const speckle = 0.58 + rand() * 0.42;
        const microGap = rand() < edgeRoughness * 0.14 * rEff ? 0.15 : 1;
        alpha = core * speckle * microGap;
      }

      const p = (y * size + x) * 4;
      d[p] = 255;
      d[p + 1] = 255;
      d[p + 2] = 255;
      d[p + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  tipMaskCache.set(key, c);
  return c;
}

// Reusable tinted tip scratch canvas
const tintedTipCache = new Map<string, HTMLCanvasElement>();

function getTintedTip(brush: BrushDefinition, color: string): HTMLCanvasElement {
  const key = `${brush.subtype}_${brush.edgeRoughness.toFixed(1)}_${brush.crosshatchAngle ?? 0}_${color}`;
  const cached = tintedTipCache.get(key);
  if (cached) return cached;

  const mask = getGraphiteTipMask(brush.subtype, brush.edgeRoughness, brush.crosshatchAngle);
  const c = document.createElement('canvas');
  c.width = mask.width;
  c.height = mask.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    const { r, g, b } = hexToRgb(color);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  if (tintedTipCache.size > 48) {
    const first = tintedTipCache.keys().next().value;
    if (first) tintedTipCache.delete(first);
  }
  tintedTipCache.set(key, c);
  return c;
}

export interface GraphiteStrokeSession {
  brush: BrushDefinition;
  settings: BrushSettings;
  color: string;
  paper: PaperSettings;
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad';
  canvasWidth: number;
  canvasHeight: number;
  lastPoint: StrokePoint | null;
  carryDistance: number;
  rand: () => number;
  heightmap: Float32Array;
  tipCanvas: HTMLCanvasElement;
  isEraser: boolean;
}

export function createGraphiteSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now()
): GraphiteStrokeSession {
  const isEraser = brush.engine === 'eraser';
  return {
    brush,
    settings,
    color,
    paper,
    symmetry,
    canvasWidth,
    canvasHeight,
    lastPoint: null,
    carryDistance: 0,
    rand: seededRand(seed & 0x7fffffff),
    heightmap: getPaperHeightmap(paper.surface),
    tipCanvas: isEraser
      ? getGraphiteTipMask(brush.subtype, brush.edgeRoughness, brush.crosshatchAngle)
      : getTintedTip(brush, color),
    isEraser,
  };
}

/**
 * Stamps a single textured graphite or eraser dab directly onto the target 2D context,
 * applying world-locked paper tooth response, pressure curve, and stylus tilt widening.
 */
function stampDab(
  ctx: CanvasRenderingContext2D,
  session: GraphiteStrokeSession,
  x: number,
  y: number,
  pressure: number,
  tiltX: number,
  tiltY: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, rand, tipCanvas, isEraser } = session;

  // Pressure scaling
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const clampedP = Math.max(0.05, Math.min(1, pMix));

  // Tilt detection (in degrees, typical stylus reports -60..+60)
  const tiltMag = Math.min(1, Math.hypot(tiltX, tiltY) / 60);
  const tiltFactor = tiltMag * settings.tiltSensitivity * brush.tiltWidening;
  const tiltAzimuth = tiltMag > 0.08 ? Math.atan2(tiltY, tiltX) : strokeAngle;

  // Scatter offset
  let sx = x;
  let sy = y;
  if (settings.scatter > 0.01) {
    const spread = settings.scatter * settings.size * 0.9;
    sx += (rand() - 0.5) * 2 * spread;
    sy += (rand() - 0.5) * 2 * spread;
  }

  // Size jitter
  const sizeJitter = 1 + (rand() - 0.5) * 0.35 * settings.jitter;
  const baseDiam = Math.max(0.9, settings.size * brush.widthScale * (0.38 + clampedP * 0.72) * sizeJitter);
  const rx = baseDiam * (1 + tiltFactor * 1.15) * brush.aspectRatio;
  const ry = baseDiam * Math.max(0.55, 1 - tiltFactor * 0.12);

  // Sample world-locked paper tooth at stamp center
  const tooth = samplePaperTooth(heightmap, sx, sy, paper.scale);
  const grainAmount = settings.grain * (paper.visible ? Math.max(0.25, paper.grainIntensity) : 0.35);

  if (isEraser) {
    const eraseAlpha = Math.max(
      0.01,
      settings.opacity * settings.flow * (0.35 + clampedP * 0.65) * brush.maxDarkness
    );
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(strokeAngle + (rand() - 0.5) * settings.jitter * 1.2);
    ctx.globalAlpha = eraseAlpha;
    ctx.drawImage(tipCanvas, -rx / 2, -ry / 2, rx, ry);
    ctx.restore();
    return;
  }

  // Physics of graphite-on-paper:
  // Higher pressure pushes graphite deeper into paper valleys.
  // Harder pencils (HB, higher toothThreshold) skip valleys at light pressure.
  const effectiveThreshold = brush.toothThreshold * grainAmount * (1 - clampedP * 0.78);
  const toothResponse =
    tooth >= effectiveThreshold
      ? Math.min(1, 0.32 + (tooth - effectiveThreshold) * 1.65)
      : Math.max(0.05, 0.24 * (tooth / Math.max(0.05, effectiveThreshold)));

  // Softness & darkness ceiling by grade
  const gradeOpacity =
    brush.maxDarkness *
    settings.opacity *
    settings.flow *
    (0.16 + Math.pow(clampedP, brush.subtype === 'hb' ? 1.35 : brush.subtype === '2b' ? 1.15 : 0.95) * 0.84) *
    (1 - grainAmount * 0.48 + toothResponse * grainAmount * 0.72);

  const stampAlpha = Math.max(0.015, Math.min(0.95, gradeOpacity * (0.36 + Math.min(0.64, settings.spacing * 2.2))));
  // Tilt reduces density slightly while covering broader area (side shading)
  const finalAlpha = tiltFactor > 0.15 ? stampAlpha * (1 - tiltFactor * 0.28) : stampAlpha;

  // Rotation blends stroke angle, tilt azimuth, and organic jitter
  const stampAngle =
    brush.subtype === 'crosshatch'
      ? (rand() - 0.5) * 0.12
      : tiltFactor > 0.15
        ? tiltAzimuth
        : strokeAngle + (rand() - 0.5) * Math.PI * (0.28 + settings.jitter * 0.9);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(stampAngle);
  ctx.globalAlpha = finalAlpha;
  ctx.drawImage(tipCanvas, -rx / 2, -ry / 2, rx, ry);

  // For soft dark graphite (2B/4B/6B/shading), deposit secondary micro tooth grains at higher pressure
  if (
    (brush.subtype === '4b' || brush.subtype === '6b' || brush.subtype === 'shading' || brush.subtype === '2b') &&
    clampedP > 0.38 &&
    rx > 3.2
  ) {
    const subCount = brush.subtype === '6b' ? 2 : 1;
    for (let i = 0; i < subCount; i++) {
      const ox = (rand() - 0.5) * rx * 0.52;
      const oy = (rand() - 0.5) * ry * 0.52;
      const subTooth = samplePaperTooth(heightmap, sx + ox, sy + oy, paper.scale);
      if (subTooth > 0.38) {
        const subScale = 0.38 + rand() * 0.32;
        ctx.globalAlpha = finalAlpha * (0.35 + subTooth * 0.45);
        ctx.drawImage(
          tipCanvas,
          ox - (rx * subScale) / 2,
          oy - (ry * subScale) / 2,
          rx * subScale,
          ry * subScale
        );
      }
    }
  }

  ctx.restore();
}

/**
 * Stamps the initial contact dot and advances the session.
 */
export function beginGraphiteStroke(
  ctx: CanvasRenderingContext2D,
  session: GraphiteStrokeSession,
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

/**
 * Advances the stroke smoothly between the previous point and next point with zero gaps.
 */
export function continueGraphiteStroke(
  ctx: CanvasRenderingContext2D,
  session: GraphiteStrokeSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginGraphiteStroke(ctx, session, point);
    return;
  }

  const spacingPx = Math.max(0.7, session.settings.size * session.brush.widthScale * session.settings.spacing);
  const { samples, nextCarry } = interpolateSegmentPoints(
    session.lastPoint,
    point,
    spacingPx,
    session.carryDistance
  );

  const transforms = getSymmetryTransforms(session.symmetry, session.canvasWidth, session.canvasHeight);

  for (const sample of samples) {
    for (let i = 0; i < transforms.length; i++) {
      const pt = transforms[i](sample.x, sample.y);
      const tx = i === 1 || i === 3 ? -sample.tiltX : sample.tiltX;
      const ty = i === 2 || i === 3 ? -sample.tiltY : sample.tiltY;
      stampDab(ctx, session, pt.x, pt.y, sample.pressure, tx, ty, sample.angle);
    }
  }

  session.lastPoint = point;
  session.carryDistance = nextCarry;
}

/**
 * Renders a crisp live preview stroke of a brush onto a small preview canvas.
 */
export function renderBrushPreviewStroke(
  canvas: HTMLCanvasElement,
  brush: BrushDefinition,
  settings: BrushSettings,
  color = '#2A2826',
  paperColor = '#F7F3EB',
  paperSurface: PaperSettings['surface'] = 'cold-pressed'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle paper background for preview
  ctx.fillStyle = brush.engine === 'eraser' ? '#232328' : paperColor;
  ctx.fillRect(0, 0, w, h);

  if (brush.engine === 'eraser') {
    // Draw graphite swatch underneath eraser preview
    ctx.fillStyle = '#E8E2D6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4A4642';
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.22;
      ctx.fillRect(10, 10 + i * ((h - 20) / 6), w - 20, 4);
    }
    ctx.globalAlpha = 1;
  }

  const previewPaper: PaperSettings = {
    surface: paperSurface,
    color: paperColor,
    transparent: false,
    grainIntensity: 0.62,
    roughness: 0.58,
    scale: 0.85,
    visible: true,
  };

  const previewScale = Math.min(1, Math.max(0.42, (h * 0.38) / Math.max(8, settings.size)));
  const previewSettings: BrushSettings = {
    ...settings,
    size: Math.max(2.5, Math.min(28, settings.size * previewScale)),
  };

  const strokeLayer = document.createElement('canvas');
  strokeLayer.width = w;
  strokeLayer.height = h;
  const sCtx = strokeLayer.getContext('2d');
  if (!sCtx) return;

  if (brush.engine === 'eraser') {
    sCtx.fillStyle = '#3B3734';
    sCtx.globalAlpha = 0.72;
    sCtx.fillRect(12, h * 0.25, w - 24, h * 0.5);
    sCtx.globalAlpha = 1;
    sCtx.globalCompositeOperation = 'destination-out';
  }

  const session = createGraphiteSession(
    brush,
    previewSettings,
    color,
    previewPaper,
    'off',
    w,
    h,
    1337
  );

  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = 16 + t * (w - 32);
    const y = h * 0.5 + Math.sin(t * Math.PI * 2) * (h * 0.22);
    // Natural taper: light -> heavy -> light so pressure response is visible in preview!
    const pressure = Math.max(0.08, Math.sin(t * Math.PI) * 0.94);
    const pt: StrokePoint = {
      x,
      y,
      pressure,
      tiltX: t > 0.55 ? 28 : 0,
      tiltY: 0,
      time: i * 16,
      pointerType: 'pen',
    };
    if (i === 0) beginGraphiteStroke(sCtx, session, pt);
    else continueGraphiteStroke(sCtx, session, pt);
  }

  ctx.drawImage(strokeLayer, 0, 0);
}
