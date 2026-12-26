import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  PanelLeft,
  PanelRight,
  ExternalLink,
  X,
  GripHorizontal,
  Layers2,
  SplitSquareVertical,
} from 'lucide-react';
import {
  DockZone,
  PanelId,
  PANEL_META_MAP,
  PanelPlacement,
  WorkspaceLayout,
} from '../../types/workspace';
import { getPanelIcon } from './panelIcons';

interface ActivePanelDrag {
  panelId: PanelId;
  pointerX: number;
  pointerY: number;
  dropZone: DockZone;
}

interface DockColumnProps {
  side: 'left' | 'right';
  layout: WorkspaceLayout;
  renderPanelContent: (id: PanelId) => React.ReactNode;
  onSelectTab: (groupId: string, panelId: PanelId) => void;
  onMovePanelZone: (panelId: PanelId, zone: DockZone) => void;
  onTogglePanelCollapse: (panelId: PanelId) => void;
  onClosePanel: (panelId: PanelId) => void;
  onResizeDock: (side: 'left' | 'right', width: number) => void;
  onSplitGroup: (panelId: PanelId) => void;
  onMergeIntoGroup: (panelId: PanelId, targetGroupId: string) => void;
  onStartPanelDrag: (panelId: PanelId, clientX: number, clientY: number) => void;
}

export const DockColumn: React.FC<DockColumnProps> = ({
  side,
  layout,
  renderPanelContent,
  onSelectTab,
  onMovePanelZone,
  onTogglePanelCollapse,
  onClosePanel,
  onResizeDock,
  onSplitGroup,
  onMergeIntoGroup,
  onStartPanelDrag,
}) => {
  const collapsed = side === 'left' ? layout.leftDockCollapsed : layout.rightDockCollapsed;
  const width = side === 'left' ? layout.leftDockWidth : layout.rightDockWidth;

  const visiblePanels = Object.values(layout.panels)
    .filter((p) => p.visible && p.zone === side)
    .sort((a, b) => a.order - b.order);

  if (collapsed || visiblePanels.length === 0) return null;

  // Group panels by groupId preserving order of first appearance
  const groupOrder: string[] = [];
  const groups = new Map<string, PanelPlacement[]>();
  for (const p of visiblePanels) {
    if (!groups.has(p.groupId)) {
      groupOrder.push(p.groupId);
      groups.set(p.groupId, []);
    }
    groups.get(p.groupId)!.push(p);
  }

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: PointerEvent) => {
      const delta = side === 'left' ? ev.clientX - startX : startX - ev.clientX;
      const next = Math.max(228, Math.min(460, Math.round(startW + delta)));
      onResizeDock(side, next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <aside
      className={`relative shrink-0 bg-[#F5F2EC] flex flex-col min-h-0 overflow-hidden z-10 ${
        side === 'left' ? 'border-r border-[#DCD6CA]' : 'border-l border-[#DCD6CA]'
      }`}
      style={{ width: `${width}px` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Inner resize handle */}
      <div
        onPointerDown={startResize}
        title="Drag to resize dock"
        className={`absolute top-0 bottom-0 w-[7px] z-30 cursor-col-resize hover:bg-[#8C6F4D]/35 active:bg-[#8C6F4D]/55 transition-colors touch-none ${
          side === 'left' ? '-right-[3px]' : '-left-[3px]'
        }`}
      />

      {/* Stacked tab groups */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden divide-y divide-[#DCD6CA]">
        {groupOrder.map((groupId, gIdx) => {
          const tabs = groups.get(groupId)!;
          const activeId =
            tabs.find((t) => t.id === layout.activeTabByGroup[groupId])?.id ?? tabs[0].id;
          const activePlacement = layout.panels[activeId];
          const isGroupCollapsed = activePlacement.collapsed;
          const otherGroupId = groupOrder.find((id) => id !== groupId);

          return (
            <section
              key={groupId}
              className={`flex flex-col min-h-0 bg-[#FAF8F4] ${
                isGroupCollapsed ? 'shrink-0' : 'flex-1'
              }`}
            >
              {/* Tab Group Header */}
              <div className="shrink-0 flex items-center justify-between gap-1 px-1.5 py-1 bg-[#EFECE5] border-b border-[#DCD6CA]">
                {/* Tabs */}
                <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {tabs.map((tab) => {
                    const meta = PANEL_META_MAP[tab.id];
                    const selected = tab.id === activeId;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => onSelectTab(groupId, tab.id)}
                        onPointerDown={(e) => {
                          if (e.button !== 0 && e.pointerType === 'mouse') return;
                          const sx = e.clientX;
                          const sy = e.clientY;
                          const pid = e.pointerId;
                          const onMove = (ev: PointerEvent) => {
                            if (ev.pointerId !== pid) return;
                            if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 12) {
                              cleanup();
                              onStartPanelDrag(tab.id, ev.clientX, ev.clientY);
                            }
                          };
                          const cleanup = () => {
                            window.removeEventListener('pointermove', onMove);
                            window.removeEventListener('pointerup', cleanup);
                            window.removeEventListener('pointercancel', cleanup);
                          };
                          window.addEventListener('pointermove', onMove);
                          window.addEventListener('pointerup', cleanup);
                          window.addEventListener('pointercancel', cleanup);
                        }}
                        className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-grab active:cursor-grabbing ${
                          selected
                            ? 'bg-[#2B2825] text-[#FAF8F4]'
                            : 'bg-transparent text-[#5F5A52] hover:bg-[#E5E0D6] hover:text-[#1B1917]'
                        }`}
                        title={`${meta.label} (drag to move or float)`}
                      >
                        {getPanelIcon(tab.id, 'w-3.5 h-3.5 shrink-0')}
                        <span>{meta.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Group / Active Tab Quick Controls */}
                <div className="flex items-center gap-0.5 shrink-0">
                  {tabs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onSplitGroup(activeId)}
                      className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
                      title="Split tab into separate stack"
                    >
                      <SplitSquareVertical className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {otherGroupId && gIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => onMergeIntoGroup(activeId, otherGroupId)}
                      className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
                      title="Merge tab with another group"
                    >
                      <Layers2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onMovePanelZone(activeId, side === 'left' ? 'right' : 'left')}
                    className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
                    title={side === 'left' ? 'Move to Right Dock' : 'Move to Left Dock'}
                  >
                    {side === 'left' ? (
                      <PanelRight className="w-3.5 h-3.5" />
                    ) : (
                      <PanelLeft className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onMovePanelZone(activeId, 'floating')}
                    className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
                    title="Detach as Floating Window"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onTogglePanelCollapse(activeId)}
                    className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
                    title={isGroupCollapsed ? 'Expand Panel' : 'Collapse Panel'}
                  >
                    {isGroupCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onClosePanel(activeId)}
                    className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    title="Hide Panel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Active Tab Body */}
              {!isGroupCollapsed && (
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
                  {renderPanelContent(activeId)}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
};

interface FloatingPanelWindowProps {
  placement: PanelPlacement;
  content: React.ReactNode;
  onBringToFront: (id: PanelId) => void;
  onMove: (id: PanelId, x: number, y: number) => void;
  onResize: (id: PanelId, width: number, height: number) => void;
  onDock: (id: PanelId, zone: 'left' | 'right') => void;
  onToggleCollapse: (id: PanelId) => void;
  onClose: (id: PanelId) => void;
}

export const FloatingPanelWindow: React.FC<FloatingPanelWindowProps> = ({
  placement,
  content,
  onBringToFront,
  onMove,
  onResize,
  onDock,
  onToggleCollapse,
  onClose,
}) => {
  const meta = PANEL_META_MAP[placement.id];
  const winRef = useRef<HTMLDivElement>(null);

  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();
    onBringToFront(placement.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = placement.x;
    const origY = placement.y;

    const onMoveEv = (ev: PointerEvent) => {
      const maxX = Math.max(20, window.innerWidth - Math.min(placement.width, 180));
      const maxY = Math.max(60, window.innerHeight - 60);
      const nextX = Math.max(8, Math.min(maxX, Math.round(origX + (ev.clientX - startX))));
      const nextY = Math.max(56, Math.min(maxY, Math.round(origY + (ev.clientY - startY))));
      onMove(placement.id, nextX, nextY);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMoveEv);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMoveEv);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onBringToFront(placement.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = placement.width;
    const origH = placement.height;

    const onMoveEv = (ev: PointerEvent) => {
      const nextW = Math.max(240, Math.min(540, Math.round(origW + (ev.clientX - startX))));
      const nextH = Math.max(180, Math.min(window.innerHeight - 120, Math.round(origH + (ev.clientY - startY))));
      onResize(placement.id, nextW, nextH);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMoveEv);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMoveEv);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={winRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        onBringToFront(placement.id);
      }}
      className="fixed rounded-2xl bg-[#FAF8F4] border border-[#CFC7B9] shadow-[0_14px_38px_rgba(27,25,23,0.16)] flex flex-col overflow-hidden"
      style={{
        left: `${placement.x}px`,
        top: `${placement.y}px`,
        width: `${placement.width}px`,
        height: placement.collapsed ? 'auto' : `${placement.height}px`,
        zIndex: placement.zIndex,
      }}
    >
      {/* Draggable title bar */}
      <div
        onPointerDown={startDrag}
        className="shrink-0 h-[42px] px-2.5 bg-[#EFECE5] border-b border-[#DCD6CA] flex items-center justify-between gap-2 cursor-move select-none touch-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[#8C6F4D] shrink-0" />
          <span className="text-[#8C6F4D] shrink-0">{getPanelIcon(placement.id, 'w-4 h-4')}</span>
          <span className="text-xs font-bold text-[#1B1917] truncate">{meta.label}</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onDock(placement.id, 'left')}
            className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
            title="Dock to Left"
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDock(placement.id, 'right')}
            className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
            title="Dock to Right"
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleCollapse(placement.id)}
            className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-[#1B1917] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
            title={placement.collapsed ? 'Expand' : 'Collapse'}
          >
            {placement.collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onClose(placement.id)}
            className="w-7 h-7 rounded-lg text-[#6B655C] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
            title="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!placement.collapsed && (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden relative">
          {content}
        </div>
      )}

      {/* Resize grip */}
      {!placement.collapsed && (
        <div
          onPointerDown={startResize}
          title="Resize floating panel"
          className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize touch-none flex items-end justify-end p-1"
        >
          <svg viewBox="0 0 12 12" className="w-3 h-3 text-[#8C6F4D]/80" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M11 5L5 11M11 9L9 11" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
};

interface DockDropOverlayProps {
  drag: ActivePanelDrag | null;
}

export const DockDropOverlay: React.FC<DockDropOverlayProps> = ({ drag }) => {
  if (!drag) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[110]">
      {/* Left Dock Zone */}
      <div
        className={`absolute top-[112px] bottom-[62px] left-2 w-[180px] rounded-2xl border-2 border-dashed transition-all flex items-center justify-center ${
          drag.dropZone === 'left'
            ? 'border-[#8C6F4D] bg-[#8C6F4D]/20 text-[#1B1917]'
            : 'border-[#8C6F4D]/35 bg-[#8C6F4D]/5 text-[#6B655C]'
        }`}
      >
        <div className="px-3 py-2 rounded-xl bg-[#FAF8F4]/95 border border-[#DCD6CA] text-xs font-bold flex items-center gap-1.5 shadow-sm">
          <PanelLeft className="w-4 h-4 text-[#8C6F4D]" />
          <span>Dock Left</span>
        </div>
      </div>

      {/* Right Dock Zone */}
      <div
        className={`absolute top-[112px] bottom-[62px] right-2 w-[180px] rounded-2xl border-2 border-dashed transition-all flex items-center justify-center ${
          drag.dropZone === 'right'
            ? 'border-[#8C6F4D] bg-[#8C6F4D]/20 text-[#1B1917]'
            : 'border-[#8C6F4D]/35 bg-[#8C6F4D]/5 text-[#6B655C]'
        }`}
      >
        <div className="px-3 py-2 rounded-xl bg-[#FAF8F4]/95 border border-[#DCD6CA] text-xs font-bold flex items-center gap-1.5 shadow-sm">
          <PanelRight className="w-4 h-4 text-[#8C6F4D]" />
          <span>Dock Right</span>
        </div>
      </div>

      {/* Center Float Indicator */}
      {drag.dropZone === 'floating' && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-2.5 rounded-2xl bg-[#2B2825]/90 text-[#FAF8F4] text-xs font-bold flex items-center gap-2 shadow-xl border border-[#8C6F4D]">
          <ExternalLink className="w-4 h-4 text-[#DCD6CA]" />
          <span>Release to Float Window</span>
        </div>
      )}

      {/* Dragging chip */}
      <div
        className="fixed px-3 py-2 rounded-xl bg-[#2B2825] text-[#FAF8F4] shadow-xl border border-[#8C6F4D] flex items-center gap-2 text-xs font-semibold -translate-x-1/2 -translate-y-1/2"
        style={{ left: drag.pointerX, top: drag.pointerY }}
      >
        {getPanelIcon(drag.panelId, 'w-4 h-4')}
        <span>{PANEL_META_MAP[drag.panelId]?.label}</span>
      </div>
    </div>
  );
};

export function usePanelDragController(
  onDropPanel: (panelId: PanelId, zone: DockZone, dropX: number, dropY: number) => void
) {
  const [drag, setDrag] = useState<ActivePanelDrag | null>(null);

  const startDrag = (panelId: PanelId, clientX: number, clientY: number) => {
    const computeZone = (x: number): DockZone => {
      if (x < 190) return 'left';
      if (x > window.innerWidth - 190) return 'right';
      return 'floating';
    };

    setDrag({ panelId, pointerX: clientX, pointerY: clientY, dropZone: computeZone(clientX) });

    const onMove = (ev: PointerEvent) => {
      ev.preventDefault();
      setDrag({
        panelId,
        pointerX: ev.clientX,
        pointerY: ev.clientY,
        dropZone: computeZone(ev.clientX),
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const zone = computeZone(ev.clientX);
      setDrag(null);
      onDropPanel(panelId, zone, ev.clientX, ev.clientY);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return { drag, startDrag };
}
