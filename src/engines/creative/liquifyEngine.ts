import { LiquifyMode } from '../../types/creative';

function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  out: Uint8ClampedArray,
  outIdx: number
): void {
  const cx = Math.max(0, Math.min(w - 1, x));
  const cy = Math.max(0, Math.min(h - 1, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;

  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;

  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;

  out[outIdx] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
  out[outIdx + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
  out[outIdx + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
  out[outIdx + 3] = src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11;
}

/**
 * Applies a single local Liquify/Warp brush dab onto `workCanvas`, using `baseData`
 * for the Reconstruct brush. Operates strictly inside the dab's bounding box for fast performance.
 */
export function applyLiquifyDab(
  workCanvas: HTMLCanvasElement,
  baseData: Uint8ClampedArray,
  mode: LiquifyMode,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  radius: number,
  strength: number
): void {
  const ctx = workCanvas.getContext('2d');
  if (!ctx) return;
  const w = workCanvas.width;
  const h = workCanvas.height;
  const r = Math.max(8, radius);
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  if (bw <= 1 || bh <= 1) return;

  const img = ctx.getImageData(x0, y0, bw, bh);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  const s = Math.max(0.05, Math.min(1, strength));
  const rSq = r * r;

  for (let ly = 0; ly < bh; ly++) {
    const py = y0 + ly;
    const ry = py - cy;
    for (let lx = 0; lx < bw; lx++) {
      const px = x0 + lx;
      const rx = px - cx;
      const dSq = rx * rx + ry * ry;
      if (dSq >= rSq) continue;

      const d = Math.sqrt(dSq);
      const t = 1 - d / r;
      const falloff = t * t * (3 - 2 * t); // smoothstep
      const outIdx = (ly * bw + lx) * 4;

      if (mode === 'reconstruct') {
        const gIdx = (py * w + px) * 4;
        const mix = falloff * s * 0.45;
        dst[outIdx] = src[outIdx] + (baseData[gIdx] - src[outIdx]) * mix;
        dst[outIdx + 1] = src[outIdx + 1] + (baseData[gIdx + 1] - src[outIdx + 1]) * mix;
        dst[outIdx + 2] = src[outIdx + 2] + (baseData[gIdx + 2] - src[outIdx + 2]) * mix;
        dst[outIdx + 3] = src[outIdx + 3] + (baseData[gIdx + 3] - src[outIdx + 3]) * mix;
        continue;
      }

      let sx = lx;
      let sy = ly;

      if (mode === 'push') {
        sx = lx - dx * falloff * s;
        sy = ly - dy * falloff * s;
      } else if (mode === 'pull') {
        sx = lx + dx * falloff * s;
        sy = ly + dy * falloff * s;
      } else if (mode === 'expand') {
        const scale = 1 - falloff * s * 0.14;
        sx = lx + rx * (scale - 1);
        sy = ly + ry * (scale - 1);
      } else if (mode === 'pinch') {
        const scale = 1 + falloff * s * 0.16;
        sx = lx + rx * (scale - 1);
        sy = ly + ry * (scale - 1);
      } else if (mode === 'twirl-cw' || mode === 'twirl-ccw') {
        const dir = mode === 'twirl-cw' ? -1 : 1;
        const ang = dir * falloff * s * 0.18;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const nrx = rx * cos - ry * sin;
        const nry = rx * sin + ry * cos;
        sx = cx - x0 + nrx;
        sy = cy - y0 + nry;
      }

      sampleBilinear(src, bw, bh, sx, sy, dst, outIdx);
    }
  }

  ctx.putImageData(img, x0, y0);
}
