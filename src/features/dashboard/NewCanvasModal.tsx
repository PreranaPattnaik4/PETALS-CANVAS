import React, { useMemo, useState } from 'react';
import { X, Check } from 'lucide-react';
import { CanvasDocument, PaperSurfaceId } from '../../types/studio';
import { PAPER_MAP, PAPER_SURFACES } from '../../utils/paperTexture';

interface NewCanvasModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (doc: CanvasDocument) => void;
  defaultPaperSurface?: PaperSurfaceId;
  defaultPaperColor?: string;
}

type Orientation = 'square' | 'portrait' | 'landscape';

interface PresetOption {
  id: string;
  label: string;
  width: number;
  height: number;
  dpi: number;
  detail: string;
}

const PRESETS: PresetOption[] = [
  { id: 'sq-2048', label: 'Square 2048', width: 2048, height: 2048, dpi: 300, detail: '2048 × 2048 px' },
  { id: 'port-2048', label: 'Portrait Tall', width: 2048, height: 3072, dpi: 300, detail: '2048 × 3072 px' },
  { id: 'land-3072', label: 'Landscape Wide', width: 3072, height: 2048, dpi: 300, detail: '3072 × 2048 px' },
  { id: 'a4-port', label: 'A4 Portrait', width: 2480, height: 3508, dpi: 300, detail: '210 × 297 mm' },
  { id: 'a4-land', label: 'A4 Landscape', width: 3508, height: 2480, dpi: 300, detail: '297 × 210 mm' },
  { id: 'custom', label: 'Custom', width: 1600, height: 1200, dpi: 150, detail: 'Any dimensions' },
];

const PAPER_SWATCHES = ['#FAF8F4', '#F7F3EB', '#F0E9DC', '#E6DEC8', '#DDD8D0', '#232326'];

export const NewCanvasModal: React.FC<NewCanvasModalProps> = ({
  open,
  onClose,
  onCreate,
  defaultPaperSurface = 'cold-pressed',
  defaultPaperColor = '#F7F3EB',
}) => {
  const [name, setName] = useState('Untitled Study');
  const [presetId, setPresetId] = useState('sq-2048');
  const [width, setWidth] = useState(2048);
  const [height, setHeight] = useState(2048);
  const [dpi, setDpi] = useState(300);
  const [transparent, setTransparent] = useState(false);
  const [surface, setSurface] = useState<PaperSurfaceId>(defaultPaperSurface);
  const [paperColor, setPaperColor] = useState(defaultPaperColor);

  const orientation: Orientation = useMemo(() => {
    if (width === height) return 'square';
    return width < height ? 'portrait' : 'landscape';
  }, [width, height]);

  if (!open) return null;

  const applyPreset = (p: PresetOption) => {
    setPresetId(p.id);
    if (p.id !== 'custom') {
      setWidth(p.width);
      setHeight(p.height);
      setDpi(p.dpi);
    }
  };

  const setOrientation = (target: Orientation) => {
    if (target === 'square') {
      const side = Math.min(width, height);
      setWidth(side);
      setHeight(side);
    } else if (target === 'portrait' && width >= height) {
      if (width === height) {
        setHeight(Math.min(4096, Math.round(width * 1.4)));
      } else {
        setWidth(height);
        setHeight(width);
      }
    } else if (target === 'landscape' && height >= width) {
      if (width === height) {
        setWidth(Math.min(4096, Math.round(height * 1.4)));
      } else {
        setWidth(height);
        setHeight(width);
      }
    }
    setPresetId('custom');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const safeW = Math.max(256, Math.min(4096, Math.round(width) || 2048));
    const safeH = Math.max(256, Math.min(4096, Math.round(height) || 2048));
    const safeDpi = Math.max(72, Math.min(600, Math.round(dpi) || 300));
    const spec = PAPER_MAP[surface];
    const now = Date.now();
    const layerId = `layer_${now}_1`;

    const doc: CanvasDocument = {
      id: `proj_${now}_${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim() || 'Untitled Study',
      width: safeW,
      height: safeH,
      dpi: safeDpi,
      paper: {
        surface,
        color: paperColor,
        transparent,
        grainIntensity: spec.defaultGrain,
        roughness: spec.defaultRoughness,
        scale: 1,
        visible: !transparent,
      },
      layers: [
        {
          id: layerId,
          name: 'Layer 1',
          visible: true,
          opacity: 1,
          blendMode: 'normal',
          alphaLock: false,
          locked: false,
        },
      ],
      activeLayerId: layerId,
      foregroundColor: '#2B2927',
      backgroundColor: paperColor,
      createdAt: now,
      updatedAt: now,
    };
    onCreate(doc);
  };

  const aspectPreviewW = width >= height ? 100 : Math.max(36, Math.round((width / height) * 100));
  const aspectPreviewH = height >= width ? 100 : Math.max(36, Math.round((height / width) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-canvas-title"
    >
      <form
        onSubmit={handleCreate}
        className="w-full max-w-2xl rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D6]">
          <div>
            <h2 id="new-canvas-title" className="font-display text-3xl font-semibold text-[#1B1917] tracking-tight">
              Create New Canvas
            </h2>
            <p className="text-xs text-[#6B655C] mt-0.5">
              Choose paper dimensions, orientation, and traditional surface texture.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[46px] min-h-[46px] flex items-center justify-center rounded-xl text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[72vh] overflow-y-auto">
          {/* Name + Visual Aspect Preview */}
          <div className="flex flex-col sm:flex-row gap-5 items-stretch">
            <div className="flex-1 space-y-4">
              <div>
                <label htmlFor="canvas-name" className="block text-xs font-medium text-[#5F5A52] mb-1.5">
                  Canvas Name
                </label>
                <input
                  id="canvas-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Untitled Study"
                  className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#1B1917] placeholder-[#8C857A] focus:border-[#8C6F4D] focus:outline-none"
                />
              </div>

              {/* Orientation segmented control */}
              <div>
                <span className="block text-xs font-medium text-[#5F5A52] mb-1.5">Orientation</span>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-xl bg-[#EFECE5] border border-[#E0DAD0]">
                  {(['portrait', 'landscape', 'square'] as Orientation[]).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOrientation(o)}
                      className={`py-2.5 min-h-[42px] text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer ${
                        orientation === o
                          ? 'bg-[#2B2825] text-[#FAF8F4]'
                          : 'text-[#5F5A52] hover:text-[#1B1917]'
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Paper proportion preview */}
            <div className="sm:w-40 flex flex-col items-center justify-center rounded-xl border border-[#E0DAD0] bg-[#EFECE5] p-4 shrink-0">
              <div
                className={`rounded-xs border border-[#C8C0B2] shadow-sm transition-all duration-200 ${
                  transparent ? 'transparency-grid-light' : ''
                }`}
                style={{
                  width: `${aspectPreviewW}px`,
                  height: `${aspectPreviewH}px`,
                  backgroundColor: transparent ? undefined : paperColor,
                }}
              />
              <span className="mt-2.5 font-mono-num text-xs text-[#5F5A52]">
                {width} × {height}
              </span>
            </div>
          </div>

          {/* Presets */}
          <div>
            <span className="block text-xs font-medium text-[#5F5A52] mb-2">Canvas Presets</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PRESETS.map((p) => {
                const active = presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`text-left rounded-xl border px-4 py-3 min-h-[58px] transition-colors cursor-pointer ${
                      active
                        ? 'border-[#8C6F4D] bg-[#EFE9DD] text-[#1B1917]'
                        : 'border-[#DDD6C9] bg-[#FFFFFF] text-[#3F3B36] hover:border-[#BDB19E] hover:bg-[#F5F2EC]'
                    }`}
                  >
                    <div className="text-sm font-medium">{p.label}</div>
                    <div className="font-mono-num text-xs text-[#6B655C] mt-0.5">{p.detail}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dimensions & DPI */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="canvas-width" className="block text-xs font-medium text-[#5F5A52] mb-1.5">
                Width (px)
              </label>
              <input
                id="canvas-width"
                type="number"
                min={256}
                max={4096}
                value={width}
                onChange={(e) => {
                  setWidth(Number(e.target.value));
                  setPresetId('custom');
                }}
                className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono-num text-sm text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="canvas-height" className="block text-xs font-medium text-[#5F5A52] mb-1.5">
                Height (px)
              </label>
              <input
                id="canvas-height"
                type="number"
                min={256}
                max={4096}
                value={height}
                onChange={(e) => {
                  setHeight(Number(e.target.value));
                  setPresetId('custom');
                }}
                className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono-num text-sm text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="canvas-dpi" className="block text-xs font-medium text-[#5F5A52] mb-1.5">
                DPI
              </label>
              <input
                id="canvas-dpi"
                type="number"
                min={72}
                max={600}
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono-num text-sm text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
              />
            </div>
          </div>

          {/* Background Mode */}
          <div className="space-y-3">
            <span className="block text-xs font-medium text-[#5F5A52]">Background</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTransparent(false)}
                className={`rounded-xl border px-4 py-3.5 min-h-[60px] text-left transition-colors cursor-pointer ${
                  !transparent
                    ? 'border-[#8C6F4D] bg-[#EFE9DD] text-[#1B1917]'
                    : 'border-[#DDD6C9] bg-[#FFFFFF] text-[#5F5A52] hover:bg-[#F5F2EC]'
                }`}
              >
                <div className="text-sm font-medium">Paper Background</div>
                <div className="text-xs text-[#6B655C] mt-0.5">Warm textured drawing sheet</div>
              </button>
              <button
                type="button"
                onClick={() => setTransparent(true)}
                className={`rounded-xl border px-4 py-3.5 min-h-[60px] text-left transition-colors cursor-pointer ${
                  transparent
                    ? 'border-[#8C6F4D] bg-[#EFE9DD] text-[#1B1917]'
                    : 'border-[#DDD6C9] bg-[#FFFFFF] text-[#5F5A52] hover:bg-[#F5F2EC]'
                }`}
              >
                <div className="text-sm font-medium">Transparent Background</div>
                <div className="text-xs text-[#6B655C] mt-0.5">Alpha channel preserved for PNG</div>
              </button>
            </div>

            {!transparent && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label htmlFor="paper-surface" className="block text-xs text-[#5F5A52] mb-1.5">
                    Paper Surface
                  </label>
                  <select
                    id="paper-surface"
                    value={surface}
                    onChange={(e) => setSurface(e.target.value as PaperSurfaceId)}
                    className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
                  >
                    {PAPER_SURFACES.map((ps) => (
                      <option key={ps.id} value={ps.id}>
                        {ps.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs text-[#5F5A52] mb-1.5">Paper Tint</span>
                  <div className="flex items-center gap-2.5">
                    {PAPER_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setPaperColor(swatch)}
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-transform cursor-pointer ${
                          paperColor.toUpperCase() === swatch.toUpperCase()
                            ? 'border-[#2B2825] border-2 scale-105'
                            : 'border-[#C8C0B2] hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch }}
                        aria-label={`Select paper tint ${swatch}`}
                      >
                        {paperColor.toUpperCase() === swatch.toUpperCase() && (
                          <Check
                            className="w-4 h-4"
                            style={{ color: swatch === '#232326' ? '#FAF8F4' : '#1B1917' }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-[#E5E0D6] bg-[#F3EFE8]">
          <span className="text-xs text-[#5F5A52] font-mono-num">
            {width} × {height} px · {dpi} DPI
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 min-h-[46px] text-sm font-medium text-[#4F4A43] hover:text-[#1B1917] rounded-xl hover:bg-[#E7E2D8] transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 min-h-[46px] text-sm font-semibold bg-[#2B2825] text-[#FAF8F4] rounded-xl hover:bg-[#1B1917] transition-colors cursor-pointer whitespace-nowrap"
            >
              Create Canvas
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
