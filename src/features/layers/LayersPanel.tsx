import React, { useState } from 'react';
import {
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Lock,
  Layers,
  Eraser,
  ArrowDownToLine,
} from 'lucide-react';
import { BlendMode, LayerData } from '../../types/studio';

interface LayersPanelProps {
  layers: LayerData[];
  activeLayerId: string;
  layerThumbnails: Record<string, string>;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onClearLayer: (id: string) => void;
  onMergeDown: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleAlphaLock: (id: string) => void;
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
  onDuplicateLayer,
  onDeleteLayer,
  onClearLayer,
  onMergeDown,
  onToggleVisibility,
  onToggleAlphaLock,
  onChangeOpacity,
  onChangeBlendMode,
  onRenameLayer,
  onMoveLayer,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
  const activeIdx = layers.findIndex((l) => l.id === activeLayer?.id);
  const displayLayers = [...layers].reverse();

  return (
    <div className="space-y-3.5 text-xs">
      {/* Header actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[#5F5A52]">
          <Layers className="w-4 h-4 text-[#8C6F4D]" />
          <span className="font-mono-num text-xs font-medium">{layers.length} {layers.length === 1 ? 'layer' : 'layers'}</span>
        </div>
        <button
          type="button"
          onClick={onAddLayer}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1B1917] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Layer</span>
        </button>
      </div>

      {/* Active Layer Properties */}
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
            <button
              type="button"
              onClick={() => onToggleAlphaLock(activeLayer.id)}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeLayer.alphaLock
                  ? 'border-[#2B2825] bg-[#2B2825] text-[#FAF8F4]'
                  : 'border-[#D4CCC0] bg-[#FFFFFF] text-[#4F4A43] hover:text-[#1B1917]'
              }`}
              title="Alpha Lock — paint only inside existing strokes"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Alpha</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#5F5A52]">Layer Opacity</span>
              <span className="font-mono-num text-[#1B1917] font-medium">{Math.round(activeLayer.opacity * 100)}%</span>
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

          <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#E0DAD0]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onMoveLayer(activeLayer.id, 'up')}
                disabled={activeIdx >= layers.length - 1}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] disabled:opacity-30 cursor-pointer"
                title="Move layer up"
                aria-label="Move layer up"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onMoveLayer(activeLayer.id, 'down')}
                disabled={activeIdx <= 0}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#E4DFD4] disabled:opacity-30 cursor-pointer"
                title="Move layer down"
                aria-label="Move layer down"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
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
            </div>

            <div className="flex items-center gap-1">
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
        {displayLayers.map((layer) => {
          const isActive = layer.id === activeLayerId;
          const isEditing = editingId === layer.id;
          const thumb = layerThumbnails[layer.id];

          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              onDoubleClick={() => {
                setEditingId(layer.id);
                setNameDraft(layer.name);
              }}
              className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#8C6F4D] bg-[#EFE9DD]'
                  : 'border-[#E0DAD0] bg-[#FFFFFF] hover:bg-[#F5F2EC]'
              }`}
            >
              {/* Thumbnail */}
              <div className="w-11 h-11 rounded-lg border border-[#D4CCC0] transparency-grid-light overflow-hidden shrink-0 flex items-center justify-center">
                {thumb && (
                  <img
                    src={thumb}
                    alt={`${layer.name} preview`}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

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
                <div className="text-[11px] text-[#6B655C] font-mono-num flex items-center gap-1 mt-0.5">
                  <span className="capitalize">{layer.blendMode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{Math.round(layer.opacity * 100)}%</span>
                  {layer.alphaLock && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#8C6F4D] font-medium">α-lock</span>
                    </>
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
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg cursor-pointer transition-colors ${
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
