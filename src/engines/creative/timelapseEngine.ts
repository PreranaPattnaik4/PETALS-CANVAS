import { TimelapseOp, TimelapseQuality } from '../../types/creative';

/**
 * Replays recorded drawing operations [0 .. upToIndex] onto the provided canvas.
 */
export function renderTimelapseFrame(
  ctx: CanvasRenderingContext2D,
  ops: TimelapseOp[],
  upToIndex: number,
  docWidth: number,
  docHeight: number,
  paperColor: string
): void {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const sx = cw / Math.max(1, docWidth);
  const sy = ch / Math.max(1, docHeight);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = paperColor;
  ctx.fillRect(0, 0, cw, ch);

  const count = Math.min(ops.length, Math.max(0, upToIndex));
  for (let i = 0; i < count; i++) {
    const op = ops[i];
    if (op.kind === 'layer-clear') {
      ctx.fillStyle = paperColor;
      ctx.fillRect(0, 0, cw, ch);
      continue;
    }
    if (op.kind === 'fill') {
      ctx.save();
      ctx.fillStyle = op.color;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(op.x * sx, op.y * sy, Math.max(12, cw * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (op.kind === 'stroke' && op.points.length > 0) {
      ctx.save();
      ctx.strokeStyle = op.isEraser ? paperColor : op.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = Math.max(0.08, Math.min(1, op.opacity));
      if (op.points.length === 1) {
        const pt = op.points[0];
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.arc(pt.x * sx, pt.y * sy, Math.max(1, (op.size * pt.p * sx) / 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let j = 1; j < op.points.length; j++) {
          const a = op.points[j - 1];
          const b = op.points[j];
          ctx.lineWidth = Math.max(1, op.size * ((a.p + b.p) / 2) * sx);
          ctx.beginPath();
          ctx.moveTo(a.x * sx, a.y * sy);
          ctx.lineTo(b.x * sx, b.y * sy);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

export function getTimelapseDimensions(
  docWidth: number,
  docHeight: number,
  quality: TimelapseQuality
): { width: number; height: number } {
  const maxEdge = quality === 'draft' ? 480 : quality === 'high' ? 1280 : 800;
  const aspect = docWidth / Math.max(1, docHeight);
  if (aspect >= 1) {
    return { width: maxEdge, height: Math.max(120, Math.round(maxEdge / aspect)) };
  }
  return { width: Math.max(120, Math.round(maxEdge * aspect)), height: maxEdge };
}

/**
 * Exports a recorded sequence using the browser's MediaRecorder API.
 * Uses MP4 when supported by the browser, otherwise falls back transparently to WebM.
 */
export async function exportTimelapseVideo(
  ops: TimelapseOp[],
  docWidth: number,
  docHeight: number,
  paperColor: string,
  quality: TimelapseQuality,
  fps = 30
): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mime: string }> {
  const dims = getTimelapseDimensions(docWidth, docHeight, quality);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const candidates: Array<{ mime: string; ext: 'mp4' | 'webm' }> = [
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  const chosen =
    candidates.find((c) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) ??
    candidates[candidates.length - 1];

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: MediaRecorder.isTypeSupported(chosen.mime) ? chosen.mime : undefined,
    videoBitsPerSecond: quality === 'high' ? 4_000_000 : quality === 'draft' ? 800_000 : 2_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: chosen.mime }));
    recorder.onerror = () => reject(new Error('MediaRecorder failed'));
  });

  recorder.start();
  const totalFrames = Math.max(1, ops.length);
  const stepMs = Math.max(16, Math.min(80, Math.round(3500 / totalFrames)));

  for (let i = 1; i <= totalFrames; i++) {
    renderTimelapseFrame(ctx, ops, i, docWidth, docHeight, paperColor);
    await new Promise((r) => window.setTimeout(r, stepMs));
  }
  await new Promise((r) => window.setTimeout(r, 400));
  recorder.stop();
  const blob = await done;
  return { blob, ext: chosen.ext, mime: chosen.mime };
}

/**
 * Downsamples a sequence of Timelapse frames into a downloadable animated WebP/APNG or GIF89a?
 * Implements a clean self-contained uncompressed GIF89a encoder (valid animated GIF playable everywhere!).
 */
function quantize256(rgba: Uint8ClampedArray): { palette: Uint8Array; indices: Uint8Array } {
  // Fast 3-3-2 uniform RGB palette (256 colors) — zero dependencies, deterministic
  const palette = new Uint8Array(256 * 3);
  for (let r = 0; r < 8; r++) {
    for (let g = 0; g < 8; g++) {
      for (let b = 0; b < 4; b++) {
        const idx = (r << 5) | (g << 2) | b;
        palette[idx * 3] = Math.round((r / 7) * 255);
        palette[idx * 3 + 1] = Math.round((g / 7) * 255);
        palette[idx * 3 + 2] = Math.round((b / 3) * 255);
      }
    }
  }
  const pxCount = rgba.length / 4;
  const indices = new Uint8Array(pxCount);
  for (let i = 0; i < pxCount; i++) {
    const p = i * 4;
    const r3 = rgba[p] >> 5;
    const g3 = rgba[p + 1] >> 5;
    const b2 = rgba[p + 2] >> 6;
    indices[i] = (r3 << 5) | (g3 << 2) | b2;
  }
  return { palette, indices };
}

function lzwUncompressedEncode(indices: Uint8Array, minCodeSize = 8): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const codeSize = minCodeSize + 1; // 9 bits
  const out: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const writeCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  writeCode(clearCode);
  for (let i = 0; i < indices.length; i++) {
    if (i > 0 && i % 250 === 0) writeCode(clearCode);
    writeCode(indices[i]);
  }
  writeCode(eoiCode);
  if (bitCount > 0) out.push(bitBuf & 0xff);
  return out;
}

export async function exportTimelapseGif(
  ops: TimelapseOp[],
  docWidth: number,
  docHeight: number,
  paperColor: string
): Promise<Blob> {
  const maxW = 320;
  const aspect = docWidth / Math.max(1, docHeight);
  const w = aspect >= 1 ? maxW : Math.max(80, Math.round(maxW * aspect));
  const h = aspect >= 1 ? Math.max(80, Math.round(maxW / aspect)) : maxW;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const bytes: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const push16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Build global 3-3-2 palette
  const dummy = new Uint8ClampedArray(4);
  const { palette } = quantize256(dummy);

  // Header + Logical Screen Descriptor
  pushStr('GIF89a');
  push16(w);
  push16(h);
  bytes.push(0xf7, 0, 0); // Global Color Table, 8-bit, 256 colors
  for (let i = 0; i < palette.length; i++) bytes.push(palette[i]);

  // NETSCAPE2.0 looping extension
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  // Sample up to 24 evenly spaced frames
  const frameCount = Math.min(24, Math.max(2, ops.length));
  for (let f = 0; f < frameCount; f++) {
    const upTo = Math.round(((f + 1) / frameCount) * ops.length);
    renderTimelapseFrame(ctx, ops, upTo, docWidth, docHeight, paperColor);
    const img = ctx.getImageData(0, 0, w, h);
    const { indices } = quantize256(img.data);

    // Graphic Control Extension (120ms per frame)
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    push16(12);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    push16(0);
    push16(0);
    push16(w);
    push16(h);
    bytes.push(0x00);

    // LZW Minimum Code Size + Sub-blocks
    bytes.push(0x08);
    const lzw = lzwUncompressedEncode(indices, 8);
    for (let i = 0; i < lzw.length; i += 255) {
      const chunkLen = Math.min(255, lzw.length - i);
      bytes.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) bytes.push(lzw[i + j]);
    }
    bytes.push(0x00);
  }

  bytes.push(0x3b); // Trailer
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
