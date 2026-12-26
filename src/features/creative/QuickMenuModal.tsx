import React, { useState } from 'react';
import { X, Settings2, Check } from 'lucide-react';
import { QUICK_MENU_ACTIONS, QuickMenuActionId } from '../../types/creative';

interface QuickMenuModalProps {
  open: boolean;
  centerX?: number;
  centerY?: number;
  slots: QuickMenuActionId[];
  onClose: () => void;
  onExecuteAction: (action: QuickMenuActionId) => void;
  onUpdateSlot: (slotIndex: number, action: QuickMenuActionId) => void;
}

export const QuickMenuModal: React.FC<QuickMenuModalProps> = ({
  open,
  centerX,
  centerY,
  slots,
  onClose,
  onExecuteAction,
  onUpdateSlot,
}) => {
  const [editingSlot, setEditingSlot] = useState<number | null>(null);

  if (!open) return null;

  const radius = 132;
  const cx = centerX ?? (typeof window !== 'undefined' ? window.innerWidth / 2 : 500);
  const cy = centerY ?? (typeof window !== 'undefined' ? window.innerHeight / 2 : 380);
  const safeCx = Math.max(195, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1000) - 195, cx));
  const safeCy = Math.max(195, Math.min((typeof window !== 'undefined' ? window.innerHeight : 760) - 195, cy));

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/25 backdrop-blur-[1px]"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          setEditingSlot(null);
          onClose();
        }
      }}
    >
      {/* Radial ring */}
      <div
        className="fixed -translate-x-1/2 -translate-y-1/2"
        style={{ left: safeCx, top: safeCy }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Subtle circular halo */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#93C5FD]/90 bg-[#EFF6FF]/65 pointer-events-none"
          style={{ width: radius * 2 + 86, height: radius * 2 + 86 }}
        />

        {/* Center close / configure button */}
        <button
          type="button"
          onClick={() => {
            if (editingSlot !== null) setEditingSlot(null);
            else onClose();
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-[#2563EB] text-white border-2 border-[#EFF6FF] shadow-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:bg-[#1D4ED8]"
          title="Close QuickMenu"
        >
          <X className="w-5 h-5" />
          <span className="text-[9px] font-semibold uppercase tracking-wide">Close</span>
        </button>

        {/* 8 radial slots */}
        {slots.slice(0, 8).map((actionId, idx) => {
          const angle = (idx / 8) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const meta = QUICK_MENU_ACTIONS.find((a) => a.id === actionId);
          const isEditing = editingSlot === idx;

          return (
            <div
              key={`${idx}_${actionId}`}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: x, top: y }}
            >
              <button
                type="button"
                onClick={() => {
                  if (editingSlot !== null) {
                    setEditingSlot(idx);
                    return;
                  }
                  onExecuteAction(actionId);
                  onClose();
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setEditingSlot(idx);
                }}
                className={`min-w-[96px] min-h-[44px] px-3 rounded-2xl border text-xs font-bold shadow-md transition-transform hover:scale-105 cursor-pointer card-shine-sm flex items-center justify-center ${
                  isEditing
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                }`}
              >
                {meta?.shortLabel ?? actionId}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Customize Bar */}
      <div
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[140] max-w-[94vw] rounded-2xl bg-[#EFF6FF] border border-[#93C5FD] shadow-2xl px-4 py-3 flex flex-col gap-2"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A8A]">
            <Settings2 className="w-4 h-4 text-[#2563EB]" />
            <span>
              {editingSlot !== null
                ? `Assign Slot ${editingSlot + 1}`
                : 'QuickMenu — Right-click a slot or tap Customize'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditingSlot(editingSlot !== null ? null : 0)}
            className="min-h-[34px] px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            {editingSlot !== null ? 'Done' : 'Customize Slots'}
          </button>
        </div>

        {editingSlot !== null && (
          <div className="flex flex-wrap gap-1.5 max-w-[680px]">
            {QUICK_MENU_ACTIONS.map((action) => {
              const selected = slots[editingSlot] === action.id;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => onUpdateSlot(editingSlot, action.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                    selected
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-[#BFDBFE] text-[#1E40AF] hover:bg-[#DBEAFE]'
                  }`}
                >
                  {selected && <Check className="w-3 h-3" />}
                  <span>{action.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
