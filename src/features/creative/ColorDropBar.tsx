import React from 'react';
import { PaintBucket, X } from 'lucide-react';
import { ColorDropSettings } from '../../types/creative';

interface ColorDropBarProps {
  active: boolean;
  color: string;
  settings: ColorDropSettings;
  onChange: (patch: Partial<ColorDropSettings>) => void;
  onClose: () => void;
}

export const ColorDropBar: React.FC<ColorDropBarProps> = ({
  active,
  color,
  settings,
  onChange,
  onClose,
}) => {
  if (!active) return null;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed bottom-[68px] left-1/2 -translate-x-1/2 z-[60] max-w-[94vw] rounded-2xl bg-[#EFF6FF]/95 backdrop-blur-sm border border-[#60A5FA] shadow-xl px-3.5 py-2.5 flex flex-wrap items-center gap-3 text-xs"
    >
      <div className="flex items-center gap-2 font-bold text-[#1E3A8A]">
        <PaintBucket className="w-4 h-4 text-[#2563EB]" />
        <span>ColorDrop</span>
        <span className="w-4 h-4 rounded border border-[#2563EB]/30" style={{ backgroundColor: color }} />
      </div>

      <label className="flex items-center gap-1.5">
        <span className="text-[#1E40AF]">Threshold</span>
        <input
          type="range"
          min={0}
          max={100}
          value={settings.threshold}
          onChange={(e) => onChange({ threshold: Number(e.target.value) })}
          className="w-20 accent-[#2563EB] cursor-pointer"
        />
        <span className="font-mono text-[#1E3A8A] w-8">{settings.threshold}%</span>
      </label>

      <label className="flex items-center gap-1.5">
        <span className="text-[#1E40AF]">Gap Close</span>
        <select
          value={settings.gapClosing}
          onChange={(e) => onChange({ gapClosing: Number(e.target.value) })}
          className="min-h-[30px] px-1.5 rounded-lg bg-white border border-[#93C5FD] text-[#1E3A8A] text-[11px] font-semibold"
        >
          <option value={0}>Off</option>
          <option value={1}>1 px</option>
          <option value={2}>2 px</option>
          <option value={3}>3 px</option>
        </select>
      </label>

      <button
        type="button"
        onClick={() => onChange({ contiguous: !settings.contiguous })}
        className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
          settings.contiguous
            ? 'bg-[#2563EB] border-[#2563EB] text-white'
            : 'bg-white border-[#93C5FD] text-[#1D4ED8]'
        }`}
      >
        {settings.contiguous ? 'Contiguous' : 'Global'}
      </button>

      <button
        type="button"
        onClick={() => onChange({ useReferenceLayer: !settings.useReferenceLayer })}
        className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
          settings.useReferenceLayer
            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
            : 'bg-white border-[#93C5FD] text-[#1D4ED8]'
        }`}
      >
        Ref Sample
      </button>

      <button
        type="button"
        onClick={onClose}
        className="w-7 h-7 rounded-lg text-[#1E40AF] hover:bg-[#DBEAFE] flex items-center justify-center cursor-pointer"
        title="Exit ColorDrop Mode"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
