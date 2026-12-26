import React from 'react';
import { BrushCategory, BrushDefinition } from '../../../types/studio';
import { BRUSH_CATEGORIES } from '../../../engines/brushRegistry';

interface MediaLibraryPanelProps {
  allBrushes: BrushDefinition[];
  activeCategory: BrushCategory | 'all';
  onSelectCategory: (cat: BrushCategory | 'all') => void;
}

export const MediaLibraryPanel: React.FC<MediaLibraryPanelProps> = ({
  allBrushes,
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <div className="space-y-3 text-xs">
      <p className="text-[11px] text-[#6B655C] leading-snug">
        Switch directly between all 13 dedicated traditional media engines.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`card-shine-sm p-3 rounded-xl border text-left cursor-pointer transition-colors min-h-[54px] ${
            activeCategory === 'all'
              ? 'border-[#8C6F4D] bg-[#EFE9DD] text-[#1B1917]'
              : 'border-[#E0DAD0] bg-[#FFFFFF] text-[#4F4A43] hover:bg-[#F5F2EC]'
          }`}
        >
          <div className="font-semibold text-xs text-[#1B1917]">All Media</div>
          <div className="text-[10px] text-[#6B655C] font-mono-num mt-0.5">
            {allBrushes.length} brushes
          </div>
        </button>

        {BRUSH_CATEGORIES.map((cat) => {
          const count = allBrushes.filter((b) => b.category === cat.id).length;
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`card-shine-sm p-3 rounded-xl border text-left cursor-pointer transition-colors min-h-[54px] ${
                active
                  ? 'border-[#8C6F4D] bg-[#EFE9DD] text-[#1B1917]'
                  : 'border-[#E0DAD0] bg-[#FFFFFF] text-[#4F4A43] hover:bg-[#F5F2EC]'
              }`}
            >
              <div className="font-semibold text-xs text-[#1B1917] truncate">{cat.shortName}</div>
              <div className="text-[10px] text-[#6B655C] font-mono-num mt-0.5">
                {count} {count === 1 ? 'brush' : 'brushes'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
