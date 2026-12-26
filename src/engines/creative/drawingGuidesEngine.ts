import { DrawingGuideConfig } from '../../types/creative';

/**
 * Draws all advanced guides onto the canvas viewport:
 * 2D grid, Isometric grid, 1/2/3-point perspective, and vertical/horizontal/quad/radial symmetry.
 */
export function drawAdvancedGuides(
  ctx: CanvasRenderingContext2D,
  guide: DrawingGuideConfig,
  width: number,
  height: number,
  zoom: number
): void {
  if (!guide.visible) return;
  const lw = Math.max(0.75, 1.15 / zoom);
  const alpha = Math.max(0.1, Math.min(1, guide.opacity));

  ctx.save();
  ctx.globalAlpha = alpha;

  // 2D Grid
  if (guide.type === 'grid2d') {
    const step = Math.max(24, Math.min(400, guide.gridSpacing));
    ctx.strokeStyle = guide.color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  // Isometric Grid (30-degree diagonals + verticals)
  if (guide.type === 'isometric') {
    const step = Math.max(28, Math.min(360, guide.gridSpacing));
    const tan30 = Math.tan(Math.PI / 6);
    ctx.strokeStyle = guide.color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    // Vertical lines
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    // Positive & negative 30 deg slopes
    const span = width + height * 2;
    const dyStep = step * 1.15;
    for (let offset = -span; offset <= span; offset += dyStep) {
      ctx.moveTo(0, offset);
      ctx.lineTo(width, offset + width * tan30);
      ctx.moveTo(0, offset);
      ctx.lineTo(width, offset - width * tan30);
    }
    ctx.stroke();
  }

  // 1-Point / 2-Point / 3-Point Perspective Guides
  if (guide.type === 'perspective' && guide.perspectiveMode !== 'off') {
    ctx.strokeStyle = '#3B6E96';
    ctx.lineWidth = lw * 1.35;
    ctx.beginPath();
    ctx.moveTo(-width * 0.5, guide.horizonY);
    ctx.lineTo(width * 1.5, guide.horizonY);
    ctx.stroke();

    const drawVP = (vx: number, vy: number, stroke: string, label: string) => {
      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.setLineDash([6 / zoom, 5 / zoom]);
      const count = 16;
      const radius = Math.hypot(width, height) * 1.8;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + Math.cos(ang) * radius, vy + Math.sin(ang) * radius);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      const r = Math.max(7, 10 / zoom);
      ctx.fillStyle = '#FAF8F4';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw * 1.9;
      ctx.beginPath();
      ctx.arc(vx, vy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1B1917';
      ctx.font = `bold ${Math.max(10, Math.round(11 / zoom))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, vx, vy - r - 4 / zoom);
      ctx.restore();
    };

    drawVP(guide.vp1X, guide.horizonY, '#3B6E96', 'VP1');
    if (guide.perspectiveMode === '2-point' || guide.perspectiveMode === '3-point') {
      drawVP(guide.vp2X, guide.horizonY, '#8C6F4D', 'VP2');
    }
    if (guide.perspectiveMode === '3-point') {
      drawVP(guide.vp3X, guide.vp3Y, '#6B4E71', 'VP3');
    }
  }

  // Symmetry Guides (vertical, horizontal, quad, radial)
  if (guide.symmetry !== 'off') {
    const cx = width / 2;
    const cy = height / 2;
    ctx.strokeStyle = '#8C6F4D';
    ctx.lineWidth = lw * 1.3;
    ctx.setLineDash([8 / zoom, 6 / zoom]);

    if (guide.symmetry === 'vertical' || guide.symmetry === 'quad') {
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, height);
      ctx.stroke();
    }
    if (guide.symmetry === 'horizontal' || guide.symmetry === 'quad') {
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(width, cy);
      ctx.stroke();
    }
    if (guide.symmetry === 'radial') {
      const segs = Math.max(4, Math.min(16, Math.round(guide.radialSegments)));
      const rad = Math.hypot(width, height);
      for (let i = 0; i < segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(5, 7 / zoom), 0, Math.PI * 2);
      ctx.fillStyle = '#FAF8F4';
      ctx.fill();
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  ctx.restore();
}

/**
 * Generates symmetry point transforms supporting vertical, horizontal, quad, and radial (N-fold).
 */
export function getExtendedSymmetryPoints(
  x: number,
  y: number,
  guide: DrawingGuideConfig,
  width: number,
  height: number
): Array<{ x: number; y: number }> {
  if (guide.symmetry === 'off') return [{ x, y }];
  const cx = width / 2;
  const cy = height / 2;
  if (guide.symmetry === 'vertical') return [{ x, y }, { x: width - x, y }];
  if (guide.symmetry === 'horizontal') return [{ x, y }, { x, y: height - y }];
  if (guide.symmetry === 'quad') {
    return [
      { x, y },
      { x: width - x, y },
      { x, y: height - y },
      { x: width - x, y: height - y },
    ];
  }
  const segs = Math.max(4, Math.min(16, Math.round(guide.radialSegments)));
  const dx = x - cx;
  const dy = y - cy;
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    out.push({ x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos });
  }
  return out;
}

/**
 * Drawing Assist snap helper: constrains movement toward the active guide axis.
 */
export function snapPointWithDrawingAssist(
  start: { x: number; y: number },
  curr: { x: number; y: number },
  guide: DrawingGuideConfig
): { x: number; y: number } {
  if (!guide.drawingAssist || guide.type === 'none') return curr;
  const dx = curr.x - start.x;
  const dy = curr.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return curr;

  if (guide.type === 'grid2d') {
    return Math.abs(dx) >= Math.abs(dy)
      ? { x: curr.x, y: start.y }
      : { x: start.x, y: curr.y };
  }

  if (guide.type === 'isometric') {
    const angles = [Math.PI / 2, Math.PI / 6, -Math.PI / 6];
    let bestAngle = angles[0];
    let bestProj = -1;
    for (const a of angles) {
      const proj = Math.abs(dx * Math.cos(a) + dy * Math.sin(a));
      if (proj > bestProj) {
        bestProj = proj;
        bestAngle = a;
      }
    }
    const signed = dx * Math.cos(bestAngle) + dy * Math.sin(bestAngle);
    return {
      x: start.x + Math.cos(bestAngle) * signed,
      y: start.y + Math.sin(bestAngle) * signed,
    };
  }

  if (guide.type === 'perspective' && guide.perspectiveMode !== 'off') {
    const vps: Array<{ x: number; y: number }> = [{ x: guide.vp1X, y: guide.horizonY }];
    if (guide.perspectiveMode === '2-point' || guide.perspectiveMode === '3-point') {
      vps.push({ x: guide.vp2X, y: guide.horizonY });
    }
    if (guide.perspectiveMode === '3-point') {
      vps.push({ x: guide.vp3X, y: guide.vp3Y });
    }
    let bestDir = { x: 1, y: 0 };
    let bestAbsDot = -1;
    for (const vp of vps) {
      const vx = vp.x - start.x;
      const vy = vp.y - start.y;
      const vl = Math.hypot(vx, vy);
      if (vl < 1e-3) continue;
      const ux = vx / vl;
      const uy = vy / vl;
      const absDot = Math.abs(dx * ux + dy * uy);
      if (absDot > bestAbsDot) {
        bestAbsDot = absDot;
        bestDir = { x: ux, y: uy };
      }
    }
    // Also allow pure vertical axis in 1-point & 2-point
    if (guide.perspectiveMode !== '3-point') {
      const absVert = Math.abs(dy);
      if (absVert > bestAbsDot) {
        return { x: start.x, y: curr.y };
      }
    }
    const t = dx * bestDir.x + dy * bestDir.y;
    return { x: start.x + bestDir.x * t, y: start.y + bestDir.y * t };
  }

  return curr;
}
