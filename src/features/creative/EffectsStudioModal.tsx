import React, { useEffect, useRef, useState } from 'react';
import { Check, X, RotateCcw, Eye } from 'lucide-react';
import { DEFAULT_EFFECT_PARAMS, EffectParams, EffectType } from '../../types/creative';
import { renderEffectToCanvas } from '../../engines/creative/effectsEngine';

interface EffectsStudioModalProps {
  open: boolean;
  sourceLayerCanvas: HTMLCanvasElement | null;
  paperColor: string;
  onCancel: () => void;
  onApply: (resultCanvas: HTMLCanvasElement, label: string) => void;
}

const EFFECTS_LIST: Array<{ id: EffectType; label: string }> = [
  { id: 'hsb', label: 'Hue / Sat / Bri' },
  { id: 'color-balance', label: 'Color Balance' },
  { id: 'curves', label: 'Curves' },
  { id: 'gradient-map', label: 'Gradient Map' },
  { id: 'gaussian-blur', label: 'Gaussian Blur' },
  { id: 'motion-blur', label: 'Motion Blur' },
  { id: 'perspective-blur', label: 'Perspective Blur' },
  { id: 'bloom', label: 'Bloom' },
  { id: 'noise', label: 'Noise' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'chromatic-aberration', label: 'Chromatic Aberr.' },
];

export const EffectsStudioModal: React.FC<EffectsStudioModalProps> = ({
  open,
  sourceLayerCanvas,
  paperColor,
  onCancel,
  onApply,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewSourceRef = useRef<HTMLCanvasElement | null>(null);

  const [effect, setEffect] = useState<EffectType>('hsb');
  const [params, setParams] = useState<EffectParams>(DEFAULT_EFFECT_PARAMS);
  const [showOriginal, setShowOriginal] = useState(false);

  // Build downsampled preview source once when opened for snappy slider updates
  useEffect(() => {
    if (!open || !sourceLayerCanvas) return;
    const maxEdge = 680;
    const aspect = sourceLayerCanvas.width / Math.max(1, sourceLayerCanvas.height);
    const w = aspect >= 1 ? Math.min(maxEdge, sourceLayerCanvas.width) : Math.max(80, Math.round(Math.min(maxEdge, sourceLayerCanvas.height) * aspect));
    const h = aspect >= 1 ? Math.max(80, Math.round(w / aspect)) : Math.min(maxEdge, sourceLayerCanvas.height);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) ctx.drawImage(sourceLayerCanvas, 0, 0, w, h);
    previewSourceRef.current = c;
    setParams(DEFAULT_EFFECT_PARAMS);
    setShowOriginal(false);
  }, [open, sourceLayerCanvas]);

  useEffect(() => {
    if (!open || !previewSourceRef.current || !previewCanvasRef.current) return;
    const disp = previewCanvasRef.current;
    const src = previewSourceRef.current;
    const tmp = document.createElement('canvas');
    if (showOriginal) {
      tmp.width = src.width;
      tmp.height = src.height;
      tmp.getContext('2d')?.drawImage(src, 0, 0);
    } else {
      renderEffectToCanvas(src, tmp, effect, params);
    }
    disp.width = src.width;
    disp.height = src.height;
    const ctx = disp.getContext('2d');
    if (ctx) {
      ctx.fillStyle = paperColor;
      ctx.fillRect(0, 0, disp.width, disp.height);
      ctx.drawImage(tmp, 0, 0);
    }
  }, [open, effect, params, showOriginal, paperColor]);

  if (!open || !sourceLayerCanvas) return null;

  const update = (patch: Partial<EffectParams>) => setParams((prev) => ({ ...prev, ...patch }));

  const handleApply = () => {
    const out = document.createElement('canvas');
    renderEffectToCanvas(sourceLayerCanvas, out, effect, params);
    const meta = EFFECTS_LIST.find((e) => e.id === effect);
    onApply(out, meta?.label ?? 'Effect');
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1B1917]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[1040px] max-h-[90vh] rounded-2xl bg-[#FAF8F4] border border-[#60A5FA] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1E3A8A]">Effects Studio</h2>
            <p className="text-[11px] text-[#1E40AF]">
              Live preview on active layer. Applying saves a snapshot to Undo history.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={() => setShowOriginal(true)}
              onPointerUp={() => setShowOriginal(false)}
              onPointerLeave={() => setShowOriginal(false)}
              className="min-h-[38px] px-3 rounded-xl bg-white border border-[#93C5FD] text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] flex items-center gap-1.5 cursor-pointer select-none"
              title="Hold to compare Original"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Hold Original</span>
            </button>
            <button
              type="button"
              onClick={() => setParams(DEFAULT_EFFECT_PARAMS)}
              className="min-w-[38px] min-h-[38px] rounded-xl bg-white border border-[#93C5FD] flex items-center justify-center cursor-pointer hover:bg-[#DBEAFE]"
              title="Reset Effect Parameters"
            >
              <RotateCcw className="w-4 h-4 text-[#1D4ED8]" />
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[38px] px-3 rounded-xl bg-white border border-[#93C5FD] text-xs font-semibold text-[#1E40AF] hover:bg-[#DBEAFE] flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="min-h-[38px] px-4 rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Effect Selector List */}
          <div className="w-full md:w-[196px] shrink-0 border-b md:border-b-0 md:border-r border-[#BFDBFE] bg-[#EFF6FF] p-2 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto no-scrollbar">
            {EFFECTS_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setEffect(item.id)}
                className={`min-h-[38px] px-3 rounded-xl text-left text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  effect === item.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#1E3A8A] hover:bg-[#DBEAFE]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Live Preview */}
          <div className="flex-1 min-h-[240px] bg-[#EAE5DC] flex items-center justify-center p-4 overflow-hidden">
            <canvas
              ref={previewCanvasRef}
              className="max-w-full max-h-full object-contain rounded-lg shadow-lg border border-[#93C5FD]"
            />
          </div>

          {/* Right Parameter Controls */}
          <div className="w-full md:w-[260px] shrink-0 border-t md:border-t-0 md:border-l border-[#BFDBFE] bg-[#FAF8F4] p-4 space-y-3.5 overflow-y-auto text-xs">
            <h3 className="font-bold text-[#1E3A8A]">
              {EFFECTS_LIST.find((e) => e.id === effect)?.label}
            </h3>

            {effect === 'hsb' && (
              <>
                <Slider label="Hue" value={params.hue} min={-180} max={180} display={`${params.hue}°`} onChange={(v) => update({ hue: v })} />
                <Slider label="Saturation" value={params.saturation} min={-100} max={100} display={`${params.saturation}%`} onChange={(v) => update({ saturation: v })} />
                <Slider label="Brightness" value={params.brightness} min={-100} max={100} display={`${params.brightness}%`} onChange={(v) => update({ brightness: v })} />
              </>
            )}

            {effect === 'color-balance' && (
              <>
                <Slider label="Cyan ↔ Red" value={params.cbRedCyan} min={-100} max={100} display={`${params.cbRedCyan}`} onChange={(v) => update({ cbRedCyan: v })} />
                <Slider label="Magenta ↔ Green" value={params.cbGreenMagenta} min={-100} max={100} display={`${params.cbGreenMagenta}`} onChange={(v) => update({ cbGreenMagenta: v })} />
                <Slider label="Yellow ↔ Blue" value={params.cbBlueYellow} min={-100} max={100} display={`${params.cbBlueYellow}`} onChange={(v) => update({ cbBlueYellow: v })} />
              </>
            )}

            {effect === 'curves' && (
              <div className="space-y-3">
                <svg viewBox="0 0 200 100" className="w-full h-[100px] bg-[#EFF6FF] rounded-xl border border-[#BFDBFE]">
                  <line x1="0" y1="100" x2="200" y2="0" stroke="#93C5FD" strokeDasharray="4 4" />
                  <path
                    d={params.curvesPoints
                      .map((y, i) => `${i === 0 ? 'M' : 'L'} ${i * 50} ${(1 - y) * 100}`)
                      .join(' ')}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.5"
                  />
                  {params.curvesPoints.map((y, i) => (
                    <circle key={i} cx={i * 50} cy={(1 - y) * 100} r="4.5" fill="#1D4ED8" />
                  ))}
                </svg>
                {['Shadows', 'Darks', 'Midtones', 'Lights', 'Highlights'].map((lbl, idx) => (
                  <Slider
                    key={lbl}
                    label={lbl}
                    value={Math.round(params.curvesPoints[idx] * 100)}
                    min={0}
                    max={100}
                    display={`${Math.round(params.curvesPoints[idx] * 100)}%`}
                    onChange={(v) => {
                      const next = [...params.curvesPoints];
                      next[idx] = v / 100;
                      update({ curvesPoints: next });
                    }}
                  />
                ))}
              </div>
            )}

            {effect === 'gradient-map' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[#5F5A52] font-medium">Shadow Tone</span>
                  <input type="color" value={params.gradStart} onChange={(e) => update({ gradStart: e.target.value })} className="w-10 h-8 rounded cursor-pointer border border-[#DCD6CA]" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#5F5A52] font-medium">Highlight Tone</span>
                  <input type="color" value={params.gradEnd} onChange={(e) => update({ gradEnd: e.target.value })} className="w-10 h-8 rounded cursor-pointer border border-[#DCD6CA]" />
                </div>
                <Slider label="Blend Mix" value={Math.round(params.gradMix * 100)} min={0} max={100} display={`${Math.round(params.gradMix * 100)}%`} onChange={(v) => update({ gradMix: v / 100 })} />
              </>
            )}

            {effect === 'gaussian-blur' && (
              <Slider label="Blur Radius" value={params.blurRadius} min={0} max={32} display={`${params.blurRadius}px`} onChange={(v) => update({ blurRadius: v })} />
            )}

            {effect === 'motion-blur' && (
              <>
                <Slider label="Distance" value={params.blurRadius} min={0} max={32} display={`${params.blurRadius}px`} onChange={(v) => update({ blurRadius: v })} />
                <Slider label="Angle" value={params.motionAngle} min={0} max={180} display={`${params.motionAngle}°`} onChange={(v) => update({ motionAngle: v })} />
              </>
            )}

            {effect === 'perspective-blur' && (
              <Slider label="Zoom Depth" value={params.blurRadius} min={0} max={32} display={`${params.blurRadius}`} onChange={(v) => update({ blurRadius: v })} />
            )}

            {effect === 'bloom' && (
              <>
                <Slider label="Glow Intensity" value={Math.round(params.bloomAmount * 100)} min={0} max={100} display={`${Math.round(params.bloomAmount * 100)}%`} onChange={(v) => update({ bloomAmount: v / 100 })} />
                <Slider label="Threshold" value={params.bloomThreshold} min={40} max={250} display={`${params.bloomThreshold}`} onChange={(v) => update({ bloomThreshold: v })} />
                <Slider label="Spread" value={params.blurRadius} min={2} max={28} display={`${params.blurRadius}px`} onChange={(v) => update({ blurRadius: v })} />
              </>
            )}

            {effect === 'noise' && (
              <>
                <Slider label="Grain Amount" value={Math.round(params.noiseAmount * 100)} min={0} max={100} display={`${Math.round(params.noiseAmount * 100)}%`} onChange={(v) => update({ noiseAmount: v / 100 })} />
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] cursor-pointer">
                  <span className="font-semibold text-[#1E3A8A]">Monochrome Grain</span>
                  <input type="checkbox" checked={params.noiseMono} onChange={(e) => update({ noiseMono: e.target.checked })} className="w-4 h-4 accent-[#2563EB]" />
                </label>
              </>
            )}

            {effect === 'halftone' && (
              <Slider label="Dot Size" value={params.halftoneSize} min={4} max={24} display={`${params.halftoneSize}px`} onChange={(v) => update({ halftoneSize: v })} />
            )}

            {effect === 'chromatic-aberration' && (
              <Slider label="Channel Split" value={params.chromaOffset} min={0} max={24} display={`${params.chromaOffset}px`} onChange={(v) => update({ chromaOffset: v })} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  display: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, display, onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-[#1E40AF] font-medium">{label}</span>
      <span className="font-mono text-[#1E3A8A] font-semibold">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#2563EB] cursor-pointer"
    />
  </div>
);
