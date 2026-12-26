import React, { useRef } from 'react';
import { Download, Upload, RotateCcw } from 'lucide-react';
import { BrushDefinition } from '../../types/studio';
import { BrushDynamicsConfig, DEFAULT_BRUSH_DYNAMICS } from '../../types/creative';

interface BrushDynamicsPanelProps {
  dynamics: BrushDynamicsConfig;
  activeBrush: BrushDefinition;
  allCustomBrushes: BrushDefinition[];
  onChangeDynamics: (patch: Partial<BrushDynamicsConfig>) => void;
  onImportBrushes: (brushes: BrushDefinition[]) => void;
}

export const BrushDynamicsPanel: React.FC<BrushDynamicsPanelProps> = ({
  dynamics,
  activeBrush,
  allCustomBrushes,
  onChangeDynamics,
  onImportBrushes,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const pts = [
    { x: 0, y: 0 },
    { x: 0.25, y: dynamics.pressureCurve[0] },
    { x: 0.5, y: dynamics.pressureCurve[1] },
    { x: 0.75, y: dynamics.pressureCurve[2] },
    { x: 1, y: 1 },
  ];

  const pathD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * 200} ${(1 - p.y) * 90}`)
    .join(' ');

  const handleExport = () => {
    const payload = {
      format: 'petals-canvas-brushes',
      version: 1,
      exportedAt: Date.now(),
      brushes: allCustomBrushes.length > 0 ? allCustomBrushes : [activeBrush],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petals-brushes-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { brushes?: BrushDefinition[] };
        if (Array.isArray(parsed.brushes) && parsed.brushes.length > 0) {
          onImportBrushes(
            parsed.brushes.map((b) => ({
              ...b,
              id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              isCustom: true,
            }))
          );
        }
      } catch {
        // invalid brush JSON ignored safely
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="pt-3 border-t border-[#93C5FD] space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-[#1E3A8A]">Brush Dynamics</span>
        <button
          type="button"
          onClick={() => onChangeDynamics(DEFAULT_BRUSH_DYNAMICS)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Curve</span>
        </button>
      </div>

      {/* Interactive 3-knot Pressure Response Curve */}
      <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
        <p className="text-[11px] font-semibold text-[#1E40AF]">Pressure Response Curve</p>
        <svg viewBox="0 0 200 90" className="w-full h-[90px] bg-white rounded-lg border border-[#BFDBFE]">
          <line x1="0" y1="90" x2="200" y2="0" stroke="#BFDBFE" strokeDasharray="4 4" />
          <line x1="50" y1="0" x2="50" y2="90" stroke="#EFF6FF" />
          <line x1="100" y1="0" x2="100" y2="90" stroke="#EFF6FF" />
          <line x1="150" y1="0" x2="150" y2="90" stroke="#EFF6FF" />
          <path d={pathD} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
          {pts.slice(1, 4).map((p, idx) => (
            <circle
              key={idx}
              cx={p.x * 200}
              cy={(1 - p.y) * 90}
              r="5"
              fill="#1D4ED8"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          ))}
        </svg>
        <div className="grid grid-cols-3 gap-2">
          {(['Light', 'Mid', 'Heavy'] as const).map((label, idx) => (
            <div key={label} className="space-y-0.5">
              <div className="flex justify-between text-[10px] text-[#1E40AF]">
                <span>{label}</span>
                <span className="font-mono">{Math.round(dynamics.pressureCurve[idx] * 100)}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={95}
                value={Math.round(dynamics.pressureCurve[idx] * 100)}
                onChange={(e) => {
                  const next: [number, number, number] = [...dynamics.pressureCurve];
                  next[idx] = Number(e.target.value) / 100;
                  onChangeDynamics({ pressureCurve: next });
                }}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Tilt, Rotation & Speed Dynamics */}
      <div className="space-y-2">
        <div className="space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#1E40AF]">Tilt Response</span>
            <span className="font-mono text-[#1E3A8A]">{Math.round(dynamics.tiltResponse * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(dynamics.tiltResponse * 100)}
            onChange={(e) => onChangeDynamics({ tiltResponse: Number(e.target.value) / 100 })}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
        </div>

        <div className="space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#1E40AF]">Rotation Response</span>
            <span className="font-mono text-[#1E3A8A]">{Math.round(dynamics.rotationResponse * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(dynamics.rotationResponse * 100)}
            onChange={(e) => onChangeDynamics({ rotationResponse: Number(e.target.value) / 100 })}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
        </div>

        <div className="space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#1E40AF]">Speed → Size</span>
            <span className="font-mono text-[#1E3A8A]">{Math.round(dynamics.speedSize * 100)}%</span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            value={Math.round(dynamics.speedSize * 100)}
            onChange={(e) => onChangeDynamics({ speedSize: Number(e.target.value) / 100 })}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
        </div>

        <div className="space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#1E40AF]">Speed → Opacity</span>
            <span className="font-mono text-[#1E3A8A]">{Math.round(dynamics.speedOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={-100}
            max={100}
            value={Math.round(dynamics.speedOpacity * 100)}
            onChange={(e) => onChangeDynamics({ speedOpacity: Number(e.target.value) / 100 })}
            className="w-full accent-[#2563EB] cursor-pointer"
          />
        </div>
      </div>

      {/* Custom Brush JSON Import / Export */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="min-h-[38px] px-2.5 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import Brushes</span>
        </button>
        <button
          type="button"
          onClick={handleExport}
          className="min-h-[38px] px-2.5 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Brushes</span>
        </button>
      </div>
    </div>
  );
};
