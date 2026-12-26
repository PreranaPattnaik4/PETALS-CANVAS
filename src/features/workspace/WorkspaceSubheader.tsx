import React, { useRef, useState } from 'react';
import {
  SlidersHorizontal,
  X,
  GripVertical,
  PanelLeft,
  PanelRight,
  RotateCcw,
} from 'lucide-react';
import { PanelId, PANEL_META_MAP, WorkspaceLayout } from '../../types/workspace';
import { getPanelIcon } from './panelIcons';

interface WorkspaceSubheaderProps {
  layout: WorkspaceLayout;
  activePresetName: string;
  onTogglePanel: (id: PanelId) => void;
  onReorderSubheader: (fromIndex: number, toIndex: number) => void;
  onRemoveFromSubheader: (id: PanelId) => void;
  onOpenCustomize: () => void;
  onToggleLeftDock: () => void;
  onToggleRightDock: () => void;
  onResetWorkspace: () => void;
  onStartPanelDrag?: (id: PanelId, clientX: number, clientY: number) => void;
}

export const WorkspaceSubheader: React.FC<WorkspaceSubheaderProps> = ({
  layout,
  activePresetName,
  onTogglePanel,
  onReorderSubheader,
  onRemoveFromSubheader,
  onOpenCustomize,
  onToggleLeftDock,
  onToggleRightDock,
  onResetWorkspace,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [dragGhost, setDragGhost] = useState<{ id: PanelId; x: number; y: number } | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pointerStateRef = useRef<{
    index: number;
    id: PanelId;
    startX: number;
    startY: number;
    dragging: boolean;
    pointerId: number;
    longPressTimer: number | null;
  } | null>(null);

  const isPanelActive = (id: PanelId): boolean => {
    const p = layout.panels[id];
    if (!p || !p.visible) return false;
    if (p.zone === 'floating') return true;
    if (p.zone === 'left' && layout.leftDockCollapsed) return false;
    if (p.zone === 'right' && layout.rightDockCollapsed) return false;
    const activeInGroup = layout.activeTabByGroup[p.groupId];
    return !activeInGroup || activeInGroup === id;
  };

  const computeDropIndex = (clientX: number): number => {
    const refs = itemRefs.current;
    for (let i = 0; i < layout.subheaderItems.length; i++) {
      const el = refs[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) {
        return i;
      }
    }
    return layout.subheaderItems.length;
  };

  const beginDragTracking = (index: number, id: PanelId, startX: number, startY: number, pointerId: number, immediate: boolean) => {
    const clearTimer = () => {
      if (pointerStateRef.current?.longPressTimer != null) {
        window.clearTimeout(pointerStateRef.current.longPressTimer);
      }
    };

    const activateDrag = (x: number, y: number) => {
      if (!pointerStateRef.current) return;
      pointerStateRef.current.dragging = true;
      setDragIdx(index);
      setDropIdx(computeDropIndex(x));
      setDragGhost({ id, x, y });
    };

    pointerStateRef.current = {
      index,
      id,
      startX,
      startY,
      dragging: immediate,
      pointerId,
      longPressTimer: immediate
        ? null
        : window.setTimeout(() => {
            if (pointerStateRef.current && !pointerStateRef.current.dragging) {
              activateDrag(pointerStateRef.current.startX, pointerStateRef.current.startY);
            }
          }, 260),
    };

    if (immediate) {
      activateDrag(startX, startY);
    }

    const handleMove = (ev: PointerEvent) => {
      const st = pointerStateRef.current;
      if (!st || ev.pointerId !== st.pointerId) return;
      const dist = Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY);
      if (!st.dragging && dist > 9) {
        clearTimer();
        st.dragging = true;
        setDragIdx(st.index);
      }
      if (st.dragging) {
        ev.preventDefault();
        setDropIdx(computeDropIndex(ev.clientX));
        setDragGhost({ id: st.id, x: ev.clientX, y: ev.clientY });
      }
    };

    const handleUp = (ev: PointerEvent) => {
      const st = pointerStateRef.current;
      clearTimer();
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);

      if (st && ev.pointerId === st.pointerId) {
        if (st.dragging) {
          const rawTarget = computeDropIndex(ev.clientX);
          const adjusted = rawTarget > st.index ? rawTarget - 1 : rawTarget;
          if (adjusted !== st.index && adjusted >= 0 && adjusted < layout.subheaderItems.length) {
            onReorderSubheader(st.index, adjusted);
          }
        } else {
          if (!editMode) {
            onTogglePanel(st.id);
          }
        }
      }
      pointerStateRef.current = null;
      setDragIdx(null);
      setDropIdx(null);
      setDragGhost(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const hasLeftVisible = Object.values(layout.panels).some((p) => p.visible && p.zone === 'left');
  const hasRightVisible = Object.values(layout.panels).some((p) => p.visible && p.zone === 'right');

  return (
    <div
      className="h-[52px] shrink-0 bg-[#FAF8F4] border-b border-[#DCD6CA] px-2.5 flex items-center gap-2 select-none z-20"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Left Dock quick toggle */}
      <button
        type="button"
        onClick={onToggleLeftDock}
        disabled={!hasLeftVisible}
        className={`min-w-[38px] min-h-[38px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
          !hasLeftVisible
            ? 'opacity-35 border-transparent text-[#6B655C] cursor-not-allowed'
            : !layout.leftDockCollapsed
            ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4] cursor-pointer'
            : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] cursor-pointer'
        }`}
        title={hasLeftVisible ? (layout.leftDockCollapsed ? 'Expand Left Dock' : 'Collapse Left Dock') : 'No panels docked left'}
      >
        <PanelLeft className="w-4 h-4" />
      </button>

      {/* Scrollable Subheader Panel Strip */}
      <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
        {layout.subheaderItems.length === 0 ? (
          <span className="text-xs text-[#6B655C] px-2">
            No panels pinned — open Customize to add studio panels.
          </span>
        ) : (
          layout.subheaderItems.map((id, idx) => {
            const meta = PANEL_META_MAP[id];
            if (!meta) return null;
            const active = isPanelActive(id);
            const isDragging = dragIdx === idx;
            const showDropBefore = dragIdx !== null && dropIdx === idx && dragIdx !== idx;

            const isBlueFeature = id === 'drawing-guides' || id === 'page-assist';

            return (
              <div
                key={id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                className="relative flex items-center shrink-0"
              >
                {showDropBefore && (
                  <div className="absolute -left-1 top-1 bottom-1 w-[3px] rounded-full bg-[#8C6F4D] z-10 pointer-events-none" />
                )}
                <div
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).closest('button[data-remove="true"]')) return;
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    beginDragTracking(idx, id, e.clientX, e.clientY, e.pointerId, editMode);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onTogglePanel(id);
                    }
                  }}
                  title={`${meta.label} — click to toggle, drag to reorder`}
                  className={`min-h-[38px] rounded-xl border flex items-center gap-1.5 transition-all touch-none ${
                    layout.showSubheaderLabels ? 'px-2.5' : 'px-2.5 justify-center'
                  } ${
                    isDragging
                      ? 'opacity-40 scale-95 border-[#2563EB] bg-[#EFF6FF]'
                      : isBlueFeature
                      ? active
                        ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm cursor-grab active:cursor-grabbing'
                        : 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-grab active:cursor-grabbing card-shine-sm'
                      : active
                      ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4] shadow-sm cursor-grab active:cursor-grabbing'
                      : 'bg-[#EFECE5]/80 border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] cursor-grab active:cursor-grabbing card-shine-sm'
                  }`}
                >
                  {editMode && (
                    <GripVertical className={`w-3.5 h-3.5 shrink-0 ${active ? (isBlueFeature ? 'text-blue-100' : 'text-[#DCD6CA]') : isBlueFeature ? 'text-[#2563EB]' : 'text-[#8C6F4D]'}`} />
                  )}
                  {getPanelIcon(id, 'w-4 h-4 shrink-0')}
                  {layout.showSubheaderLabels && (
                    <span className="text-[12px] font-semibold whitespace-nowrap">{meta.shortLabel}</span>
                  )}
                  {editMode && (
                    <button
                      type="button"
                      data-remove="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFromSubheader(id);
                      }}
                      className={`ml-0.5 w-5 h-5 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                        active ? 'hover:bg-white/20 text-[#FAF8F4]' : 'hover:bg-black/10 text-[#5F5A52]'
                      }`}
                      title={`Remove ${meta.label} from subheader`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {dragIdx !== null && dropIdx === layout.subheaderItems.length && (
          <div className="w-[3px] h-7 rounded-full bg-[#8C6F4D] shrink-0" />
        )}
      </div>

      {/* Right actions: Preset badge, Edit toggle, Customize, Reset, Right Dock toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="hidden xl:inline-flex items-center px-2.5 h-[32px] rounded-lg bg-[#EFECE5] border border-[#DCD6CA] text-[11px] font-semibold text-[#5F5A52] max-w-[140px] truncate">
          {activePresetName}
        </span>

        <button
          type="button"
          onClick={() => setEditMode((v) => !v)}
          className={`hidden sm:inline-flex min-h-[38px] px-2.5 rounded-xl border text-[12px] font-semibold items-center gap-1.5 transition-colors cursor-pointer ${
            editMode
              ? 'bg-[#8C6F4D] border-[#8C6F4D] text-[#FAF8F4]'
              : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6]'
          }`}
          title="Rearrange or remove subheader panels"
        >
          <GripVertical className="w-3.5 h-3.5" />
          <span>{editMode ? 'Done' : 'Arrange'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCustomize}
          className="min-h-[38px] px-3 rounded-xl bg-[#2B2825] text-[#FAF8F4] hover:bg-[#1B1917] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer card-shine-sm"
          title="Customize Workspace & Presets"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Customize</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setEditMode(false);
            onResetWorkspace();
          }}
          className="min-h-[38px] px-2.5 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer card-shine-sm shrink-0"
          title="Restore Default Mode (reset panels & subheader)"
          aria-label="Restore Default Mode"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#8C6F4D]" />
          <span className="hidden sm:inline">Default</span>
        </button>

        <button
          type="button"
          onClick={onToggleRightDock}
          disabled={!hasRightVisible}
          className={`min-w-[38px] min-h-[38px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
            !hasRightVisible
              ? 'opacity-35 border-transparent text-[#6B655C] cursor-not-allowed'
              : !layout.rightDockCollapsed
              ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4] cursor-pointer'
              : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] cursor-pointer'
          }`}
          title={hasRightVisible ? (layout.rightDockCollapsed ? 'Expand Right Dock' : 'Collapse Right Dock') : 'No panels docked right'}
        >
          <PanelRight className="w-4 h-4" />
        </button>
      </div>

      {/* Floating drag preview chip */}
      {dragGhost && (
        <div
          className="fixed z-[120] pointer-events-none px-3 py-2 rounded-xl bg-[#2B2825] text-[#FAF8F4] shadow-xl border border-[#8C6F4D] flex items-center gap-2 text-xs font-semibold -translate-x-1/2 -translate-y-1/2"
          style={{ left: dragGhost.x, top: dragGhost.y }}
        >
          {getPanelIcon(dragGhost.id, 'w-4 h-4')}
          <span>{PANEL_META_MAP[dragGhost.id]?.shortLabel}</span>
        </div>
      )}
    </div>
  );
};
