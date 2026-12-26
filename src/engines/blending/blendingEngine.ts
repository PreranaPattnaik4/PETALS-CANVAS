import { BrushDefinition, BrushSettings, PaperSettings, StrokePoint } from '../../types/studio';
import { getPaperHeightmap, samplePaperTooth } from '../../utils/paperTexture';
import { getSymmetryTransforms, interpolateSegmentPoints } from '../core/strokeMath';
import { clamp, seededRand } from '../core/engineUtils';

export interface BlendingSession {
  brush: BrushDefinition;
  settings: BrushSettings;
  paper: PaperSettings;
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad';
  canvasWidth: number;
  canvasHeight: number;
  lastPoint: StrokePoint | null;
  carryDistance: number;
  rand: () => number;
  heightmap: Float32Array;
  pickupCanvas: HTMLCanvasElement;
  pickupCtx: CanvasRenderingContext2D | null;
  hasPickup: boolean;
  readCanvas: HTMLCanvasElement | null;
}

export function createBlendingSession(
  brush: BrushDefinition,
  settings: BrushSettings,
  _color: string,
  paper: PaperSettings,
  symmetry: 'off' | 'vertical' | 'horizontal' | 'quad',
  canvasWidth: number,
  canvasHeight: number,
  seed = Date.now(),
  readCanvas?: HTMLCanvasElement
): BlendingSession {
  const pickupCanvas = document.createElement('canvas');
  pickupCanvas.width = 128;
  pickupCanvas.height = 128;
  return {
    brush,
    settings,
    paper,
    symmetry,
    canvasWidth,
    canvasHeight,
    lastPoint: null,
    carryDistance: 0,
    rand: seededRand(seed & 0x7fffffff),
    heightmap: getPaperHeightmap(paper.surface),
    pickupCanvas,
    pickupCtx: pickupCanvas.getContext('2d'),
    hasPickup: false,
    readCanvas: readCanvas ?? null,
  };
}

/**
 * Grabs a circular feathered stamp of pixels around (x, y) from the live layer/read canvas.
 */
function capturePickup(
  source: HTMLCanvasElement,
  session: BlendingSession,
  x: number,
  y: number,
  diam: number
): boolean {
  const { pickupCanvas, pickupCtx, brush } = session;
  if (!pickupCtx) return false;
  const size = Math.max(8, Math.min(384, Math.round(diam)));
  if (pickupCanvas.width !== size || pickupCanvas.height !== size) {
    pickupCanvas.width = size;
    pickupCanvas.height = size;
  }
  pickupCtx.clearRect(0, 0, size, size);
  pickupCtx.save();
  pickupCtx.globalCompositeOperation = 'source-over';
  pickupCtx.drawImage(source, x - diam / 2, y - diam / 2, diam, diam, 0, 0, size, size);

  // Feather mask matching blender tip hardness
  pickupCtx.globalCompositeOperation = 'destination-in';
  const r = size / 2;
  const grad = pickupCtx.createRadialGradient(r, r, 0, r, r, r);
  const hard = brush.subtype === 'hard-smudge' ? 0.55 : 0.12;
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(hard, 'rgba(255,255,255,0.88)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  pickupCtx.fillStyle = grad;
  pickupCtx.fillRect(0, 0, size, size);
  pickupCtx.restore();
  return true;
}

function stampSmudge(
  ctx: CanvasRenderingContext2D,
  session: BlendingSession,
  x: number,
  y: number,
  pressure: number,
  strokeAngle: number
): void {
  const { brush, settings, paper, heightmap, pickupCanvas, rand } = session;
  const pMix = 1 - settings.pressureSensitivity + settings.pressureSensitivity * pressure;
  const p = clamp(pMix, 0.1, 1);
  const diam = Math.max(6, settings.size * brush.widthScale * (0.55 + p * 0.55));
  const tooth = samplePaperTooth(heightmap, x, y, paper.scale);

  // Deposit dragged pigment from previous sample
  if (session.hasPickup) {
    const pullStrength =
      brush.subtype === 'wet-blender'
        ? 0.68
        : brush.subtype === 'hard-smudge'
          ? 0.72
          : brush.subtype === 'oil-mixer'
            ? 0.62
            : 0.48;
    const grainMod =
      brush.subtype === 'graphite-blender' || brush.subtype === 'pastel-blender'
        ? 0.62 + tooth * 0.52
        : 1;
    const alpha = clamp(settings.opacity * settings.flow * pullStrength * grainMod * (0.5 + p * 0.5), 0.06, 0.88);

    ctx.save();
    ctx.translate(x, y);
    if (brush.subtype === 'pastel-blender' || brush.subtype === 'graphite-blender') {
      ctx.rotate(strokeAngle + (rand() - 0.5) * 0.25);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(pickupCanvas, -diam / 2, -diam / 2, diam, diam);
    ctx.restore();
  }

  // Refresh pickup buffer from target ctx's canvas (or fallback readCanvas)
  const liveSource = ctx.canvas || session.readCanvas;
  if (liveSource) {
    session.hasPickup = capturePickup(liveSource, session, x, y, diam);
  }
}

export function beginBlendingStroke(
  ctx: CanvasRenderingContext2D,
  session: BlendingSession,
  point: StrokePoint
): void {
  const liveSource = ctx.canvas || session.readCanvas;
  const diam = Math.max(6, session.settings.size * session.brush.widthScale);
  if (liveSource) {
    session.hasPickup = capturePickup(liveSource, session, point.x, point.y, diam);
  }
  session.lastPoint = point;
  session.carryDistance = 0;
}

export function continueBlendingStroke(
  ctx: CanvasRenderingContext2D,
  session: BlendingSession,
  point: StrokePoint
): void {
  if (!session.lastPoint) {
    beginBlendingStroke(ctx, session, point);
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
      stampSmudge(ctx, session, pt.x, pt.y, s.pressure, s.angle);
    }
  }
  session.lastPoint = point;
  session.carryDistance = nextCarry;
}
