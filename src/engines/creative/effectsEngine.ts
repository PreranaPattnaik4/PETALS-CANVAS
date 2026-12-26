import { EffectParams, EffectType } from '../../types/creative';

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

function buildCurvesLut(points: number[]): Uint8Array {
  const lut = new Uint8Array(256);
  const knots = points.length === 5 ? points : [0, 0.25, 0.5, 0.75, 1];
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    const seg = Math.min(3, Math.floor(x * 4));
    const localT = x * 4 - seg;
    const y0 = knots[seg];
    const y1 = knots[seg + 1];
    const smooth = localT * localT * (3 - 2 * localT);
    const val = y0 + (y1 - y0) * smooth;
    lut[i] = clampByte(Math.round(val * 255));
  }
  return lut;
}

/**
 * Applies any of the 11 Effects Studio filters to `dstCanvas` reading cleanly from `srcCanvas`.
 */
export function renderEffectToCanvas(
  srcCanvas: HTMLCanvasElement,
  dstCanvas: HTMLCanvasElement,
  effect: EffectType,
  params: EffectParams
): void {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  dstCanvas.width = w;
  dstCanvas.height = h;
  const ctx = dstCanvas.getContext('2d');
  const sCtx = srcCanvas.getContext('2d');
  if (!ctx || !sCtx) return;

  ctx.clearRect(0, 0, w, h);

  // Fast native GPU-accelerated CSS filter for Gaussian Blur
  if (effect === 'gaussian-blur') {
    const r = Math.max(0, params.blurRadius);
    ctx.save();
    ctx.filter = r > 0 ? `blur(${r}px)` : 'none';
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.restore();
    return;
  }

  // Bloom: thresholded bright extract + blur + additive screen blend
  if (effect === 'bloom') {
    ctx.drawImage(srcCanvas, 0, 0);
    const glow = document.createElement('canvas');
    glow.width = w;
    glow.height = h;
    const gCtx = glow.getContext('2d');
    if (!gCtx) return;
    const srcImg = sCtx.getImageData(0, 0, w, h);
    const gd = srcImg.data;
    const thresh = params.bloomThreshold;
    for (let i = 0; i < gd.length; i += 4) {
      const lum = gd[i] * 0.299 + gd[i + 1] * 0.587 + gd[i + 2] * 0.114;
      if (lum < thresh || gd[i + 3] < 8) {
        gd[i] = 0;
        gd[i + 1] = 0;
        gd[i + 2] = 0;
      }
    }
    gCtx.putImageData(srcImg, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.max(0, Math.min(1, params.bloomAmount));
    ctx.filter = `blur(${Math.max(4, params.blurRadius * 2)}px)`;
    ctx.drawImage(glow, 0, 0);
    ctx.restore();
    return;
  }

  // Motion Blur: multi-sample directional blend
  if (effect === 'motion-blur') {
    const r = Math.max(0, Math.round(params.blurRadius * 1.6));
    if (r < 1) {
      ctx.drawImage(srcCanvas, 0, 0);
      return;
    }
    const rad = (params.motionAngle * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const samples = 11;
    ctx.save();
    ctx.globalAlpha = 1 / samples;
    for (let i = 0; i < samples; i++) {
      const offset = (i / (samples - 1) - 0.5) * 2 * r;
      ctx.drawImage(srcCanvas, dx * offset, dy * offset);
    }
    ctx.restore();
    return;
  }

  // Perspective / Radial Zoom Blur
  if (effect === 'perspective-blur') {
    const amount = Math.max(0, params.blurRadius) / 280;
    const samples = 9;
    ctx.save();
    ctx.globalAlpha = 1 / samples;
    for (let i = 0; i < samples; i++) {
      const s = 1 + (i / (samples - 1)) * amount;
      const nw = w * s;
      const nh = h * s;
      ctx.drawImage(srcCanvas, (w - nw) / 2, (h - nh) / 2, nw, nh);
    }
    ctx.restore();
    return;
  }

  // Halftone: stylized dot matrix preserving warm paper feel
  if (effect === 'halftone') {
    const srcImg = sCtx.getImageData(0, 0, w, h);
    const d = srcImg.data;
    const cell = Math.max(4, Math.min(24, Math.round(params.halftoneSize)));
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const cx = Math.min(w - 1, x + Math.floor(cell / 2));
        const cy = Math.min(h - 1, y + Math.floor(cell / 2));
        const i = (cy * w + cx) * 4;
        if (d[i + 3] < 16) continue;
        const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
        const radius = Math.max(0.6, (1 - lum * 0.85) * (cell * 0.52));
        ctx.fillStyle = `rgba(${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3] / 255})`;
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  // Pixel-level ImageData processors
  const srcImg = sCtx.getImageData(0, 0, w, h);
  const src = srcImg.data;

  if (effect === 'chromatic-aberration') {
    const out = ctx.createImageData(w, h);
    const dst = out.data;
    const off = Math.round(params.chromaOffset);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const xr = Math.max(0, Math.min(w - 1, x + off));
        const xb = Math.max(0, Math.min(w - 1, x - off));
        dst[idx] = src[(y * w + xr) * 4];
        dst[idx + 1] = src[idx + 1];
        dst[idx + 2] = src[(y * w + xb) * 4 + 2];
        dst[idx + 3] = src[idx + 3];
      }
    }
    ctx.putImageData(out, 0, 0);
    return;
  }

  if (effect === 'hsb') {
    const hueShift = params.hue / 360;
    const satShift = params.saturation / 100;
    const briShift = params.brightness / 100;
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] === 0) continue;
      let [hh, ss, ll] = rgbToHsl(src[i], src[i + 1], src[i + 2]);
      hh = (hh + hueShift + 1) % 1;
      ss = Math.max(0, Math.min(1, ss + satShift));
      ll = Math.max(0, Math.min(1, ll + briShift * 0.5));
      const [rr, gg, bb] = hslToRgb(hh, ss, ll);
      src[i] = rr;
      src[i + 1] = gg;
      src[i + 2] = bb;
    }
    ctx.putImageData(srcImg, 0, 0);
    return;
  }

  if (effect === 'color-balance') {
    const dr = params.cbRedCyan * 0.9;
    const dg = params.cbGreenMagenta * 0.9;
    const db = params.cbBlueYellow * 0.9;
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] === 0) continue;
      src[i] = clampByte(src[i] + dr);
      src[i + 1] = clampByte(src[i + 1] + dg);
      src[i + 2] = clampByte(src[i + 2] + db);
    }
    ctx.putImageData(srcImg, 0, 0);
    return;
  }

  if (effect === 'curves') {
    const lut = buildCurvesLut(params.curvesPoints);
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] === 0) continue;
      src[i] = lut[src[i]];
      src[i + 1] = lut[src[i + 1]];
      src[i + 2] = lut[src[i + 2]];
    }
    ctx.putImageData(srcImg, 0, 0);
    return;
  }

  if (effect === 'gradient-map') {
    const [r0, g0, b0] = hexToRgb(params.gradStart);
    const [r1, g1, b1] = hexToRgb(params.gradEnd);
    const mix = Math.max(0, Math.min(1, params.gradMix));
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] === 0) continue;
      const t = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
      const gr = r0 + (r1 - r0) * t;
      const gg = g0 + (g1 - g0) * t;
      const gb = b0 + (b1 - b0) * t;
      src[i] = clampByte(src[i] * (1 - mix) + gr * mix);
      src[i + 1] = clampByte(src[i + 1] * (1 - mix) + gg * mix);
      src[i + 2] = clampByte(src[i + 2] * (1 - mix) + gb * mix);
    }
    ctx.putImageData(srcImg, 0, 0);
    return;
  }

  if (effect === 'noise') {
    const amt = Math.max(0, Math.min(1, params.noiseAmount)) * 110;
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] === 0) continue;
      if (params.noiseMono) {
        const n = (Math.random() - 0.5) * amt;
        src[i] = clampByte(src[i] + n);
        src[i + 1] = clampByte(src[i + 1] + n);
        src[i + 2] = clampByte(src[i + 2] + n);
      } else {
        src[i] = clampByte(src[i] + (Math.random() - 0.5) * amt);
        src[i + 1] = clampByte(src[i + 1] + (Math.random() - 0.5) * amt);
        src[i + 2] = clampByte(src[i + 2] + (Math.random() - 0.5) * amt);
      }
    }
    ctx.putImageData(srcImg, 0, 0);
  }
}
