import React from 'react';
import { Ruler, Compass, FlipHorizontal2 } from 'lucide-react';
import { PerspectiveGuideState, PerspectiveMode, RulerState, SymmetryMode } from '../../../types/studio';

interface SymmetryPanelProps {
  symmetry: SymmetryMode;
  onChangeSymmetry: (mode: SymmetryMode) => void;
  perspective: PerspectiveGuideState;
  onChangePerspective: (mode: PerspectiveMode) => void;
  ruler: RulerState;
  onToggleRuler: () => void;
  onResetRulerAngle: () => void;
}

const SYM_MODES: Array<{ id: SymmetryMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'quad', label: 'Quad' },
];

const PERSP_MODES: Array<{ id: PerspectiveMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: '1-point', label: '1-Point' },
  { id: '2-point', label: '2-Point' },
];

export const SymmetryPanel: React.FC<SymmetryPanelProps> = ({
  symmetry,
  onChangeSymmetry,
  perspective,
  onChangePerspective,
  ruler,
  onToggleRuler,
  onResetRulerAngle,
}) => {
  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 font-semibold text-[#5F5A52]">
          <FlipHorizontal2 className="w-4 h-4 text-[#8C6F4D]" />
          <span>Mirror Symmetry</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SYM_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeSymmetry(m.id)}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                symmetry === m.id
                  ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                  : 'bg-[#FFFFFF] text-[#4F4A43] border-[#D6CFC3] hover:bg-[#EFECE5]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-3 border-t border-[#E5E0D6]">
        <div className="flex items-center gap-1.5 font-semibold text-[#5F5A52]">
          <Compass className="w-4 h-4 text-[#8C6F4D]" />
          <span>Perspective Guide</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PERSP_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangePerspective(m.id)}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                perspective.mode === m.id
                  ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                  : 'bg-[#FFFFFF] text-[#4F4A43] border-[#D6CFC3] hover:bg-[#EFECE5]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {perspective.mode !== 'off' && (
          <p className="text-[11px] text-[#6B655C]">
            Drag the vanishing point circles directly on the canvas to adjust the horizon line.
          </p>
        )}
      </div>

      <div className="space-y-2 pt-3 border-t border-[#E5E0D6]">
        <div className="flex items-center gap-1.5 font-semibold text-[#5F5A52]">
          <Ruler className="w-4 h-4 text-[#8C6F4D]" />
          <span>Straight-Edge Ruler</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onToggleRuler}
            className={`flex-1 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
              ruler.enabled
                ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                : 'bg-[#FFFFFF] text-[#4F4A43] border-[#D6CFC3] hover:bg-[#EFECE5]'
            }`}
          >
            {ruler.enabled ? 'Ruler Active' : 'Show Ruler'}
          </button>
          <button
            type="button"
            onClick={onResetRulerAngle}
            className="px-3 min-h-[40px] rounded-xl border border-[#D6CFC3] bg-[#FFFFFF] text-xs font-medium text-[#4F4A43] hover:bg-[#EFECE5] cursor-pointer"
          >
            0°
          </button>
        </div>
      </div>
    </div>
  );
};
