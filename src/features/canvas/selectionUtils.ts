import { PerspectiveGuideState, SelectionRegion, TransformState } from '../../types/studio';

export function traceSelectionPath(ctx: CanvasRenderingContext2D, sel: SelectionRegion): void {
  if (sel.type === 'rect' && sel.points.length >= 2) {
    const p0 = sel.points[0];
    const p1 = sel.points[1];
    const x = Math.min(p0.x, p1.x);
    const y = Math.min(p0.y, p1.y);
    const w = Math.abs(p1.x - p0.x);
    const h = Math.abs(p1.y - p0.y);
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  } else if (sel.type === 'lasso' && sel.points.length >= 3) {
    ctx.beginPath();
    ctx.moveTo(sel.points[0].x, sel.points[0].y);
    for (let i = 1; i < sel.points.length; i++) {
      ctx.lineTo(sel.points[i].x, sel.points[i].y);
    }
    ctx.closePath();
  }
}

export function getSelectionBounds(sel: SelectionRegion): { x: number; y: number; w: number; h: number } | null {
  if (sel.points.length < 2) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of sel.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 2 || h < 2) return null;
  return { x: minX, y: minY, w, h };
}

export function drawMarchingAnts(
  ctx: CanvasRenderingContext2D,
  sel: SelectionRegion,
  zoom: number,
  dashOffset = 0
): void {
  ctx.save();
  traceSelectionPath(ctx, sel);
  ctx.lineWidth = Math.max(1, 1.5 / zoom);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.setLineDash([6 / zoom, 6 / zoom]);
  ctx.lineDashOffset = dashOffset / zoom;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(27,25,23,0.9)';
  ctx.lineDashOffset = (dashOffset + 6) / zoom;
  ctx.stroke();
  ctx.restore();
}

export function drawTransformHandles(
  ctx: CanvasRenderingContext2D,
  tf: TransformState,
  zoom: number
): void {
  const hw = (tf.origW * tf.scaleX) / 2;
  const hh = (tf.origH * tf.scaleY) / 2;
  const handleR = Math.max(6, 9 / zoom);
  const rotDist = hh + Math.max(24, 34 / zoom);

  ctx.save();
  ctx.translate(tf.cx, tf.cy);
  ctx.rotate(tf.rotation);

  // Bounding box
  ctx.strokeStyle = '#8C6F4D';
  ctx.lineWidth = Math.max(1.2, 2 / zoom);
  ctx.setLineDash([6 / zoom, 4 / zoom]);
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  ctx.setLineDash([]);

  // Rotate handle stem
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  ctx.lineTo(0, -rotDist);
  ctx.stroke();

  const drawHandle = (x: number, y: number, fill = '#FAF8F4') => {
    ctx.beginPath();
    ctx.arc(x, y, handleR, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#2B2825';
    ctx.lineWidth = Math.max(1, 1.5 / zoom);
    ctx.stroke();
  };

  drawHandle(-hw, -hh);
  drawHandle(hw, -hh);
  drawHandle(hw, hh);
  drawHandle(-hw, hh);
  drawHandle(0, -rotDist, '#8C6F4D');
  ctx.restore();
}

export function drawPerspectiveGuides(
  ctx: CanvasRenderingContext2D,
  guide: PerspectiveGuideState,
  width: number,
  height: number,
  zoom: number
): void {
  if (guide.mode === 'off') return;
  ctx.save();
  const lw = Math.max(0.8, 1.2 / zoom);

  // Horizon line
  ctx.strokeStyle = 'rgba(72, 114, 152, 0.72)';
  ctx.lineWidth = lw * 1.4;
  ctx.beginPath();
  ctx.moveTo(-width * 0.5, guide.horizonY);
  ctx.lineTo(width * 1.5, guide.horizonY);
  ctx.stroke();

  const drawRays = (vx: number, vy: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.setLineDash([5 / zoom, 5 / zoom]);
    const count = 12;
    const radius = Math.hypot(width, height) * 1.5;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + Math.cos(ang) * radius, vy + Math.sin(ang) * radius);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Vanishing point handle
    const r = Math.max(7, 10 / zoom);
    ctx.fillStyle = '#FAF8F4';
    ctx.strokeStyle = '#2B5B84';
    ctx.lineWidth = lw * 1.8;
    ctx.beginPath();
    ctx.arc(vx, vy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  drawRays(guide.vp1X, guide.horizonY, 'rgba(72, 114, 152, 0.36)');
  if (guide.mode === '2-point') {
    drawRays(guide.vp2X, guide.horizonY, 'rgba(140, 111, 77, 0.36)');
  }

  ctx.restore();
}
