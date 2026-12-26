import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PaperSettings, PaperSurfaceId } from '../../../types/studio';
import { PAPER_SURFACES } from '../../../utils/paperTexture';

interface PaperTexturePanelProps {
  paper: PaperSettings;
  onChangePaper: (next: PaperSettings) => void;
}

export const PaperTexturePanel: React.FC<PaperTexturePanelProps> = ({
  paper,
  onChangePaper,
}) => {
  const update = (patch: Partial<PaperSettings>) => {
    onChangePaper({ ...paper, ...patch });
  };

  const selectSurface = (surfaceId: PaperSurfaceId) => {
    const spec = PAPER_SURFACES.find((s) => s.id === surfaceId);
    if (!spec) return;
    onChangePaper({
      ...paper,
      surface: spec.id,
      grainIntensity: spec.defaultGrain,
      roughness: spec.defaultRoughness,
      color: paper.transparent ? paper.color : spec.defaultColor,
    });
  };

  return (
    <div className="p-3.5 space-y-4">
      {/* Visibility & Transparency */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => update({ visible: !paper.visible })}
          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            paper.visible
              ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
              : 'bg-[#EFECE5] border-[#DCD6CA] text-[#5F5A52] hover:bg-[#E5E0D6]'
          }`}
        >
          {paper.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{paper.visible ? 'Grain On' : 'Grain Off'}</span>
        </button>

        <button
          type="button"
          onClick={() => update({ transparent: !paper.transparent })}
          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            paper.transparent
              ? 'bg-[#8C6F4D] border-[#8C6F4D] text-[#FAF8F4]'
              : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6]'
          }`}
        >
          <span>{paper.transparent ? 'Transparent' : 'Solid Paper'}</span>
        </button>
      </div>

      {/* Paper tint swatch */}
      {!paper.transparent && (
        <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#EFECE5] border border-[#DCD6CA]">
          <div>
            <p className="text-xs font-semibold text-[#1B1917]">Paper Tone</p>
            <p className="text-[11px] font-mono text-[#6B655C] uppercase">{paper.color}</p>
          </div>
          <label className="relative w-10 h-10 rounded-lg border border-[#C9C1B3] overflow-hidden cursor-pointer shadow-sm">
            <input
              type="color"
              value={paper.color}
              onChange={(e) => update({ color: e.target.value })}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <span className="block w-full h-full" style={{ backgroundColor: paper.color }} />
          </label>
        </div>
      )}

      {/* Sliders */}
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-[#23211E]">Grain Intensity</span>
            <span className="font-mono text-[#5F5A52]">{Math.round(paper.grainIntensity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(paper.grainIntensity * 100)}
            onChange={(e) => update({ grainIntensity: Number(e.target.value) / 100 })}
            className="w-full accent-[#8C6F4D] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-[#23211E]">Tooth Roughness</span>
            <span className="font-mono text-[#5F5A52]">{Math.round(paper.roughness * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(paper.roughness * 100)}
            onChange={(e) => update({ roughness: Number(e.target.value) / 100 })}
            className="w-full accent-[#8C6F4D] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-[#23211E]">Texture Scale</span>
            <span className="font-mono text-[#5F5A52]">{paper.scale.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={50}
            max={250}
            step={5}
            value={Math.round(paper.scale * 100)}
            onChange={(e) => update({ scale: Number(e.target.value) / 100 })}
            className="w-full accent-[#8C6F4D] cursor-pointer"
          />
        </div>
      </div>

      {/* Surface selector */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655C] px-0.5">
          Paper Surface
        </p>
        <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-0.5">
          {PAPER_SURFACES.map((spec) => {
            const active = paper.surface === spec.id;
            return (
              <button
                key={spec.id}
                type="button"
                onClick={() => selectSurface(spec.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                    : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#23211E] hover:bg-[#EFECE5] card-shine-sm'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-lg border border-black/10 shrink-0"
                  style={{ backgroundColor: spec.defaultColor }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{spec.name}</p>
                  <p
                    className={`text-[10px] truncate ${
                      active ? 'text-[#DCD6CA]' : 'text-[#6B655C]'
                    }`}
                  >
                    Grain {Math.round(spec.defaultGrain * 100)}% · Rough {Math.round(spec.defaultRoughness * 100)}%
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
