import { ColorDropSettings } from '../../types/creative';
import { SelectionRegion } from '../../types/studio';
import { traceSelectionPath } from '../../features/canvas/selectionUtils';

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function colorDistSq(
  data: Uint8ClampedArray,
  idx: number,
  tr: number,
  tg: number,
  tb: number,
  ta: number
): number {
  const dr = data[idx] - tr;
  const dg = data[idx + 1] - tg;
  const db = data[idx + 2] - tb;
  const da = data[idx + 3] - ta;
  return dr * dr + dg * dg + db * db + da * da;
}

/**
 * ColorDrop flood fill engine supporting:
 * - Adjustable threshold (0..100)
 * - Gap closing barrier dilation (0..3 px)
 * - Contiguous and Global fill modes
 * - Reference-layer sampling
 * - Selection-clipped recoloring
 */
export function applyColorDropFill(
  targetCanvas: HTMLCanvasElement,
  sampleCanvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  fillHex: string,
  settings: ColorDropSettings,
  selection: SelectionRegion | null
): number {
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));

  const tCtx = targetCanvas.getContext('2d');
  const sCtx = sampleCanvas.getContext('2d');
  if (!tCtx || !sCtx) return 0;

  const sampleImg = sCtx.getImageData(0, 0, w, h);
  const sData = sampleImg.data;
  const targetImg = tCtx.getImageData(0, 0, w, h);
  const tData = targetImg.data;

  const [fr, fg, fb, fa] = hexToRgba(fillHex);
  const seedIdx = (sy * w + sx) * 4;
  const tr = sData[seedIdx];
  const tg = sData[seedIdx + 1];
  const tb = sData[seedIdx + 2];
  const ta = sData[seedIdx + 3];

  // Max Euclidean distance in 4D RGBA space is 510
  const maxDist = (Math.max(0, Math.min(100, settings.threshold)) / 100) * 510;
  const maxDistSq = maxDist * maxDist + 4;

  // Build optional selection mask
  let selMask: Uint8Array | null = null;
  if (selection) {
    const mc = document.createElement('canvas');
    mc.width = w;
    mc.height = h;
    const mCtx = mc.getContext('2d');
    if (mCtx) {
      traceSelectionPath(mCtx, selection);
      mCtx.fillStyle = '#FFFFFF';
      mCtx.fill();
      const md = mCtx.getImageData(0, 0, w, h).data;
      selMask = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        selMask[i] = md[i * 4 + 3] > 127 ? 1 : 0;
      }
    }
  }

  // Compute match mask on sample layer
  const matches = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    matches[i] = colorDistSq(sData, i * 4, tr, tg, tb, ta) <= maxDistSq ? 1 : 0;
  }

  // Optional gap closing: shrink fillable area slightly around non-matching line barriers
  let barrier = matches;
  if (settings.gapClosing > 0 && settings.contiguous) {
    const r = Math.min(3, Math.round(settings.gapClosing));
    const shrunk = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (!matches[p]) continue;
        let ok = true;
        for (let dy = -r; dy <= r && ok; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            if (dx * dx + dy * dy <= r * r && !matches[ny * w + nx]) {
              ok = false;
              break;
            }
          }
        }
        if (ok) shrunk[p] = 1;
      }
    }
    if (shrunk[sy * w + sx]) barrier = shrunk;
  }

  let filledCount = 0;

  if (!settings.contiguous) {
    // Global color fill across entire layer / selection
    for (let i = 0; i < w * h; i++) {
      if (matches[i] && (!selMask || selMask[i])) {
        const p = i * 4;
        tData[p] = fr;
        tData[p + 1] = fg;
        tData[p + 2] = fb;
        tData[p + 3] = fa;
        filledCount++;
      }
    }
  } else {
    // Iterative fast scanline-ish BFS flood fill
    const visited = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    let top = 0;
    const seedPos = sy * w + sx;
    if (!barrier[seedPos]) return 0;
    stack[top++] = seedPos;
    visited[seedPos] = 1;

    while (top > 0) {
      const pos = stack[--top];
      const x = pos % w;
      const y = (pos - x) / w;

      if (!selMask || selMask[pos]) {
        const p = pos * 4;
        tData[p] = fr;
        tData[p + 1] = fg;
        tData[p + 2] = fb;
        tData[p + 3] = fa;
        filledCount++;
      }

      if (x > 0) {
        const n = pos - 1;
        if (!visited[n] && barrier[n]) {
          visited[n] = 1;
          stack[top++] = n;
        }
      }
      if (x < w - 1) {
        const n = pos + 1;
        if (!visited[n] && barrier[n]) {
          visited[n] = 1;
          stack[top++] = n;
        }
      }
      if (y > 0) {
        const n = pos - w;
        if (!visited[n] && barrier[n]) {
          visited[n] = 1;
          stack[top++] = n;
        }
      }
      if (y < h - 1) {
        const n = pos + w;
        if (!visited[n] && barrier[n]) {
          visited[n] = 1;
          stack[top++] = n;
        }
      }
    }
  }

  // Slight anti-gap fringe expansion if gapClosing was used
  if (settings.gapClosing > 0 && settings.contiguous && barrier !== matches) {
    const tCopy = new Uint8ClampedArray(tData);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const pos = y * w + x;
        if (!matches[pos] || (selMask && !selMask[pos])) continue;
        const p = pos * 4;
        if (tCopy[p] === fr && tCopy[p + 1] === fg && tCopy[p + 2] === fb && tCopy[p + 3] === fa) continue;
        // Fill immediate edge neighbor touching filled pixels
        const neighbors = [pos - 1, pos + 1, pos - w, pos + w];
        for (const n of neighbors) {
          const np = n * 4;
          if (tCopy[np] === fr && tCopy[np + 1] === fg && tCopy[np + 2] === fb && tCopy[np + 3] === fa) {
            tData[p] = fr;
            tData[p + 1] = fg;
            tData[p + 2] = fb;
            tData[p + 3] = fa;
            filledCount++;
            break;
          }
        }
      }
    }
  }

  tCtx.putImageData(targetImg, 0, 0);
  return filledCount;
}
