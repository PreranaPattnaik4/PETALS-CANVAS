import React, { useRef, useState } from 'react';
import {
  Upload,
  X,
  Minimize2,
  Maximize2,
  Eye,
  EyeOff,
  Pipette,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  GripHorizontal,
  Layers,
} from 'lucide-react';
import { ReferenceImageItem } from '../../types/workspace';

interface ReferenceCompanionProps {
  open: boolean;
  images: ReferenceImageItem[];
  liveCanvasUrl: string;
  onClose: () => void;
  onAddImage: (item: ReferenceImageItem) => void;
  onRemoveImage: (id: string) => void;
  onPickColor: (hex: string) => void;
}

export const ReferenceCompanion: React.FC<ReferenceCompanionProps> = ({
  open,
  images,
  liveCanvasUrl,
  onClose,
  onAddImage,
  onRemoveImage,
  onPickColor,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'canvas' | 'image'>('image');
  const [activeIdx, setActiveIdx] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [hideControls, setHideControls] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [pos, setPos] = useState({ x: 84, y: 120 });
  const [size, setSize] = useState({ w: 300, h: 340 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  if (!open) return null;

  const currentImg = images[activeIdx] ?? images[0];
  const showingUrl = mode === 'canvas' || !currentImg ? liveCanvasUrl : currentImg.dataUrl;

  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = pos.x;
    const oy = pos.y;
    const onMove = (ev: PointerEvent) => {
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 160, Math.round(ox + ev.clientX - sx))),
        y: Math.max(56, Math.min(window.innerHeight - 60, Math.round(oy + ev.clientY - sy))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const ow = size.w;
    const oh = size.h;
    const onMove = (ev: PointerEvent) => {
      setSize({
        w: Math.max(220, Math.min(640, Math.round(ow + ev.clientX - sx))),
        h: Math.max(180, Math.min(680, Math.round(oh + ev.clientY - sy))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!pickMode) return;
    const imgEl = e.currentTarget;
    const rect = imgEl.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const c = document.createElement('canvas');
    c.width = Math.max(1, imgEl.naturalWidth);
    c.height = Math.max(1, imgEl.naturalHeight);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0);
    const px = Math.max(0, Math.min(c.width - 1, Math.floor(rx * c.width)));
    const py = Math.max(0, Math.min(c.height - 1, Math.floor(ry * c.height)));
    const d = ctx.getImageData(px, py, 1, 1).data;
    const hex = `#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    onPickColor(hex);
    setPickMode(false);
  };

  const handlePanStart = (e: React.PointerEvent) => {
    if (pickMode) return;
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = pan.x;
    const oy = pan.y;
    const onMove = (ev: PointerEvent) => {
      setPan({ x: ox + ev.clientX - sx, y: oy + ev.clientY - sy });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onAddImage({
            id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            dataUrl: reader.result,
            opacity: 1,
          });
          setMode('image');
          setActiveIdx(0);
          setZoom(1);
          setPan({ x: 0, y: 0 });
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  return (
    <div
      className="fixed rounded-2xl bg-[#FAF8F4] border border-[#60A5FA] shadow-[0_16px_44px_rgba(29,78,216,0.18)] overflow-hidden flex flex-col z-[85]"
      style={{
        left: pos.x,
        top: pos.y,
        width: size.w,
        height: minimized ? 'auto' : size.h,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFile} />

      {/* Title bar */}
      <div
        onPointerDown={startDrag}
        className="h-[40px] shrink-0 px-2.5 bg-[#EFF6FF] border-b border-[#BFDBFE] flex items-center justify-between gap-1 cursor-move select-none touch-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
          <span className="text-xs font-bold text-[#1E3A8A] truncate">Reference Companion</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setHideControls((v) => !v)}
            className="w-7 h-7 rounded-lg text-[#1E40AF] hover:bg-[#DBEAFE] flex items-center justify-center cursor-pointer"
            title={hideControls ? 'Show Controls' : 'Hide Controls'}
          >
            {hideControls ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            className="w-7 h-7 rounded-lg text-[#1E40AF] hover:bg-[#DBEAFE] flex items-center justify-center cursor-pointer"
            title={minimized ? 'Restore' : 'Minimize'}
          >
            {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-[#1E40AF] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
            title="Close Reference Companion"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Viewport */}
          <div
            onPointerDown={handlePanStart}
            className={`flex-1 min-h-0 bg-[#EAE5DC] relative overflow-hidden flex items-center justify-center ${
              pickMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            {showingUrl ? (
              <img
                src={showingUrl}
                alt="Reference Companion"
                crossOrigin="anonymous"
                onClick={handleImageClick}
                draggable={false}
                className="max-w-full max-h-full object-contain select-none transition-transform duration-75"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              />
            ) : (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs font-medium text-[#1E40AF]">Import a photo or switch to Canvas Overview.</p>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Import Image
                </button>
              </div>
            )}

            {pickMode && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-[#2563EB] text-white text-[10px] font-semibold pointer-events-none">
                Tap image to sample color
              </div>
            )}
          </div>

          {/* Controls */}
          {!hideControls && (
            <div className="shrink-0 p-2 bg-[#EFF6FF] border-t border-[#BFDBFE] space-y-2">
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setMode('canvas')}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-semibold border cursor-pointer flex items-center gap-1 ${
                    mode === 'canvas'
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-[#93C5FD] text-[#1D4ED8]'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Canvas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('image')}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    mode === 'image'
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-[#93C5FD] text-[#1D4ED8]'
                  }`}
                >
                  Image ({images.length})
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="min-h-[30px] px-2 rounded-lg bg-white border border-[#93C5FD] text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] flex items-center gap-1 cursor-pointer"
                  title="Add Reference Image"
                >
                  <Upload className="w-3 h-3" />
                  <span>Add</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickMode((v) => !v)}
                  className={`min-w-[30px] min-h-[30px] rounded-lg border flex items-center justify-center cursor-pointer ${
                    pickMode
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : 'bg-white border-[#93C5FD] text-[#1D4ED8]'
                  }`}
                  title="Sample Color from Reference"
                >
                  <Pipette className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}
                  className="min-w-[28px] min-h-[30px] rounded-lg bg-white border border-[#93C5FD] text-[#1D4ED8] flex items-center justify-center cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(4, z * 1.25))}
                  className="min-w-[28px] min-h-[30px] rounded-lg bg-white border border-[#93C5FD] text-[#1D4ED8] flex items-center justify-center cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="min-w-[28px] min-h-[30px] rounded-lg bg-white border border-[#93C5FD] text-[#1D4ED8] flex items-center justify-center cursor-pointer"
                  title="Reset View"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>

              {mode === 'image' && images.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {images.map((img, i) => (
                    <div key={img.id} className="relative shrink-0 group">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveIdx(i);
                          setZoom(1);
                          setPan({ x: 0, y: 0 });
                        }}
                        className={`w-10 h-10 rounded-lg border-2 overflow-hidden cursor-pointer ${
                          i === activeIdx ? 'border-[#2563EB]' : 'border-[#BFDBFE]'
                        }`}
                      >
                        <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveImage(img.id);
                          setActiveIdx(0);
                        }}
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Resize corner */}
          <div
            onPointerDown={startResize}
            className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize touch-none flex items-end justify-end p-1"
          >
            <svg viewBox="0 0 12 12" className="w-3 h-3 text-[#2563EB]" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M11 5L5 11M11 9L9 11" strokeLinecap="round" />
            </svg>
          </div>
        </>
      )}
    </div>
  );
};
