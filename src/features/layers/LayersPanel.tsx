import React, { useState } from 'react';
import {
  Plus,
  FolderPlus,
  Folder,
  FolderOpen,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Lock,
  Layers,
  Eraser,
  ArrowDownToLine,
  CornerDownRight,
  SquareDashedBottom,
} from 'lucide-react';
import { BlendMode, LayerData } from '../../types/studio';

interface LayersPanelProps {
  layers: LayerData[];
  activeLayerId: string;
  layerThumbnails: Record<string, string>;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onAddGroup: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onClearLayer: (id: string) => void;
  onMergeDown: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleAlphaLock: (id: string) => void;
  onToggleClippingMask: (id: string) => void;
  onToggleGroupExpanded: (id: string) => void;
  onAssignParent: (id: string, parentId: string | null) => void;
  onToggleLayerMask: (id: string) => void;
  onToggleMaskEnabled: (id: string) => void;
  onSelectEditingMask: (id: string, editingMask: boolean) => void;
  onChangeOpacity: (id: string, opacity: number) => void;
  onChangeBlendMode: (id: string, mode: BlendMode) => void;
  onRenameLayer: (id: string, name: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
}

const BLEND_MODES: Array<{ value: BlendMode; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'color-burn', label: 'Color Burn' },
];

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  activeLayerId,
  layerThumbnails,
  onSelectLayer,
  onAddLayer,
  onAddGroup,
  onDuplicateLayer,
  onDeleteLayer,
  onClearLayer,
  onMergeDown,
  onToggleVisibility,
  onToggleAlphaLock,
  onToggleClippingMask,
  onToggleGroupExpanded,
  onAssignParent,
  onToggleLayerMask,
  onToggleMaskEnabled,
  onSelectEditingMask,
  onChangeOpacity,
  onChangeBlendMode,
  onRenameLayer,
  onMoveLayer,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
  const activeIdx = layers.findIndex((l) => l.id === activeLayer?.id);
  const groups = layers.filter((l) => l.type === 'group');
  const displayLayers = [...layers].reverse();
  const groupExpandedMap = new Map(groups.map((g) => [g.id, g.isExpanded !== false]));

  const visibleRows = displayLayers.filter((l) => {
    if (!l.parentId) return true;
    return groupExpandedMap.get(l.parentId) !== false;
  });

  return (
    <div className="space-y-3.5 text-xs">
      {/* Header actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[#5F5A52]">
          <Layers className="w-4 h-4 text-[#8C6F4D]" />
          <span className="font-mono-num text-xs font-medium">
            {layers.length} {layers.length === 1 ? 'item' : 'items'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddGroup}
            title="New Layer Group"
            className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[40px] rounded-xl border border-[#D4CCC0] bg-[#FAF8F4] text-[#23211E] text-xs font-medium hover:bg-[#ECE7DD] transition-colors cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Group</span>
          </button>
          <button
            type="button"
            onClick={onAddLayer}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1B1917] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Layer</span>
          </button>
        </div>
      </div>

      {/* Active Layer / Group Properties */}
      {activeLayer && (
        <div className="rounded-xl border border-[#DDD6C9] bg-[#F2EFE8] p-3.5 space-y-3">
          <div className="flex items-center gap-2">
            <label htmlFor="blend-mode-select" className="text-xs text-[#5F5A52] shrink-0">
              Blend
            </label>
            <select
              id="blend-mode-select"
              value={activeLayer.blendMode}
              onChange={(e) => onChangeBlendMode(activeLayer.id, e.target.value as BlendMode)}
              className="flex-1 min-w-0 min-h-[38px] rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
            >
              {BLEND_MODES.map((bm) => (
                <option key={bm.value} value={bm.value}>
                  {bm.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#5F5A52]">
                {activeLayer.type === 'group' ? 'Group Opacity' : 'Layer Opacity'}
              </span>
              <span className="font-mono-num text-[#1B1917] font-medium">
                {Math.round(activeLayer.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={activeLayer.opacity}
              onChange={(e) => onChangeOpacity(activeLayer.id, Number(e.target.value))}
              className="studio-slider"
            />
          </div>

          {/* Phase 4 Advanced Controls: Alpha Lock, Clipping Mask, Layer Mask */}
          {activeLayer.type !== 'group' && (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onToggleAlphaLock(activeLayer.id)}
                className={`px-2 py-2 min-h-[38px] rounded-lg border text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  activeLayer.alphaLock
                    ? 'border-[#2B2825] bg-[#2B2825] text-[#FAF8F4]'
                    : 'border-[#D4CCC0] bg-[#FFFFFF] text-[#4F4A43] hover:text-[#1B1917]'
                }`}
                title="Alpha Lock — paint only inside existing pixels"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Alpha</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleClippingMask(activeLayer.id)}
                className={`px-2 py-2 min-h-[38px] rounded-lg border text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  activeLayer.clippingMask
                    ? 'border-[#2B2825] bg-[#2B2825] text-[#FAF8F4]'
                    : 'border-[#D4CCC0] bg-[#FFFFFF] text-[#4F4A43] hover:text-[#1B1917]'
                }`}
                title="Clipping Mask — clip this layer to the layer below"
              >
                <CornerDownRight className="w-3.5 h-3.5 shrink-0" />
                <span>Clip</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleLayerMask(activeLayer.id)}
                className={`px-2 py-2 min-h-[38px] rounded-lg border text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  activeLayer.hasMask
                    ? 'border-[#2B2825] bg-[#2B2825] text-[#FAF8F4]'
                    : 'border-[#D4CCC0] bg-[#FFFFFF] text-[#4F4A43] hover:text-[#1B1917]'
                }`}
                title={activeLayer.hasMask ? 'Remove Layer Mask' : 'Add Layer Mask (paint with Eraser to hide)'}
              >
                <SquareDashedBottom className="w-3.5 h-3.5 shrink-0" />
                <span>{activeLayer.hasMask ? 'Mask On' : '+ Mask'}</span>
              </button>
            </div>
          )}

          {/* Mask Mode Switcher when layer has a mask */}
          {activeLayer.type !== 'group' && activeLayer.hasMask && (
            <div className="flex items-center gap-1.5 rounded-lg bg-[#E6E0D5] p-1">
              <button
                type="button"
                onClick={() => onSelectEditingMask(activeLayer.id, false)}
                className={`flex-1 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  !activeLayer.editingMask
                    ? 'bg-[#FFFFFF] text-[#1B1917] shadow-sm'
                    : 'text-[#5F5A52] hover:text-[#1B1917]'
                }`}
              >
                Edit Art
              </button>
              <button
                type="button"
                onClick={() => onSelectEditingMask(activeLayer.id, true)}
                className={`flex-1 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  activeLayer.editingMask
                    ? 'bg-[#2B2825] text-[#FAF8F4]'
                    : 'text-[#5F5A52] hover:text-[#1B1917]'
                }`}
              >
                Edit Mask
              </button>
              <button
                type="button"
                onClick={() => onToggleMaskEnabled(activeLayer.id)}
                className="px-2 py-1.5 rounded-md text-[11px] font-medium border border-[#D4CCC0] bg-[#FAF8F4] text-[#4F4A43] hover:text-[#1B1917] cursor-pointer"
                title="Temporarily toggle mask visibility"
              >
                {activeLayer.maskEnabled === false ? 'Show' : 'Hide'}
              </button>
            </div>
          )}

          {/* Assign Group if groups exist */}
          {activeLayer.type !== 'group' && groups.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="layer-group-select" className="text-[11px] text-[#5F5A52] shrink-0">
                Group
              </label>
              <select
                id="layer-group-select"
                value={activeLayer.parentId ?? ''}
                onChange={(e) => onAssignParent(activeLayer.id, e.target.value || null)}
                className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] px-2 py-1 text-[11px] text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
              >
                <option value="">None (Top level)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#E0DAD0]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onMoveLayer(activeLayer.id, 'up')}
                disabled={activeIdx >= layers.length - 1}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] disabled:opacity-30 cursor-pointer"
                title="Move up"
                aria-label="Move layer up"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onMoveLayer(activeLayer.id, 'down')}
                disabled={activeIdx <= 0}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] disabled:opacity-30 cursor-pointer"
                title="Move down"
                aria-label="Move layer down"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              {activeLayer.type !== 'group' && (
                <button
                  type="button"
                  onClick={() => onMergeDown(activeLayer.id)}
                  disabled={activeIdx <= 0}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] disabled:opacity-30 cursor-pointer"
                  title="Merge down"
                  aria-label="Merge down"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {activeLayer.type !== 'group' && (
                <>
                  <button
                    type="button"
                    onClick={() => onDuplicateLayer(activeLayer.id)}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] cursor-pointer"
                    title="Duplicate layer"
                    aria-label="Duplicate layer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearLayer(activeLayer.id)}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] cursor-pointer"
                    title="Clear layer artwork"
                    aria-label="Clear layer"
                  >
                    <Eraser className="w-4 h-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onDeleteLayer(activeLayer.id)}
                disabled={layers.length <= 1}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                title="Delete layer"
                aria-label="Delete layer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Layer Stack */}
      <div className="space-y-2">
        {visibleRows.map((layer) => {
          const isGroup = layer.type === 'group';
          const isActive = layer.id === activeLayerId;
          const isEditing = editingId === layer.id;
          const thumb = layerThumbnails[layer.id];
          const isIndented = Boolean(layer.parentId) || Boolean(layer.clippingMask);

          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              onDoubleClick={() => {
                setEditingId(layer.id);
                setNameDraft(layer.name);
              }}
              className={`card-shine-sm flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                isIndented ? 'ml-5' : ''
              } ${
                isActive
                  ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                  : isGroup
                    ? 'border-[#D8D0C3] bg-[#F4F0E8] hover:bg-[#EBE5D9]'
                    : 'border-[#E0DAD0] bg-[#FFFFFF] hover:bg-[#F5F2EC]'
              }`}
            >
              {layer.clippingMask && !isGroup && (
                <CornerDownRight className="w-3.5 h-3.5 text-[#8C6F4D] shrink-0" />
              )}

              {isGroup ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleGroupExpanded(layer.id);
                  }}
                  className="w-9 h-9 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] flex items-center justify-center shrink-0 text-[#8C6F4D] cursor-pointer hover:bg-[#EAE3D5]"
                  aria-label="Toggle group"
                >
                  {layer.isExpanded === false ? (
                    <ChevronRight className="w-4 h-4 mr-[-2px]" />
                  ) : null}
                  {layer.isExpanded === false ? (
                    <Folder className="w-4 h-4" />
                  ) : (
                    <FolderOpen className="w-4 h-4" />
                  )}
                </button>
              ) : (
                <div className="flex items-center gap-1 shrink-0">
                  <div
                    onClick={(e) => {
                      if (layer.hasMask) {
                        e.stopPropagation();
                        onSelectLayer(layer.id);
                        onSelectEditingMask(layer.id, false);
                      }
                    }}
                    className={`w-10 h-10 rounded-lg border transparency-grid-light overflow-hidden flex items-center justify-center ${
                      isActive && layer.hasMask && !layer.editingMask
                        ? 'border-[#2B2825] ring-2 ring-[#8C6F4D]'
                        : 'border-[#D4CCC0]'
                    }`}
                  >
                    {thumb && (
                      <img
                        src={thumb}
                        alt={`${layer.name} preview`}
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>
                  {layer.hasMask && (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLayer(layer.id);
                        onSelectEditingMask(layer.id, true);
                      }}
                      title="Edit Layer Mask"
                      className={`w-8 h-10 rounded-lg border bg-[#FFFFFF] flex items-center justify-center text-[9px] font-bold uppercase text-[#5F5A52] ${
                        isActive && layer.editingMask
                          ? 'border-[#2B2825] ring-2 ring-[#8C6F4D] text-[#1B1917]'
                          : 'border-[#D4CCC0]'
                      } ${layer.maskEnabled === false ? 'opacity-40 line-through' : ''}`}
                    >
                      M
                    </div>
                  )}
                </div>
              )}

              {/* Name & meta */}
              <div className="flex-1 min-w-0">
                {isEditing ? (
                  <input
                    type="text"
                    autoFocus
                    value={nameDraft}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={() => {
                      onRenameLayer(layer.id, nameDraft.trim() || layer.name);
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onRenameLayer(layer.id, nameDraft.trim() || layer.name);
                        setEditingId(null);
                      } else if (e.key === 'Escape') {
                        setEditingId(null);
                      }
                    }}
                    className="w-full rounded-lg border border-[#8C6F4D] bg-[#FFFFFF] px-2 py-1 text-xs text-[#1B1917] focus:outline-none"
                  />
                ) : (
                  <div className="text-sm font-medium text-[#1B1917] truncate">{layer.name}</div>
                )}
                <div className="text-[11px] text-[#6B655C] font-mono-num flex items-center gap-1 mt-0.5 flex-wrap">
                  <span className="capitalize">{isGroup ? 'Group' : layer.blendMode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{Math.round(layer.opacity * 100)}%</span>
                  {layer.alphaLock && <span className="text-[#8C6F4D] font-semibold">· α</span>}
                  {layer.clippingMask && <span className="text-[#8C6F4D] font-semibold">· clip</span>}
                  {layer.hasMask && (
                    <span className="text-[#8C6F4D] font-semibold">
                      · {layer.editingMask ? 'mask*' : 'mask'}
                    </span>
                  )}
                </div>
              </div>

              {/* Visibility */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(layer.id);
                }}
                className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg cursor-pointer transition-colors ${
                  layer.visible
                    ? 'text-[#1B1917] hover:bg-[#E2DDD2]'
                    : 'text-[#9A9389] hover:bg-[#E2DDD2]'
                }`}
                aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
              >
                {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
