import { QuickShapeResult } from '../../types/creative';
import { StrokePoint } from '../../types/studio';

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function perpDist(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return dist(p, a);
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
}

function rdp(
  pts: Array<{ x: number; y: number }>,
  epsilon: number
): Array<{ x: number; y: number }> {
  if (pts.length <= 2) return pts.slice();
  let maxD = -1;
  let idx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], first, last);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > epsilon) {
    const left = rdp(pts.slice(0, idx + 1), epsilon);
    const right = rdp(pts.slice(idx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function computeBounds(pts: Array<{ x: number; y: number }>) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function totalPathLength(pts: Array<{ x: number; y: number }>): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += dist(pts[i - 1], pts[i]);
  return sum;
}

function sampleEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  steps = 72
): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return out;
}

/**
 * Recognizes geometric shapes from a freehand stroke:
 * line, circle, ellipse, square, rectangle, triangle, polygon, arc, polyline.
 */
export function recognizeQuickShape(
  rawPoints: StrokePoint[],
  smoothing = 0.5
): QuickShapeResult | null {
  if (rawPoints.length < 4) return null;
  const pts = rawPoints.map((p) => ({ x: p.x, y: p.y }));
  const bounds = computeBounds(pts);
  const diag = Math.hypot(bounds.w, bounds.h);
  if (diag < 18) return null;

  const length = totalPathLength(pts);
  const startEnd = dist(pts[0], pts[pts.length - 1]);
  const closed = startEnd < Math.max(24, diag * 0.24) && length > diag * 1.15;

  // 1. Straight line check (open stroke with low deviation)
  if (!closed) {
    let maxDev = 0;
    for (const p of pts) {
      const d = perpDist(p, pts[0], pts[pts.length - 1]);
      if (d > maxDev) maxDev = d;
    }
    if (maxDev < Math.max(8, startEnd * (0.065 + (1 - smoothing) * 0.03)) && startEnd > 20) {
      const cx = (pts[0].x + pts[pts.length - 1].x) / 2;
      const cy = (pts[0].y + pts[pts.length - 1].y) / 2;
      return {
        kind: 'line',
        label: 'Straight Line',
        points: [pts[0], pts[pts.length - 1]],
        center: { x: cx, y: cy },
        rotation: 0,
        scale: 1,
        closed: false,
        confidence: Math.max(0.5, 1 - maxDev / Math.max(1, startEnd)),
      };
    }

    // 2. Smooth Arc check (3-point circumcircle fit on open curve)
    const mid = pts[Math.floor(pts.length / 2)];
    const pA = pts[0];
    const pB = mid;
    const pC = pts[pts.length - 1];
    const d = 2 * (pA.x * (pB.y - pC.y) + pB.x * (pC.y - pA.y) + pC.x * (pA.y - pB.y));
    if (Math.abs(d) > 1e-2) {
      const ux =
        ((pA.x ** 2 + pA.y ** 2) * (pB.y - pC.y) +
          (pB.x ** 2 + pB.y ** 2) * (pC.y - pA.y) +
          (pC.x ** 2 + pC.y ** 2) * (pA.y - pB.y)) /
        d;
      const uy =
        ((pA.x ** 2 + pA.y ** 2) * (pC.x - pB.x) +
          (pB.x ** 2 + pB.y ** 2) * (pA.x - pC.x) +
          (pC.x ** 2 + pC.y ** 2) * (pB.x - pA.x)) /
        d;
      const r = Math.hypot(pA.x - ux, pA.y - uy);
      if (r > 12 && r < diag * 4.5) {
        let radialErr = 0;
        for (const p of pts) radialErr += Math.abs(Math.hypot(p.x - ux, p.y - uy) - r);
        const avgErr = radialErr / pts.length / r;
        if (avgErr < 0.14) {
          const a0 = Math.atan2(pA.y - uy, pA.x - ux);
          const aMid = Math.atan2(pB.y - uy, pB.x - ux);
          const a1 = Math.atan2(pC.y - uy, pC.x - ux);
          let sweep = a1 - a0;
          while (sweep <= -Math.PI) sweep += Math.PI * 2;
          while (sweep > Math.PI) sweep -= Math.PI * 2;
          let midOff = aMid - a0;
          while (midOff <= -Math.PI) midOff += Math.PI * 2;
          while (midOff > Math.PI) midOff -= Math.PI * 2;
          if (Math.sign(midOff) !== Math.sign(sweep)) {
            sweep = sweep > 0 ? sweep - Math.PI * 2 : sweep + Math.PI * 2;
          }
          const arcPts: Array<{ x: number; y: number }> = [];
          const steps = 40;
          for (let i = 0; i <= steps; i++) {
            const ang = a0 + (sweep * i) / steps;
            arcPts.push({ x: ux + Math.cos(ang) * r, y: uy + Math.sin(ang) * r });
          }
          return {
            kind: 'arc',
            label: 'Smooth Arc',
            points: arcPts,
            center: { x: bounds.cx, y: bounds.cy },
            rotation: 0,
            scale: 1,
            closed: false,
            confidence: Math.max(0.5, 1 - avgErr * 4),
          };
        }
      }
    }

    // 3. Open Polyline simplification
    const simplified = rdp(pts, Math.max(10, diag * (0.045 + smoothing * 0.04)));
    return {
      kind: 'polyline',
      label: `Polyline (${Math.max(1, simplified.length - 1)} seg)`,
      points: simplified,
      center: { x: bounds.cx, y: bounds.cy },
      rotation: 0,
      scale: 1,
      closed: false,
      confidence: 0.72,
    };
  }

  // CLOSED SHAPES
  const eps = Math.max(10, diag * (0.045 + smoothing * 0.045));
  const poly = rdp([...pts.slice(0, -1), pts[0]], eps);
  const corners = poly.length > 1 ? poly.slice(0, -1) : poly;

  // Test circle / ellipse fit error
  const rx = Math.max(6, bounds.w / 2);
  const ry = Math.max(6, bounds.h / 2);
  let ellipseErr = 0;
  for (const p of pts) {
    const nx = (p.x - bounds.cx) / rx;
    const ny = (p.y - bounds.cy) / ry;
    ellipseErr += Math.abs(Math.hypot(nx, ny) - 1);
  }
  const avgEllipseErr = ellipseErr / pts.length;
  const aspect = Math.min(rx, ry) / Math.max(rx, ry);

  if (avgEllipseErr < 0.145 && corners.length >= 5) {
    if (aspect > 0.84) {
      const r = (rx + ry) / 2;
      return {
        kind: 'circle',
        label: 'Circle',
        points: sampleEllipse(bounds.cx, bounds.cy, r, r),
        center: { x: bounds.cx, y: bounds.cy },
        rotation: 0,
        scale: 1,
        closed: true,
        confidence: Math.max(0.6, 1 - avgEllipseErr * 4),
      };
    }
    return {
      kind: 'ellipse',
      label: 'Ellipse',
      points: sampleEllipse(bounds.cx, bounds.cy, rx, ry),
      center: { x: bounds.cx, y: bounds.cy },
      rotation: 0,
      scale: 1,
      closed: true,
      confidence: Math.max(0.55, 1 - avgEllipseErr * 4),
    };
  }

  // Triangle (3 corners)
  if (corners.length === 3) {
    return {
      kind: 'triangle',
      label: 'Triangle',
      points: [...corners, corners[0]],
      center: { x: bounds.cx, y: bounds.cy },
      rotation: 0,
      scale: 1,
      closed: true,
      confidence: 0.86,
    };
  }

  // Rectangle / Square (4 corners)
  if (corners.length === 4) {
    const isSquare = aspect > 0.84;
    const hw = isSquare ? (bounds.w + bounds.h) / 4 : bounds.w / 2;
    const hh = isSquare ? (bounds.w + bounds.h) / 4 : bounds.h / 2;
    const rectPts = [
      { x: bounds.cx - hw, y: bounds.cy - hh },
      { x: bounds.cx + hw, y: bounds.cy - hh },
      { x: bounds.cx + hw, y: bounds.cy + hh },
      { x: bounds.cx - hw, y: bounds.cy + hh },
      { x: bounds.cx - hw, y: bounds.cy - hh },
    ];
    return {
      kind: isSquare ? 'square' : 'rectangle',
      label: isSquare ? 'Square' : 'Rectangle',
      points: rectPts,
      center: { x: bounds.cx, y: bounds.cy },
      rotation: 0,
      scale: 1,
      closed: true,
      confidence: 0.88,
    };
  }

  // Fallback ellipse if very round, else polygon
  if (avgEllipseErr < 0.19) {
    const r = aspect > 0.84 ? (rx + ry) / 2 : 0;
    return {
      kind: r > 0 ? 'circle' : 'ellipse',
      label: r > 0 ? 'Circle' : 'Ellipse',
      points: sampleEllipse(bounds.cx, bounds.cy, r || rx, r || ry),
      center: { x: bounds.cx, y: bounds.cy },
      rotation: 0,
      scale: 1,
      closed: true,
      confidence: 0.65,
    };
  }

  return {
    kind: 'polygon',
    label: `Polygon (${corners.length} sides)`,
    points: [...corners, corners[0]],
    center: { x: bounds.cx, y: bounds.cy },
    rotation: 0,
    scale: 1,
    closed: true,
    confidence: 0.78,
  };
}

/** Applies live rotation & scaling around shape center. */
export function transformQuickShapePoints(
  shape: QuickShapeResult
): Array<{ x: number; y: number }> {
  const cos = Math.cos(shape.rotation);
  const sin = Math.sin(shape.rotation);
  const s = shape.scale;
  return shape.points.map((p) => {
    const dx = (p.x - shape.center.x) * s;
    const dy = (p.y - shape.center.y) * s;
    return {
      x: shape.center.x + dx * cos - dy * sin,
      y: shape.center.y + dx * sin + dy * cos,
    };
  });
}

/** Draws clean translucent QuickShape overlay preview on viewport canvas. */
export function drawQuickShapeOverlay(
  ctx: CanvasRenderingContext2D,
  shape: QuickShapeResult,
  zoom: number
): void {
  const pts = transformQuickShapePoints(shape);
  if (pts.length < 2) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (shape.closed) ctx.closePath();

  ctx.strokeStyle = 'rgba(37, 99, 235, 0.92)';
  ctx.lineWidth = Math.max(1.5, 2.5 / zoom);
  ctx.setLineDash([7 / zoom, 5 / zoom]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center pivot indicator
  ctx.fillStyle = '#EFF6FF';
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = Math.max(1, 1.5 / zoom);
  ctx.beginPath();
  ctx.arc(shape.center.x, shape.center.y, Math.max(4, 6 / zoom), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Converts transformed shape contour into interpolated StrokePoints for faithful brush rendering. */
export function quickShapeToStrokePoints(
  shape: QuickShapeResult,
  basePressure = 0.72,
  stepPx = 4
): StrokePoint[] {
  const contour = transformQuickShapePoints(shape);
  const out: StrokePoint[] = [];
  let t = 0;
  for (let i = 0; i < contour.length - 1; i++) {
    const a = contour[i];
    const b = contour[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(segLen / Math.max(1, stepPx)));
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      out.push({
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        pressure: basePressure,
        tiltX: 0,
        tiltY: 0,
        time: t,
        pointerType: 'pen',
      });
      t += 8;
    }
  }
  const last = contour[contour.length - 1];
  out.push({
    x: last.x,
    y: last.y,
    pressure: basePressure,
    tiltX: 0,
    tiltY: 0,
    time: t,
    pointerType: 'pen',
  });
  return out;
}
