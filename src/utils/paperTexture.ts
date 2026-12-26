import { PaperSettings, PaperSurfaceId } from '../types/studio';

export interface PaperSurfaceSpec {
  id: PaperSurfaceId;
  name: string;
  description: string;
  defaultColor: string;
  defaultGrain: number;
  defaultRoughness: number;
  fiberAngle: number;     // directional bias
  ridgeFreq: number;      // frequency of horizontal/vertical weave
  clusterScale: number;   // macro dimple scale
  fineNoise: number;      // micro grit
  weaveStrength: number;  // linen/canvas woven grid
}

export const PAPER_SURFACES: PaperSurfaceSpec[] = [
  {
    id: 'cold-pressed',
    name: 'Cold-Pressed Watercolor',
    description: 'Balanced dimpled tooth ideal for graphite, washes, and layered studies.',
    defaultColor: '#F7F3EB',
    defaultGrain: 0.58,
    defaultRoughness: 0.52,
    fiberAngle: 0.15,
    ridgeFreq: 18,
    clusterScale: 24,
    fineNoise: 0.35,
    weaveStrength: 0.08,
  },
  {
    id: 'hot-pressed',
    name: 'Hot-Pressed Watercolor',
    description: 'Silky pressed sheet suited for crisp linework and fine tonal gradients.',
    defaultColor: '#FAF8F4',
    defaultGrain: 0.25,
    defaultRoughness: 0.22,
    fiberAngle: 0,
    ridgeFreq: 32,
    clusterScale: 38,
    fineNoise: 0.22,
    weaveStrength: 0.02,
  },
  {
    id: 'rough-watercolor',
    name: 'Rough Watercolor',
    description: 'Pronounced hills and valleys that break strokes with authentic tooth.',
    defaultColor: '#F3ECE0',
    defaultGrain: 0.85,
    defaultRoughness: 0.82,
    fiberAngle: 0.3,
    ridgeFreq: 11,
    clusterScale: 14,
    fineNoise: 0.45,
    weaveStrength: 0.12,
  },
  {
    id: 'smooth-sketch',
    name: 'Smooth Sketch Paper',
    description: 'Clean studio bristol with subtle fine-grain friction for HB and mechanical leads.',
    defaultColor: '#FBF9F5',
    defaultGrain: 0.32,
    defaultRoughness: 0.28,
    fiberAngle: 0.08,
    ridgeFreq: 28,
    clusterScale: 30,
    fineNoise: 0.3,
    weaveStrength: 0.03,
  },
  {
    id: 'cotton-drawing',
    name: 'Cotton Drawing Paper',
    description: 'Soft organic rag fiber texture with warm velvety tooth.',
    defaultColor: '#F5EFE4',
    defaultGrain: 0.52,
    defaultRoughness: 0.48,
    fiberAngle: 0.4,
    ridgeFreq: 20,
    clusterScale: 20,
    fineNoise: 0.4,
    weaveStrength: 0.06,
  },
  {
    id: 'charcoal-paper',
    name: 'Charcoal Paper',
    description: 'Classic laid-line ribbing that catches dry graphite and charcoal dust.',
    defaultColor: '#EFE9DE',
    defaultGrain: 0.72,
    defaultRoughness: 0.68,
    fiberAngle: 0,
    ridgeFreq: 36,
    clusterScale: 22,
    fineNoise: 0.38,
    weaveStrength: 0.42,
  },
  {
    id: 'pastel-paper',
    name: 'Pastel Paper',
    description: 'Honeycomb-like sanded grit for rich pigment pickup and layering.',
    defaultColor: '#EAE4D8',
    defaultGrain: 0.78,
    defaultRoughness: 0.74,
    fiberAngle: 0.2,
    ridgeFreq: 26,
    clusterScale: 16,
    fineNoise: 0.62,
    weaveStrength: 0.22,
  },
  {
    id: 'canvas',
    name: 'Canvas',
    description: 'Woven cotton duck grain for expressive broad shading and dry-brush marks.',
    defaultColor: '#F1ECE2',
    defaultGrain: 0.68,
    defaultRoughness: 0.65,
    fiberAngle: 0,
    ridgeFreq: 28,
    clusterScale: 18,
    fineNoise: 0.25,
    weaveStrength: 0.72,
  },
  {
    id: 'linen-canvas',
    name: 'Linen Canvas',
    description: 'Fine tight Belgian weave with subtle organic slubs.',
    defaultColor: '#ECE5D8',
    defaultGrain: 0.56,
    defaultRoughness: 0.58,
    fiberAngle: 0,
    ridgeFreq: 42,
    clusterScale: 20,
    fineNoise: 0.28,
    weaveStrength: 0.58,
  },
  {
    id: 'handmade-paper',
    name: 'Handmade Paper',
    description: 'Organic deckle-inspired fibers with irregular flecks and natural warmth.',
    defaultColor: '#F0E8D9',
    defaultGrain: 0.76,
    defaultRoughness: 0.78,
    fiberAngle: 0.7,
    ridgeFreq: 14,
    clusterScale: 16,
    fineNoise: 0.5,
    weaveStrength: 0.14,
  },
];

export const PAPER_MAP: Record<PaperSurfaceId, PaperSurfaceSpec> = PAPER_SURFACES.reduce(
  (acc, spec) => {
    acc[spec.id] = spec;
    return acc;
  },
  {} as Record<PaperSurfaceId, PaperSurfaceSpec>
);

const TOOTH_SIZE = 256;

// Deterministic fast hash for seamless tileable noise
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileableValueNoise(x: number, y: number, period: number, seed: number): number {
  const gx = x * period;
  const gy = y * period;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % period) + period) % period;
  const y0 = ((iy % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x1, y0, seed);
  const v01 = hash2(x0, y1, seed);
  const v11 = hash2(x1, y1, seed);

  const a = v00 + (v10 - v00) * ux;
  const b = v01 + (v11 - v01) * ux;
  return a + (b - a) * uy;
}

const heightmapCache = new Map<PaperSurfaceId, Float32Array>();
const tileCanvasCache = new Map<string, HTMLCanvasElement>();

/**
 * Returns a seamless 256x256 heightmap (values in [0, 1], where higher = raised tooth peak).
 */
export function getPaperHeightmap(surface: PaperSurfaceId): Float32Array {
  const cached = heightmapCache.get(surface);
  if (cached) return cached;

  const spec = PAPER_MAP[surface] ?? PAPER_MAP['cold-pressed'];
  const map = new Float32Array(TOOTH_SIZE * TOOTH_SIZE);
  const seed = surface.split('').reduce((a, c) => a + c.charCodeAt(0) * 17, 13);

  for (let y = 0; y < TOOTH_SIZE; y++) {
    const ny = y / TOOTH_SIZE;
    for (let x = 0; x < TOOTH_SIZE; x++) {
      const nx = x / TOOTH_SIZE;

      // Multi-octave seamless tooth
      const n1 = tileableValueNoise(nx, ny, Math.max(4, Math.round(spec.clusterScale * 0.5)), seed);
      const n2 = tileableValueNoise(nx, ny, Math.max(8, Math.round(spec.clusterScale)), seed + 7);
      const n3 = tileableValueNoise(nx, ny, 48, seed + 19);
      const grit = hash2(x, y, seed + 37);

      let value = n1 * 0.42 + n2 * 0.34 + n3 * 0.24;
      value = value * (1 - spec.fineNoise * 0.35) + grit * (spec.fineNoise * 0.35);

      // Laid lines or woven canvas texture
      if (spec.weaveStrength > 0) {
        if (surface === 'charcoal-paper') {
          const laid = 0.5 + 0.5 * Math.sin(ny * Math.PI * 2 * spec.ridgeFreq);
          const chain = Math.pow(0.5 + 0.5 * Math.sin(nx * Math.PI * 2 * 6), 8);
          value = value * (1 - spec.weaveStrength * 0.65) + (laid * 0.78 + chain * 0.22) * (spec.weaveStrength * 0.65);
        } else {
          const warp = 0.5 + 0.5 * Math.sin(nx * Math.PI * 2 * spec.ridgeFreq);
          const weft = 0.5 + 0.5 * Math.sin(ny * Math.PI * 2 * spec.ridgeFreq);
          const checker = (Math.sin(nx * Math.PI * spec.ridgeFreq) * Math.sin(ny * Math.PI * spec.ridgeFreq)) > 0;
          const weave = checker ? warp * 0.7 + weft * 0.3 : weft * 0.7 + warp * 0.3;
          value = value * (1 - spec.weaveStrength * 0.6) + weave * (spec.weaveStrength * 0.6);
        }
      }

      map[y * TOOTH_SIZE + x] = Math.max(0, Math.min(1, value));
    }
  }

  heightmapCache.set(surface, map);
  return map;
}

/**
 * Samples the world-locked paper tooth at canvas coordinate (cx, cy).
 */
export function samplePaperTooth(
  heightmap: Float32Array,
  cx: number,
  cy: number,
  scale = 1
): number {
  const s = Math.max(0.25, scale);
  const px = ((Math.floor(cx / s) % TOOTH_SIZE) + TOOTH_SIZE) % TOOTH_SIZE;
  const py = ((Math.floor(cy / s) % TOOTH_SIZE) + TOOTH_SIZE) % TOOTH_SIZE;
  return heightmap[py * TOOTH_SIZE + px];
}

/**
 * Creates a tileable RGBA texture canvas for rendering the visible paper background.
 */
export function getPaperOverlayTile(settings: PaperSettings): HTMLCanvasElement {
  const key = `${settings.surface}_${Math.round(settings.grainIntensity * 20)}_${Math.round(settings.roughness * 20)}`;
  const cached = tileCanvasCache.get(key);
  if (cached) return cached;

  const heightmap = getPaperHeightmap(settings.surface);
  const canvas = document.createElement('canvas');
  canvas.width = TOOTH_SIZE;
  canvas.height = TOOTH_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(TOOTH_SIZE, TOOTH_SIZE);
  const d = img.data;
  const strength = settings.grainIntensity * (0.4 + settings.roughness * 0.6);

  for (let y = 0; y < TOOTH_SIZE; y++) {
    for (let x = 0; x < TOOTH_SIZE; x++) {
      const idx = y * TOOTH_SIZE + x;
      const h = heightmap[idx];
      // Simulate subtle directional top-left studio lighting across paper tooth
      const hRight = heightmap[y * TOOTH_SIZE + ((x + 1) % TOOTH_SIZE)];
      const hDown = heightmap[((y + 1) % TOOTH_SIZE) * TOOTH_SIZE + x];
      const slope = (h - hRight) * 0.6 + (h - hDown) * 0.6;
      const shade = 255 - Math.max(0, Math.min(255, (1 - h) * 34 * strength - slope * 95 * strength));
      // Warm fiber flecks on handmade/cotton paper
      const fleck =
        (settings.surface === 'handmade-paper' || settings.surface === 'cotton-drawing') &&
        hash2(x, y, 911) > 0.9965
          ? 38 * strength
          : 0;

      const p = idx * 4;
      d[p] = Math.max(0, shade - fleck * 0.5);
      d[p + 1] = Math.max(0, shade - fleck * 0.85);
      d[p + 2] = Math.max(0, shade - fleck * 1.25 - 2 * strength);
      d[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (tileCanvasCache.size > 24) {
    const firstKey = tileCanvasCache.keys().next().value;
    if (firstKey) tileCanvasCache.delete(firstKey);
  }
  tileCanvasCache.set(key, canvas);
  return canvas;
}

export function getPaperSizeExportCanvas(
  width: number,
  height: number,
  paper: PaperSettings
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  if (!paper.transparent) {
    ctx.fillStyle = paper.color;
    ctx.fillRect(0, 0, width, height);
    if (paper.visible && paper.grainIntensity > 0.01) {
      const tile = getPaperOverlayTile(paper);
      const pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        if (typeof DOMMatrix !== 'undefined' && pattern.setTransform) {
          pattern.setTransform(new DOMMatrix().scale(paper.scale, paper.scale));
        }
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = Math.min(1, paper.grainIntensity * 0.85 + 0.15);
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }
  return c;
}
