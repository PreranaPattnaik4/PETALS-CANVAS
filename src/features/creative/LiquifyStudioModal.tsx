import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Check, X } from 'lucide-react';
import { LiquifyMode } from '../../types/creative';
import { applyLiquifyDab } from '../../engines/creative/liquifyEngine';

interface LiquifyStudioModalProps {
  open: boolean;
  sourceLayerCanvas: HTMLCanvasElement | null;
  paperColor: string;
  onCancel: () => void;
  onApply: (resultCanvas: HTMLCanvasElement) => void;
}

const MODES: Array<{ id: LiquifyMode; label: string }> = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'expand', label: 'Expand' },
  { id: 'pinch', label: 'Pinch' },
  { id: 'twirl-cw', label: 'Twirl CW' },
  { id: 'twirl-ccw', label: 'Twirl CCW' },
  { id: 'reconstruct', label: 'Reconstruct' },
];

export const LiquifyStudioModal: React.FC<LiquifyStudioModalProps> = ({
  open,
  sourceLayerCanvas,
  paperColor,
  onCancel,
  onApply,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseDataRef = useRef<Uint8ClampedArray | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const [mode, setMode] = useState<LiquifyMode>('push');
  const [radius, setRadius] = useState(64);
  const [strength, setStrength] = useState(0.55);

  const syncDisplay = () => {
    const disp = displayCanvasRef.current;
    const work = workCanvasRef.current;
    if (!disp || !work) return;
    disp.width = work.width;
    disp.height = work.height;
    const ctx = disp.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = paperColor;
    ctx.fillRect(0, 0, disp.width, disp.height);
    ctx.drawImage(work, 0, 0);
  };

  useEffect(() => {
    if (!open || !sourceLayerCanvas) return;
    const work = document.createElement('canvas');
    work.width = sourceLayerCanvas.width;
    work.height = sourceLayerCanvas.height;
    const wCtx = work.getContext('2d');
    if (!wCtx) return;
    wCtx.drawImage(sourceLayerCanvas, 0, 0);
    workCanvasRef.current = work;
    baseDataRef.current = new Uint8ClampedArray(wCtx.getImageData(0, 0, work.width, work.height).data);
    syncDisplay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceLayerCanvas]);

  if (!open || !sourceLayerCanvas) return null;

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e);
    dragRef.current = { active: true, lastX: pt.x, lastY: pt.y };
    if (workCanvasRef.current && baseDataRef.current && mode !== 'push' && mode !== 'pull') {
      applyLiquifyDab(workCanvasRef.current, baseDataRef.current, mode, pt.x, pt.y, 0, 0, radius, strength);
      syncDisplay();
    }
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !workCanvasRef.current || !baseDataRef.current) return;
    const pt = toCanvasCoords(e);
    const dx = pt.x - dragRef.current.lastX;
    const dy = pt.y - dragRef.current.lastY;
    dragRef.current.lastX = pt.x;
    dragRef.current.lastY = pt.y;
    applyLiquifyDab(workCanvasRef.current, baseDataRef.current, mode, pt.x, pt.y, dx, dy, radius, strength);
    syncDisplay();
  };

  const handleUp = () => {
    dragRef.current.active = false;
  };

  const handleReset = () => {
    if (!workCanvasRef.current || !baseDataRef.current) return;
    const ctx = workCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(workCanvasRef.current.width, workCanvasRef.current.height);
    img.data.set(baseDataRef.current);
    ctx.putImageData(img, 0, 0);
    syncDisplay();
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1B1917]/60 backdrop-blur-[2px] flex flex-col p-3 sm:p-5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex-1 min-h-0 max-w-[1100px] w-full mx-auto rounded-2xl bg-[#FAF8F4] border border-[#60A5FA] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1E3A8A]">Liquify & Warp Studio</h2>
            <p className="text-[11px] text-[#1E40AF]">
              Drag across the active layer to sculpt non-destructively. Apply saves to Undo history.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[38px] px-3 rounded-xl bg-white border border-[#93C5FD] text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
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
              onClick={() => workCanvasRef.current && onApply(workCanvasRef.current)}
              className="min-h-[38px] px-4 rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          </div>
        </div>

        {/* Canvas Preview */}
        <div className="flex-1 min-h-0 bg-[#EAE5DC] flex items-center justify-center p-4 overflow-hidden">
          <canvas
            ref={displayCanvasRef}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
            className="max-w-full max-h-full object-contain rounded-lg shadow-lg border border-[#93C5FD] touch-none cursor-crosshair bg-white"
          />
        </div>

        {/* Bottom Controls */}
        <div className="px-4 py-3 border-t border-[#BFDBFE] bg-[#EFF6FF] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  mode === m.id
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 shrink-0 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-[#1E40AF] font-medium">Radius</span>
              <input
                type="range"
                min={16}
                max={240}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-24 sm:w-32 accent-[#2563EB] cursor-pointer"
              />
              <span className="font-mono text-[#1E3A8A] w-10 text-right">{radius}px</span>
            </label>

            <label className="flex items-center gap-2">
              <span className="text-[#1E40AF] font-medium">Strength</span>
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round(strength * 100)}
                onChange={(e) => setStrength(Number(e.target.value) / 100)}
                className="w-24 sm:w-28 accent-[#2563EB] cursor-pointer"
              />
              <span className="font-mono text-[#1E3A8A] w-9 text-right">{Math.round(strength * 100)}%</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
