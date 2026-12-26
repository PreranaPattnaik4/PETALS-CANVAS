import { BlendMode, LayerData } from '../../types/studio';

export const BLEND_TO_COMPOSITE: Record<BlendMode, GlobalCompositeOperation> = {
  normal: 'source-over',
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
  'soft-light': 'soft-light',
  'hard-light': 'hard-light',
  darken: 'darken',
  lighten: 'lighten',
  'color-dodge': 'color-dodge',
  'color-burn': 'color-burn',
};

function makeScratch(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Produces a single layer's effective canvas (with optional live stroke preview and optional Layer Mask applied).
 */
function renderEffectiveLayer(
  layer: LayerData,
  layerCanvases: Map<string, HTMLCanvasElement>,
  layerMasks: Map<string, HTMLCanvasElement>,
  docW: number,
  docH: number,
  liveStroke?: { layerId: string; canvas: HTMLCanvasElement }
): HTMLCanvasElement | null {
  const base = layerCanvases.get(layer.id);
  if (!base) return null;

  const hasLive = liveStroke && liveStroke.layerId === layer.id;
  const useMask = Boolean(layer.hasMask && layer.maskEnabled !== false && layerMasks.get(layer.id));

  if (!hasLive && !useMask) {
    return base;
  }

  const scratch = makeScratch(docW, docH);
  const sCtx = scratch.getContext('2d');
  if (!sCtx) return base;

  sCtx.drawImage(base, 0, 0);
  if (hasLive && liveStroke) {
    sCtx.save();
    if (layer.alphaLock) sCtx.globalCompositeOperation = 'source-atop';
    sCtx.drawImage(liveStroke.canvas, 0, 0);
    sCtx.restore();
  }

  if (useMask) {
    const mask = layerMasks.get(layer.id);
    if (mask) {
      sCtx.save();
      sCtx.globalCompositeOperation = 'destination-in';
      sCtx.drawImage(mask, 0, 0);
      sCtx.restore();
    }
  }
  return scratch;
}

/**
 * Renders a flat ordered list of sibling layers onto `targetCtx`, properly honoring
 * consecutive Clipping Masks (`clippingMask: true`) and Layer Masks.
 */
function renderSiblingStack(
  targetCtx: CanvasRenderingContext2D,
  siblings: LayerData[],
  layerCanvases: Map<string, HTMLCanvasElement>,
  layerMasks: Map<string, HTMLCanvasElement>,
  docW: number,
  docH: number,
  destW: number,
  destH: number,
  liveStroke?: { layerId: string; canvas: HTMLCanvasElement }
): void {
  let i = 0;
  while (i < siblings.length) {
    const base = siblings[i];
    if (!base.visible) {
      i++;
      continue;
    }

    // Collect consecutive clipping masks directly above this base layer
    const clipped: LayerData[] = [];
    let j = i + 1;
    while (j < siblings.length && siblings[j].clippingMask && siblings[j].type !== 'group') {
      if (siblings[j].visible) clipped.push(siblings[j]);
      j++;
    }

    const baseCanvas = renderEffectiveLayer(base, layerCanvases, layerMasks, docW, docH, liveStroke);
    if (baseCanvas) {
      if (clipped.length === 0) {
        targetCtx.save();
        targetCtx.globalAlpha = base.opacity;
        targetCtx.globalCompositeOperation = BLEND_TO_COMPOSITE[base.blendMode] ?? 'source-over';
        targetCtx.drawImage(baseCanvas, 0, 0, destW, destH);
        targetCtx.restore();
      } else {
        // Composite base + clipped layers into a scratch canvas using `source-atop`
        const clipScratch = makeScratch(docW, docH);
        const cCtx = clipScratch.getContext('2d');
        if (cCtx) {
          cCtx.drawImage(baseCanvas, 0, 0);
          for (const cl of clipped) {
            const clCanvas = renderEffectiveLayer(cl, layerCanvases, layerMasks, docW, docH, liveStroke);
            if (!clCanvas) continue;
            cCtx.save();
            cCtx.globalAlpha = cl.opacity;
            cCtx.globalCompositeOperation = 'source-atop';
            cCtx.drawImage(clCanvas, 0, 0);
            cCtx.restore();
          }
          targetCtx.save();
          targetCtx.globalAlpha = base.opacity;
          targetCtx.globalCompositeOperation = BLEND_TO_COMPOSITE[base.blendMode] ?? 'source-over';
          targetCtx.drawImage(clipScratch, 0, 0, destW, destH);
          targetCtx.restore();
        }
      }
    }

    i = j;
  }
}

/**
 * Composites all visible layers, respecting Phase 4 Layer Groups, Clipping Masks, and Layer Masks.
 */
export function compositeLayerStack(
  targetCtx: CanvasRenderingContext2D,
  layers: LayerData[],
  layerCanvases: Map<string, HTMLCanvasElement>,
  layerMasks: Map<string, HTMLCanvasElement>,
  docW: number,
  docH: number,
  destW: number,
  destH: number,
  liveStroke?: { layerId: string; canvas: HTMLCanvasElement }
): void {
  const groupIds = new Set(layers.filter((l) => l.type === 'group').map((l) => l.id));

  // Walk in bottom-to-top order. Children render inside their group's scratch canvas.
  const renderedGroups = new Set<string>();
  const topLevelBuffer: LayerData[] = [];

  const flushTopLevel = () => {
    if (topLevelBuffer.length === 0) return;
    renderSiblingStack(targetCtx, topLevelBuffer, layerCanvases, layerMasks, docW, docH, destW, destH, liveStroke);
    topLevelBuffer.length = 0;
  };

  for (const layer of layers) {
    if (layer.type === 'group') {
      flushTopLevel();
      if (!layer.visible || renderedGroups.has(layer.id)) continue;
      renderedGroups.add(layer.id);

      const children = layers.filter((c) => c.parentId === layer.id && c.type !== 'group');
      if (children.length === 0) continue;

      const groupScratch = makeScratch(docW, docH);
      const gCtx = groupScratch.getContext('2d');
      if (gCtx) {
        renderSiblingStack(gCtx, children, layerCanvases, layerMasks, docW, docH, docW, docH, liveStroke);
        targetCtx.save();
        targetCtx.globalAlpha = layer.opacity;
        targetCtx.globalCompositeOperation = BLEND_TO_COMPOSITE[layer.blendMode] ?? 'source-over';
        targetCtx.drawImage(groupScratch, 0, 0, destW, destH);
        targetCtx.restore();
      }
    } else if (layer.parentId && groupIds.has(layer.parentId)) {
      // Skip here — rendered as part of its parent group
      continue;
    } else {
      topLevelBuffer.push(layer);
    }
  }
  flushTopLevel();
}
