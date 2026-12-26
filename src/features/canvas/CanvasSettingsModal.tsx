import React from 'react';
import { X } from 'lucide-react';
import { PaperSettings, PaperSurfaceId, StudioAppSettings } from '../../types/studio';
import { PAPER_SURFACES } from '../../utils/paperTexture';

interface CanvasSettingsModalProps {
  open: boolean;
  onClose: () => void;
  width: number;
  height: number;
  dpi: number;
  paper: PaperSettings;
  appSettings: StudioAppSettings;
  onChangePaper: (next: PaperSettings) => void;
  onChangeAppSettings: (next: StudioAppSettings) => void;
  onFlipCanvasHorizontal: () => void;
}

const PAPER_COLORS = ['#FAF8F4', '#F7F3EB', '#F0E9DC', '#E6DEC8', '#DDD8D0', '#C7C1B8', '#232326'];

export const CanvasSettingsModal: React.FC<CanvasSettingsModalProps> = ({
  open,
  onClose,
  width,
  height,
  dpi,
  paper,
  appSettings,
  onChangePaper,
  onChangeAppSettings,
  onFlipCanvasHorizontal,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="canvas-settings-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E0D6]">
          <div>
            <h2 id="canvas-settings-title" className="font-display text-2xl font-semibold text-[#1B1917]">
              Canvas &amp; Paper Settings
            </h2>
            <p className="text-xs text-[#6B655C] font-mono-num">
              {width} × {height} px · {dpi} DPI
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto text-sm">
          {/* Paper transparency & visibility */}
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-medium text-[#1B1917]">Transparent Background</div>
              <div className="text-xs text-[#6B655C]">Hide paper fill for alpha compositing</div>
            </div>
            <input
              type="checkbox"
              checked={paper.transparent}
              onChange={(e) =>
                onChangePaper({
                  ...paper,
                  transparent: e.target.checked,
                  visible: !e.target.checked,
                })
              }
              className="w-5 h-5 accent-[#2B2825] cursor-pointer"
            />
          </label>

          {!paper.transparent && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#5F5A52] mb-1.5">Traditional Surface</label>
                <select
                  value={paper.surface}
                  onChange={(e) => {
                    const id = e.target.value as PaperSurfaceId;
                    const spec = PAPER_SURFACES.find((s) => s.id === id);
                    onChangePaper({
                      ...paper,
                      surface: id,
                      grainIntensity: spec?.defaultGrain ?? paper.grainIntensity,
                      roughness: spec?.defaultRoughness ?? paper.roughness,
                    });
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1B1917]"
                >
                  {PAPER_SURFACES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#5F5A52] mb-1.5">Paper Color</span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {PAPER_COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => onChangePaper({ ...paper, color: swatch })}
                      className={`w-9 h-9 rounded-xl border cursor-pointer ${
                        paper.color.toUpperCase() === swatch.toUpperCase()
                          ? 'border-[#2B2825] border-2 scale-105'
                          : 'border-[#C8C0B2]'
                      }`}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Set paper color ${swatch}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={paper.color}
                    onChange={(e) => onChangePaper({ ...paper, color: e.target.value })}
                    className="w-9 h-9 rounded-xl border border-[#C8C0B2] bg-transparent cursor-pointer"
                    aria-label="Custom paper color"
                  />
                </div>
              </div>

              <div className="space-y-3.5">
                <SettingSlider
                  label="Grain Intensity"
                  value={paper.grainIntensity}
                  min={0}
                  max={1}
                  step={0.02}
                  display={`${Math.round(paper.grainIntensity * 100)}%`}
                  onChange={(v) => onChangePaper({ ...paper, grainIntensity: v })}
                />
                <SettingSlider
                  label="Surface Roughness"
                  value={paper.roughness}
                  min={0}
                  max={1}
                  step={0.02}
                  display={`${Math.round(paper.roughness * 100)}%`}
                  onChange={(v) => onChangePaper({ ...paper, roughness: v })}
                />
                <SettingSlider
                  label="Texture Scale"
                  value={paper.scale}
                  min={0.5}
                  max={2.4}
                  step={0.05}
                  display={`${paper.scale.toFixed(2)}×`}
                  onChange={(v) => onChangePaper({ ...paper, scale: v })}
                />
              </div>

              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                <span className="text-[#1B1917] font-medium">Show paper tooth texture</span>
                <input
                  type="checkbox"
                  checked={paper.visible}
                  onChange={(e) => onChangePaper({ ...paper, visible: e.target.checked })}
                  className="w-5 h-5 accent-[#2B2825] cursor-pointer"
                />
              </label>
            </>
          )}

          {/* Input preferences */}
          <div className="pt-4 border-t border-[#E5E0D6] space-y-3.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-medium text-[#1B1917]">Stylus-Only Mode</div>
                <div className="text-xs text-[#6B655C]">Palm rejection: touch only pans &amp; zooms</div>
              </div>
              <input
                type="checkbox"
                checked={appSettings.stylusOnlyMode}
                onChange={(e) =>
                  onChangeAppSettings({ ...appSettings, stylusOnlyMode: e.target.checked })
                }
                className="w-5 h-5 accent-[#2B2825] cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={onFlipCanvasHorizontal}
              className="w-full py-3 min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] text-sm font-medium text-[#23211E] hover:bg-[#EFECE5] cursor-pointer"
            >
              Flip Artwork Horizontally (Check Proportions)
            </button>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E5E0D6] bg-[#F3EFE8] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 min-h-[44px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-semibold hover:bg-[#1B1917] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

const SettingSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1.5">
      <span className="text-[#5F5A52]">{label}</span>
      <span className="font-mono-num text-[#1B1917] font-medium">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider"
    />
  </div>
);
