import { StrokePoint } from '../../types/studio';

/**
 * Applies exponential moving-average stabilization to smooth hand tremor
 * while staying responsive to intentional curves.
 */
export function stabilizePoint(
  prev: StrokePoint,
  next: StrokePoint,
  stabilization: number
): StrokePoint {
  const s = Math.max(0, Math.min(0.92, stabilization));
  if (s <= 0.01) return next;
  const weight = 1 - s * 0.82;
  return {
    x: prev.x + (next.x - prev.x) * weight,
    y: prev.y + (next.y - prev.y) * weight,
    pressure: prev.pressure + (next.pressure - prev.pressure) * Math.min(1, weight + 0.15),
    tiltX: prev.tiltX + (next.tiltX - prev.tiltX) * weight,
    tiltY: prev.tiltY + (next.tiltY - prev.tiltY) * weight,
    time: next.time,
    pointerType: next.pointerType,
  };
}

/**
 * Computes normalized drawing pressure with fallback speed-sensitive simulation
 * for mouse or non-pressure touchscreens.
 */
export function resolvePressure(
  rawPressure: number,
  pointerType: string,
  prev: StrokePoint | null,
  x: number,
  y: number,
  time: number,
  simulateWithMouse: boolean
): number {
  if (pointerType === 'pen' && rawPressure > 0) {
    return Math.max(0.04, Math.min(1, rawPressure));
  }
  if (pointerType === 'touch' && rawPressure > 0 && rawPressure !== 0.5) {
    return Math.max(0.08, Math.min(1, rawPressure));
  }
  if (!simulateWithMouse) {
    return 0.68;
  }
  if (!prev) return 0.56;
  const dist = Math.hypot(x - prev.x, y - prev.y);
  const dt = Math.max(4, time - prev.time);
  const velocity = dist / dt; // px/ms
  // Faster strokes slightly lighter, slower strokes slightly richer
  const target = Math.max(0.32, Math.min(0.86, 0.82 - velocity * 0.24));
  return prev.pressure * 0.65 + target * 0.35;
}

/**
 * Projects a point onto a ruler line segment defined by center (rx, ry) and angle.
 */
export function snapToRuler(
  x: number,
  y: number,
  rx: number,
  ry: number,
  angle: number
): { x: number; y: number } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const t = (x - rx) * dx + (y - ry) * dy;
  return { x: rx + t * dx, y: ry + t * dy };
}

/**
 * Linearly interpolates between two StrokePoints with optional gentle curve midpoint.
 */
export function interpolateSegmentPoints(
  p0: StrokePoint,
  p1: StrokePoint,
  spacingPx: number,
  carryDistance: number
): { samples: Array<{ x: number; y: number; pressure: number; tiltX: number; tiltY: number; angle: number }>; nextCarry: number } {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dist = Math.hypot(dx, dy);
  const step = Math.max(0.65, spacingPx);
  const samples: Array<{ x: number; y: number; pressure: number; tiltX: number; tiltY: number; angle: number }> = [];
  if (dist < 0.001) {
    return { samples, nextCarry: carryDistance };
  }
  const angle = Math.atan2(dy, dx);
  let travelled = carryDistance;
  while (travelled <= dist) {
    const t = travelled / dist;
    samples.push({
      x: p0.x + dx * t,
      y: p0.y + dy * t,
      pressure: p0.pressure + (p1.pressure - p0.pressure) * t,
      tiltX: p0.tiltX + (p1.tiltX - p0.tiltX) * t,
      tiltY: p0.tiltY + (p1.tiltY - p0.tiltY) * t,
      angle,
    });
    travelled += step;
  }
  return { samples, nextCarry: travelled - dist };
}

/**
 * Generates mirrored symmetry points around canvas center.
 */
export function getSymmetryTransforms(
  mode: 'off' | 'vertical' | 'horizontal' | 'quad',
  width: number,
  height: number
): Array<(x: number, y: number) => { x: number; y: number }> {
  const list: Array<(x: number, y: number) => { x: number; y: number }> = [(x, y) => ({ x, y })];
  if (mode === 'vertical' || mode === 'quad') {
    list.push((x, y) => ({ x: width - x, y }));
  }
  if (mode === 'horizontal' || mode === 'quad') {
    list.push((x, y) => ({ x, y: height - y }));
  }
  if (mode === 'quad') {
    list.push((x, y) => ({ x: width - x, y: height - y }));
  }
  return list;
}
