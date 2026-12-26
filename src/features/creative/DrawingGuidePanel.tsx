import React from 'react';
import { Eye, EyeOff, Compass, Grid3x3, Triangle, FlipHorizontal2, Sparkles } from 'lucide-react';
import {
  DrawingGuideConfig,
  ExtendedSymmetryMode,
  GuideType,
  PerspectiveType,
} from '../../types/creative';

interface DrawingGuidePanelProps {
  guide: DrawingGuideConfig;
  onChange: (patch: Partial<DrawingGuideConfig>) => void;
  onResetVanishingPoints: () => void;
}

const GUIDE_TYPES: Array<{ id: GuideType; label: string; icon: React.ReactNode }> = [
  { id: 'none', label: 'Off', icon: <EyeOff className="w-3.5 h-3.5" /> },
  { id: 'grid2d', label: '2D Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { id: 'isometric', label: 'Isometric', icon: <Triangle className="w-3.5 h-3.5" /> },
  { id: 'perspective', label: 'Perspective', icon: <Compass className="w-3.5 h-3.5" /> },
];

const PERSP_MODES: Array<{ id: PerspectiveType; label: string }> = [
  { id: '1-point', label: '1-Point' },
  { id: '2-point', label: '2-Point' },
  { id: '3-point', label: '3-Point' },
];

const SYM_MODES: Array<{ id: ExtendedSymmetryMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'quad', label: 'Quad' },
  { id: 'radial', label: 'Radial' },
];

export const DrawingGuidePanel: React.FC<DrawingGuidePanelProps> = ({
  guide,
  onChange,
  onResetVanishingPoints,
}) => {
  return (
    <div className="p-3.5 space-y-4 text-xs">
      {/* Visibility & Drawing Assist */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange({ visible: !guide.visible })}
          className={`min-h-[40px] px-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            guide.visible
              ? 'bg-[#2563EB] border-[#2563EB] text-white'
              : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]'
          }`}
        >
          {guide.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{guide.visible ? 'Guides On' : 'Hidden'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ drawingAssist: !guide.drawingAssist })}
          className={`min-h-[40px] px-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            guide.drawingAssist
              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
              : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Assist {guide.drawingAssist ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Guide Mode Selector */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E40AF]">
          Guide Mode
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {GUIDE_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                onChange({
                  type: t.id,
                  visible: t.id !== 'none' ? true : guide.visible,
                  perspectiveMode:
                    t.id === 'perspective' && guide.perspectiveMode === 'off'
                      ? '1-point'
                      : guide.perspectiveMode,
                })
              }
              className={`min-h-[40px] px-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                guide.type === t.id
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A] hover:bg-[#DBEAFE] card-shine-sm'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid Spacing */}
      {(guide.type === 'grid2d' || guide.type === 'isometric') && (
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="font-medium text-[#1E3A8A]">Grid Spacing</span>
            <span className="font-mono text-[#1E40AF]">{Math.round(guide.gridSpacing)} px</span>
          </div>
          <input
            type="range"
            min={32}
            max={280}
            step={4}
            value={guide.gridSpacing}
            onChange={(e) => onChange({ gridSpacing: Number(e.target.value) })}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
        </div>
      )}

      {/* Perspective Controls */}
      {guide.type === 'perspective' && (
        <div className="space-y-2 p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#1E3A8A]">Perspective Mode</span>
            <button
              type="button"
              onClick={onResetVanishingPoints}
              className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Reset VPs
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {PERSP_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ perspectiveMode: m.id })}
                className={`min-h-[36px] rounded-lg border font-semibold cursor-pointer ${
                  guide.perspectiveMode === m.id
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-[#93C5FD] text-[#1D4ED8]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#1E40AF] leading-snug">
            Drag VP1, VP2, or VP3 handles directly on the canvas to position your vanishing points.
          </p>
        </div>
      )}

      {/* Symmetry Studio */}
      <div className="space-y-2 pt-2 border-t border-[#BFDBFE]">
        <div className="flex items-center gap-1.5 font-semibold text-[#1E40AF]">
          <FlipHorizontal2 className="w-4 h-4 text-[#2563EB]" />
          <span>Symmetry</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {SYM_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange({ symmetry: m.id, visible: m.id !== 'off' ? true : guide.visible })}
              className={`min-h-[38px] rounded-xl border font-semibold cursor-pointer transition-colors ${
                guide.symmetry === m.id
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A] hover:bg-[#DBEAFE]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {guide.symmetry === 'radial' && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between">
              <span className="font-medium text-[#1E3A8A]">Radial Segments</span>
              <span className="font-mono text-[#1E40AF]">{guide.radialSegments}</span>
            </div>
            <input
              type="range"
              min={4}
              max={16}
              step={1}
              value={guide.radialSegments}
              onChange={(e) => onChange({ radialSegments: Number(e.target.value) })}
              className="w-full accent-[#2563EB] cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Appearance & Export */}
      <div className="space-y-2.5 pt-2 border-t border-[#BFDBFE]">
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="font-medium text-[#1E3A8A]">Guide Opacity</span>
            <span className="font-mono text-[#1E40AF]">{Math.round(guide.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={Math.round(guide.opacity * 100)}
            onChange={(e) => onChange({ opacity: Number(e.target.value) / 100 })}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#1E3A8A]">Guide Color</span>
          <label className="w-9 h-9 rounded-lg border border-[#93C5FD] overflow-hidden cursor-pointer">
            <input
              type="color"
              value={guide.color}
              onChange={(e) => onChange({ color: e.target.value })}
              className="w-full h-full opacity-0 cursor-pointer"
            />
            <span className="block w-full h-full -mt-9 pointer-events-none" style={{ backgroundColor: guide.color }} />
          </label>
        </div>

        <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] cursor-pointer">
          <span className="text-[11px] font-semibold text-[#1E3A8A]">Include guides in export</span>
          <input
            type="checkbox"
            checked={guide.includeInExport}
            onChange={(e) => onChange({ includeInExport: e.target.checked })}
            className="w-4 h-4 accent-[#2563EB]"
          />
        </label>
      </div>
    </div>
  );
};
