import React from 'react';
import { Ruler, FlipHorizontal2, PenTool, Grid } from 'lucide-react';
import {
  BrushSettings,
  PerspectiveMode,
  SymmetryMode,
  ToolId,
} from '../../../types/studio';

interface ToolOptionsPanelProps {
  activeTool: ToolId;
  activeBrushName: string;
  brushSettings: BrushSettings;
  stylusOnlyMode: boolean;
  rulerEnabled: boolean;
  symmetryMode: SymmetryMode;
  perspectiveMode: PerspectiveMode;
  onUpdateBrush: (patch: Partial<BrushSettings>) => void;
  onToggleStylusOnly: () => void;
  onToggleRuler: () => void;
  onCycleSymmetry: () => void;
  onCyclePerspective: () => void;
}

const TOOL_LABELS: Record<ToolId, string> = {
  brush: 'Brush',
  eraser: 'Eraser',
  smudge: 'Smudge / Blend',
  eyedropper: 'Color Picker',
  hand: 'Hand / Pan',
  move: 'Move Layer',
  'select-rect': 'Rectangle Selection',
  'select-lasso': 'Lasso Selection',
  transform: 'Transform Box',
  line: 'Straight Line',
  rect: 'Rectangle Shape',
  ellipse: 'Ellipse Shape',
};

const MAX_BRUSH_SIZE = 1000;
const sizeToSlider = (size: number) =>
  Math.round(Math.sqrt(Math.max(0, Math.min(MAX_BRUSH_SIZE, size) - 1) / (MAX_BRUSH_SIZE - 1)) * 1000);
const sliderToSize = (pos: number) =>
  Math.max(1, Math.min(MAX_BRUSH_SIZE, Math.round(1 + Math.pow(pos / 1000, 2) * (MAX_BRUSH_SIZE - 1))));

export const ToolOptionsPanel: React.FC<ToolOptionsPanelProps> = ({
  activeTool,
  activeBrushName,
  brushSettings,
  stylusOnlyMode,
  rulerEnabled,
  symmetryMode,
  perspectiveMode,
  onUpdateBrush,
  onToggleStylusOnly,
  onToggleRuler,
  onCycleSymmetry,
  onCyclePerspective,
}) => {
  return (
    <div className="p-3.5 space-y-4">
      {/* Active tool readout */}
      <div className="rounded-xl bg-[#EFECE5] border border-[#DCD6CA] px-3 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B655C]">
          Active Tool
        </p>
        <p className="text-sm font-semibold text-[#1B1917]">{TOOL_LABELS[activeTool] ?? activeTool}</p>
        <p className="text-[11px] text-[#5F5A52] truncate mt-0.5">{activeBrushName}</p>
      </div>

      {/* Quick Brush Sliders */}
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-[#23211E]">Size</span>
            <span className="font-mono text-[#5F5A52]">{Math.round(brushSettings.size)} px</span>
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            value={sizeToSlider(brushSettings.size)}
            onChange={(e) => onUpdateBrush({ size: sliderToSize(Number(e.target.value)) })}
            className="w-full accent-[#8C6F4D] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-[#23211E]">Opacity</span>
            <span className="font-mono text-[#5F5A52]">{Math.round(brushSettings.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(brushSettings.opacity * 100)}
            onChange={(e) => onUpdateBrush({ opacity: Number(e.target.value) / 100 })}
            className="w-full accent-[#8C6F4D] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-[#23211E]">Stabilization</span>
            <span className="font-mono text-[#5F5A52]">{Math.round(brushSettings.stabilization * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={90}
            value={Math.round(brushSettings.stabilization * 100)}
            onChange={(e) => onUpdateBrush({ stabilization: Number(e.target.value) / 100 })}
            className="w-full accent-[#8C6F4D] cursor-pointer"
          />
        </div>
      </div>

      {/* Tablet & Guide Toggles */}
      <div className="space-y-2 pt-1 border-t border-[#DCD6CA]">
        <button
          type="button"
          onClick={onToggleStylusOnly}
          className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
            stylusOnlyMode
              ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
              : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#23211E] hover:bg-[#EFECE5] card-shine-sm'
          }`}
        >
          <span className="flex items-center gap-2">
            <PenTool className="w-4 h-4" />
            Stylus Palm Rejection
          </span>
          <span className="text-[10px] font-mono uppercase">{stylusOnlyMode ? 'On' : 'Off'}</span>
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onToggleRuler}
            className={`min-h-[40px] px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              rulerEnabled
                ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#23211E] hover:bg-[#EFECE5]'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Ruler</span>
          </button>

          <button
            type="button"
            onClick={onCycleSymmetry}
            className={`min-h-[40px] px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              symmetryMode !== 'off'
                ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#23211E] hover:bg-[#EFECE5]'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span className="capitalize">{symmetryMode === 'off' ? 'Sym' : symmetryMode}</span>
          </button>

          <button
            type="button"
            onClick={onCyclePerspective}
            className={`min-h-[40px] px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              perspectiveMode !== 'off'
                ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#23211E] hover:bg-[#EFECE5]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>{perspectiveMode === 'off' ? 'Persp' : perspectiveMode}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
