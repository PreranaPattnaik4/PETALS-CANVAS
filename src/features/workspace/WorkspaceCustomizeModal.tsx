import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  PanelLeft,
  PanelRight,
  ExternalLink,
  RotateCcw,
  BookmarkPlus,
  Trash2,
  Check,
  Tag,
} from 'lucide-react';
import {
  DockZone,
  PanelId,
  PANEL_META_MAP,
  PANEL_REGISTRY,
  WorkspaceLayout,
  WorkspacePreset,
} from '../../types/workspace';
import { getPanelIcon } from './panelIcons';

type ModalTab = 'presets' | 'subheader' | 'panels';

interface WorkspaceCustomizeModalProps {
  open: boolean;
  layout: WorkspaceLayout;
  presets: WorkspacePreset[];
  activePresetId: string;
  onClose: () => void;
  onApplyPreset: (preset: WorkspacePreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onResetWorkspace: () => void;
  onToggleSubheaderLabels: () => void;
  onAddSubheaderItem: (id: PanelId) => void;
  onRemoveSubheaderItem: (id: PanelId) => void;
  onReorderSubheader: (fromIndex: number, toIndex: number) => void;
  onSetPanelVisibility: (id: PanelId, visible: boolean) => void;
  onMovePanelZone: (id: PanelId, zone: DockZone) => void;
}

export const WorkspaceCustomizeModal: React.FC<WorkspaceCustomizeModalProps> = ({
  open,
  layout,
  presets,
  activePresetId,
  onClose,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onResetWorkspace,
  onToggleSubheaderLabels,
  onAddSubheaderItem,
  onRemoveSubheaderItem,
  onReorderSubheader,
  onSetPanelVisibility,
  onMovePanelZone,
}) => {
  const [tab, setTab] = useState<ModalTab>('presets');
  const [presetName, setPresetName] = useState('');

  if (!open) return null;

  const pinnedSet = new Set(layout.subheaderItems);
  const availableToPin = PANEL_REGISTRY.filter((p) => !pinnedSet.has(p.id));

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[680px] max-h-[86vh] rounded-2xl bg-[#FAF8F4] border border-[#DCD6CA] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCD6CA] flex items-center justify-between gap-3 bg-[#F5F2EC]">
          <div>
            <h2 className="text-base font-bold text-[#1B1917]">Customize Workspace</h2>
            <p className="text-xs text-[#6B655C]">
              Arrange subheader panels, dock or float windows, and save workspace presets.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#DCD6CA] flex items-center gap-2 bg-[#FAF8F4]">
          {(
            [
              { id: 'presets', label: 'Workspace Presets' },
              { id: 'subheader', label: 'Subheader Bar' },
              { id: 'panels', label: 'All Panels & Docks' },
            ] as Array<{ id: ModalTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                  : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'presets' && (
            <>
              {/* Save current layout */}
              <form onSubmit={handleSavePreset} className="p-3.5 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] space-y-2.5">
                <p className="text-xs font-semibold text-[#1B1917]">Save Current Layout as Preset</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="e.g. Botanical Study, Comic Inking..."
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#FAF8F4] border border-[#DCD6CA] text-xs text-[#1B1917] placeholder:text-[#8E867B] focus:outline-none focus:border-[#8C6F4D]"
                  />
                  <button
                    type="submit"
                    disabled={!presetName.trim()}
                    className="min-h-[42px] px-4 rounded-xl bg-[#2B2825] text-[#FAF8F4] hover:bg-[#1B1917] disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    <span>Save Preset</span>
                  </button>
                </div>
              </form>

              {/* Preset list */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {presets.map((preset) => {
                  const active = preset.id === activePresetId;
                  return (
                    <div
                      key={preset.id}
                      className={`p-3.5 rounded-xl border transition-all card-shine-sm flex flex-col justify-between gap-3 ${
                        active
                          ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                          : 'bg-[#FAF8F4] border-[#DCD6CA] text-[#1B1917]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">{preset.name}</span>
                          {!preset.isBuiltIn && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                active ? 'bg-[#8C6F4D] text-[#FAF8F4]' : 'bg-[#EFECE5] text-[#8C6F4D]'
                              }`}
                            >
                              Custom
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[11px] leading-relaxed ${
                            active ? 'text-[#DCD6CA]' : 'text-[#6B655C]'
                          }`}
                        >
                          {preset.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onApplyPreset(preset)}
                          className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#FAF8F4] text-[#1B1917]'
                              : 'bg-[#EFECE5] text-[#23211E] hover:bg-[#E5E0D6]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{active ? 'Active' : 'Apply Layout'}</span>
                        </button>
                        {!preset.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => onDeletePreset(preset.id)}
                            className={`min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                              active
                                ? 'bg-white/10 text-[#FAF8F4] hover:bg-red-500/40'
                                : 'bg-[#EFECE5] text-[#6B655C] hover:text-red-700 hover:bg-red-50'
                            }`}
                            title="Delete Preset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'subheader' && (
            <>
              {/* Toggle labels */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#EFECE5] border border-[#DCD6CA]">
                <div className="flex items-center gap-2.5">
                  <Tag className="w-4 h-4 text-[#8C6F4D]" />
                  <div>
                    <p className="text-xs font-semibold text-[#1B1917]">Show Panel Labels in Subheader</p>
                    <p className="text-[11px] text-[#6B655C]">
                      Hide labels for a compact icon-only strip on smaller tablets.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleSubheaderLabels}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    layout.showSubheaderLabels
                      ? 'bg-[#2B2825] text-[#FAF8F4]'
                      : 'bg-[#FAF8F4] border border-[#DCD6CA] text-[#23211E]'
                  }`}
                >
                  {layout.showSubheaderLabels ? 'Labels On' : 'Icons Only'}
                </button>
              </div>

              {/* Active subheader items */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655C]">
                  Pinned in Subheader ({layout.subheaderItems.length})
                </p>
                <div className="space-y-1.5">
                  {layout.subheaderItems.map((id, idx) => {
                    const meta = PANEL_META_MAP[id];
                    if (!meta) return null;
                    return (
                      <div
                        key={id}
                        className="px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#DCD6CA] flex items-center justify-between gap-2 card-shine-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[#8C6F4D]">{getPanelIcon(id, 'w-4 h-4')}</span>
                          <span className="text-xs font-semibold text-[#1B1917] truncate">{meta.label}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderSubheader(idx, idx - 1)}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-[#EFECE5] text-[#23211E] hover:bg-[#E5E0D6] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                            title="Move Left"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === layout.subheaderItems.length - 1}
                            onClick={() => onReorderSubheader(idx, idx + 1)}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-[#EFECE5] text-[#23211E] hover:bg-[#E5E0D6] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                            title="Move Right"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveSubheaderItem(id)}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-[#EFECE5] text-[#6B655C] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                            title="Remove from Subheader"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Available panels to add */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655C]">
                  Available Panels ({availableToPin.length})
                </p>
                {availableToPin.length === 0 ? (
                  <p className="text-xs text-[#6B655C] italic">All 12 panels are already pinned in the subheader.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableToPin.map((meta) => (
                      <button
                        key={meta.id}
                        type="button"
                        onClick={() => onAddSubheaderItem(meta.id)}
                        className="min-h-[44px] px-3 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] hover:bg-[#E5E0D6] text-left flex items-center justify-between gap-2 cursor-pointer card-shine-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[#8C6F4D]">{getPanelIcon(meta.id, 'w-4 h-4')}</span>
                          <span className="text-xs font-semibold text-[#1B1917] truncate">{meta.label}</span>
                        </div>
                        <Plus className="w-4 h-4 text-[#2B2825] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'panels' && (
            <div className="space-y-2">
              {PANEL_REGISTRY.map((meta) => {
                const p = layout.panels[meta.id];
                return (
                  <div
                    key={meta.id}
                    className="p-3 rounded-xl bg-[#FAF8F4] border border-[#DCD6CA] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 card-shine-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] flex items-center justify-center text-[#8C6F4D] shrink-0">
                        {getPanelIcon(meta.id, 'w-4 h-4')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1B1917] truncate">{meta.label}</p>
                        <p className="text-[11px] text-[#6B655C] truncate">{meta.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onSetPanelVisibility(meta.id, !p.visible)}
                        className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          p.visible
                            ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                            : 'bg-[#EFECE5] border-[#DCD6CA] text-[#5F5A52]'
                        }`}
                      >
                        {p.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{p.visible ? 'Shown' : 'Hidden'}</span>
                      </button>

                      <div className="flex rounded-lg border border-[#DCD6CA] overflow-hidden bg-[#EFECE5]">
                        {(
                          [
                            { zone: 'left', label: 'L', icon: <PanelLeft className="w-3.5 h-3.5" />, title: 'Dock Left' },
                            { zone: 'right', label: 'R', icon: <PanelRight className="w-3.5 h-3.5" />, title: 'Dock Right' },
                            { zone: 'floating', label: 'F', icon: <ExternalLink className="w-3.5 h-3.5" />, title: 'Float Window' },
                          ] as Array<{ zone: DockZone; label: string; icon: React.ReactNode; title: string }>
                        ).map((z) => (
                          <button
                            key={z.zone}
                            type="button"
                            onClick={() => onMovePanelZone(meta.id, z.zone)}
                            title={z.title}
                            className={`min-w-[36px] min-h-[36px] flex items-center justify-center transition-colors cursor-pointer ${
                              p.zone === z.zone
                                ? 'bg-[#8C6F4D] text-[#FAF8F4]'
                                : 'text-[#5F5A52] hover:bg-[#E5E0D6]'
                            }`}
                          >
                            {z.icon}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#DCD6CA] bg-[#F5F2EC] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onResetWorkspace}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#EFECE5] border border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default Workspace</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-[#2B2825] text-[#FAF8F4] hover:bg-[#1B1917] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
