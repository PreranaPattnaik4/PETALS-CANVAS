import React from 'react';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, FlipHorizontal2 } from 'lucide-react';

interface NavigatorPanelProps {
  thumbnailUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  paperColor: string;
  paperTransparent: boolean;
  zoom: number;
  rotationDeg: number;
  flippedX: boolean;
  onChangeZoom: (nextZoom: number) => void;
  onFitView: () => void;
  onResetRotation: () => void;
  onToggleFlipX: () => void;
}

export const NavigatorPanel: React.FC<NavigatorPanelProps> = ({
  thumbnailUrl,
  canvasWidth,
  canvasHeight,
  paperColor,
  paperTransparent,
  zoom,
  rotationDeg,
  flippedX,
  onChangeZoom,
  onFitView,
  onResetRotation,
  onToggleFlipX,
}) => {
  const aspect = canvasWidth > 0 && canvasHeight > 0 ? canvasWidth / canvasHeight : 1;
  const zoomPct = Math.round(zoom * 100);

  return (
    <div className="p-3.5 space-y-3.5">
      {/* Mini preview frame */}
      <div className="rounded-xl bg-[#EAE5DC] border border-[#DCD6CA] p-3 flex items-center justify-center min-h-[156px]">
        <div
          className="relative overflow-hidden rounded-lg border border-[#C9C1B3] shadow-sm transition-transform duration-150"
          style={{
            width: aspect >= 1 ? '100%' : `${Math.max(46, Math.round(aspect * 136))}px`,
            maxWidth: '220px',
            maxHeight: '148px',
            aspectRatio: `${canvasWidth} / ${canvasHeight}`,
            backgroundColor: paperTransparent ? '#FFFFFF' : paperColor,
            backgroundImage: paperTransparent
              ? 'linear-gradient(45deg, #e5e0d7 25%, transparent 25%), linear-gradient(-45deg, #e5e0d7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e0d7 75%), linear-gradient(-45deg, transparent 75%, #e5e0d7 75%)'
              : undefined,
            backgroundSize: paperTransparent ? '12px 12px' : undefined,
            backgroundPosition: paperTransparent ? '0 0, 0 6px, 6px -6px, -6px 0' : undefined,
            transform: `rotate(${rotationDeg}deg) scaleX(${flippedX ? -1 : 1})`,
          }}
        >
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt="Canvas Navigator Preview"
              className="w-full h-full object-contain block pointer-events-none select-none"
              draggable={false}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[11px] text-[#6B655C]">
              Live preview
            </div>
          )}
        </div>
      </div>

      {/* Dimensions & Zoom readout */}
      <div className="flex items-center justify-between text-xs text-[#5F5A52]">
        <span className="font-mono">{canvasWidth} × {canvasHeight} px</span>
        <span className="font-semibold text-[#1B1917] font-mono">{zoomPct}%</span>
      </div>

      {/* Zoom controls */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(0.15, zoom / 1.25))}
            className="min-w-[38px] min-h-[38px] rounded-lg bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] flex items-center justify-center transition-colors cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={15}
            max={400}
            step={5}
            value={Math.min(400, Math.max(15, zoomPct))}
            onChange={(e) => onChangeZoom(Number(e.target.value) / 100)}
            className="flex-1 accent-[#8C6F4D] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onChangeZoom(Math.min(5, zoom * 1.25))}
            className="min-w-[38px] min-h-[38px] rounded-lg bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] flex items-center justify-center transition-colors cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>

        {/* View actions */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onFitView}
            className="min-h-[38px] px-2 rounded-lg bg-[#EFECE5] border border-[#DCD6CA] hover:bg-[#E5E0D6] text-[12px] font-medium text-[#23211E] flex items-center justify-center gap-1.5 transition-colors cursor-pointer card-shine-sm"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fit</span>
          </button>
          <button
            type="button"
            onClick={onToggleFlipX}
            className={`min-h-[38px] px-2 rounded-lg border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              flippedX
                ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] card-shine-sm'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span>Flip</span>
          </button>
          <button
            type="button"
            onClick={onResetRotation}
            className="min-h-[38px] px-2 rounded-lg bg-[#EFECE5] border border-[#DCD6CA] hover:bg-[#E5E0D6] text-[12px] font-medium text-[#23211E] flex items-center justify-center gap-1.5 transition-colors cursor-pointer card-shine-sm"
            title="Reset Canvas Rotation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="font-mono">{Math.round(rotationDeg)}°</span>
          </button>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-[#6B655C]">
        Flipping the navigator view checks proportions without altering your artwork or layer orientation.
      </p>
    </div>
  );
};
