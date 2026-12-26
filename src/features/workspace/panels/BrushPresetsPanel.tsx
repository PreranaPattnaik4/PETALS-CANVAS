import React, { useState } from 'react';
import { Star, Plus } from 'lucide-react';
import { BrushDefinition, BrushSettings, PaperSettings } from '../../../types/studio';
import { BrushPreviewCanvas } from '../../../components/BrushPreviewCanvas';

interface BrushPresetsPanelProps {
  allBrushes: BrushDefinition[];
  favouriteBrushIds: string[];
  activeBrushId: string;
  activeBrushName: string;
  foregroundColor: string;
  paper: PaperSettings;
  brushSettingsMap: Record<string, BrushSettings>;
  onSelectBrush: (brush: BrushDefinition) => void;
  onToggleFavourite: (id: string) => void;
  onSaveCustomPreset: (name: string) => void;
}

export const BrushPresetsPanel: React.FC<BrushPresetsPanelProps> = ({
  allBrushes,
  favouriteBrushIds,
  activeBrushId,
  activeBrushName,
  foregroundColor,
  paper,
  brushSettingsMap,
  onSelectBrush,
  onToggleFavourite,
  onSaveCustomPreset,
}) => {
  const [name, setName] = useState('');
  const favs = allBrushes.filter((b) => favouriteBrushIds.includes(b.id));
  const customs = allBrushes.filter((b) => b.isCustom);

  return (
    <div className="space-y-4 text-xs">
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onSaveCustomPreset(name.trim() || `${activeBrushName} Preset`);
          setName('');
        }}
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Save current brush as..."
          className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-2.5 text-xs text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1B1917] cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
      </form>

      <section className="space-y-2">
        <div className="font-semibold text-[#5F5A52]">Favourite Brushes ({favs.length})</div>
        {favs.length === 0 ? (
          <p className="text-[11px] text-[#7B746A]">Star any brush to pin it here for instant access.</p>
        ) : (
          <div className="space-y-2">
            {favs.map((brush) => (
              <div
                key={brush.id}
                onClick={() => onSelectBrush(brush)}
                className={`card-shine-sm rounded-xl border p-2.5 space-y-1.5 cursor-pointer ${
                  activeBrushId === brush.id
                    ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                    : 'border-[#E0DAD0] bg-[#FFFFFF] hover:bg-[#F5F2EC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#1B1917] truncate">{brush.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavourite(brush.id);
                    }}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#8C6F4D] hover:bg-[#E7E2D8] cursor-pointer"
                    aria-label={`Remove ${brush.name} from favourites`}
                  >
                    <Star className="w-3.5 h-3.5" fill="currentColor" />
                  </button>
                </div>
                <BrushPreviewCanvas
                  brush={brush}
                  settings={brushSettingsMap[brush.id] ?? brush.defaultSettings}
                  color={foregroundColor}
                  paperColor={paper.transparent ? '#F7F3EB' : paper.color}
                  paperSurface={paper.surface}
                  width={230}
                  height={32}
                  className="w-full"
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {customs.length > 0 && (
        <section className="space-y-2 pt-2 border-t border-[#E5E0D6]">
          <div className="font-semibold text-[#5F5A52]">Custom Presets ({customs.length})</div>
          <div className="space-y-2">
            {customs.map((brush) => (
              <button
                key={brush.id}
                type="button"
                onClick={() => onSelectBrush(brush)}
                className={`card-shine-sm w-full rounded-xl border p-2.5 text-left cursor-pointer ${
                  activeBrushId === brush.id
                    ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                    : 'border-[#E0DAD0] bg-[#FFFFFF] hover:bg-[#F5F2EC]'
                }`}
              >
                <div className="font-medium text-[#1B1917] truncate">{brush.name}</div>
                <div className="text-[10px] text-[#6B655C] font-mono-num">
                  {Math.round((brushSettingsMap[brush.id] ?? brush.defaultSettings).size)}px · {brush.category}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
