import React from 'react';
import { Undo2, Redo2, Clock } from 'lucide-react';
import { HistoryLogItem } from '../../../types/workspace';

interface HistoryPanelProps {
  items: HistoryLogItem[];
  undoCount: number;
  redoCount: number;
  onUndo: () => void;
  onRedo: () => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  items,
  undoCount,
  redoCount,
  onUndo,
  onRedo,
}) => {
  return (
    <div className="p-3.5 space-y-3">
      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onUndo}
          disabled={undoCount === 0}
          className="min-h-[42px] px-3 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer card-shine-sm"
        >
          <Undo2 className="w-4 h-4" />
          <span>Undo ({undoCount})</span>
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={redoCount === 0}
          className="min-h-[42px] px-3 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer card-shine-sm"
        >
          <Redo2 className="w-4 h-4" />
          <span>Redo ({redoCount})</span>
        </button>
      </div>

      {/* Recent actions list */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6B655C] px-1">
          <span>Session History</span>
          <span>{items.length}</span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl bg-[#EFECE5]/70 border border-dashed border-[#DCD6CA] p-5 text-center space-y-1.5">
            <Clock className="w-5 h-5 mx-auto text-[#8C6F4D]/70" />
            <p className="text-xs font-medium text-[#5F5A52]">No strokes recorded yet</p>
            <p className="text-[11px] text-[#6B655C]">
              Every brush stroke, layer edit, and transform will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
            {items.map((entry, idx) => (
              <div
                key={entry.id}
                className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                  idx === 0
                    ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                    : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#23211E]'
                }`}
              >
                <span className="font-medium truncate">{entry.label}</span>
                <span
                  className={`font-mono text-[10px] shrink-0 ${
                    idx === 0 ? 'text-[#DCD6CA]' : 'text-[#6B655C]'
                  }`}
                >
                  {formatTime(entry.time)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
