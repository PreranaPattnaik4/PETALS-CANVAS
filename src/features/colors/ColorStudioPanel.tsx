import React, { useEffect, useRef, useState } from 'react';
import { Pipette, Plus, Trash2, ArrowLeftRight } from 'lucide-react';
import { ColorPalette } from '../../types/studio';
import {
  getColorHarmonies,
  hexToRgb,
  hslToRgb,
  hsvToRgb,
  isValidHex,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
} from '../../utils/color';

interface ColorStudioPanelProps {
  foregroundColor: string;
  backgroundColor: string;
  recentColors: string[];
  palettes: ColorPalette[];
  onSelectForeground: (hex: string) => void;
  onSwapColors: () => void;
  onActivateEyedropper: () => void;
  onAddPaletteColor: (paletteId: string, hex: string) => void;
  onCreatePalette: (name: string) => void;
  onDeletePalette: (paletteId: string) => void;
}

type SliderMode = 'hsv' | 'hsl' | 'rgb';

const WHEEL_SIZE = 192;

export const ColorStudioPanel: React.FC<ColorStudioPanelProps> = ({
  foregroundColor,
  backgroundColor,
  recentColors,
  palettes,
  onSelectForeground,
  onSwapColors,
  onActivateEyedropper,
  onAddPaletteColor,
  onCreatePalette,
  onDeletePalette,
}) => {
  const [sliderMode, setSliderMode] = useState<SliderMode>('hsv');
  const [hexDraft, setHexDraft] = useState(foregroundColor);
  const [newPaletteName, setNewPaletteName] = useState('');
  const [showNewPalette, setShowNewPalette] = useState(false);

  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelDraggingRef = useRef<'ring' | 'sv' | null>(null);

  const rgb = hexToRgb(foregroundColor);
  const hsv = rgbToHsv(rgb);
  const hsl = rgbToHsl(rgb);
  const harmonies = getColorHarmonies(foregroundColor);

  useEffect(() => {
    setHexDraft(foregroundColor.toUpperCase());
  }, [foregroundColor]);

  // Draw HSV Color Wheel (Hue ring + inner SV square)
  useEffect(() => {
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = WHEEL_SIZE;
    const cx = size / 2;
    const cy = size / 2;
    const outerR = size / 2 - 4;
    const innerR = outerR - 19;

    ctx.clearRect(0, 0, size, size);

    // Hue ring
    for (let deg = 0; deg < 360; deg += 1) {
      const a0 = ((deg - 0.8) * Math.PI) / 180;
      const a1 = ((deg + 0.8) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, (outerR + innerR) / 2, a0, a1);
      ctx.strokeStyle = `hsl(${deg}, 100%, 50%)`;
      ctx.lineWidth = outerR - innerR;
      ctx.stroke();
    }

    // Inner SV square inscribed inside innerR
    const sqSize = Math.floor(innerR * Math.SQRT2 * 0.92);
    const sx = cx - sqSize / 2;
    const sy = cy - sqSize / 2;

    const baseHue = hsvToRgb({ h: hsv.h, s: 100, v: 100 });
    ctx.fillStyle = `rgb(${baseHue.r},${baseHue.g},${baseHue.b})`;
    ctx.fillRect(sx, sy, sqSize, sqSize);

    const whiteGrad = ctx.createLinearGradient(sx, 0, sx + sqSize, 0);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(sx, sy, sqSize, sqSize);

    const blackGrad = ctx.createLinearGradient(0, sy, 0, sy + sqSize);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(sx, sy, sqSize, sqSize);

    ctx.strokeStyle = 'rgba(35,33,30,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, sy, sqSize, sqSize);

    // Hue thumb
    const hRad = (hsv.h * Math.PI) / 180;
    const hx = cx + Math.cos(hRad) * ((outerR + innerR) / 2);
    const hy = cy + Math.sin(hRad) * ((outerR + innerR) / 2);
    ctx.beginPath();
    ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx, hy, 5.8, 0, Math.PI * 2);
    ctx.strokeStyle = '#1B1917';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // SV thumb
    const px = sx + (hsv.s / 100) * sqSize;
    const py = sy + (1 - hsv.v / 100) * sqSize;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 5.3, 0, Math.PI * 2);
    ctx.strokeStyle = '#1B1917';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }, [hsv.h, hsv.s, hsv.v]);

  const updateFromWheelPointer = (clientX: number, clientY: number, isStart: boolean) => {
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WHEEL_SIZE;
    const y = ((clientY - rect.top) / rect.height) * WHEEL_SIZE;
    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;
    const outerR = WHEEL_SIZE / 2 - 4;
    const innerR = outerR - 19;
    const sqSize = Math.floor(innerR * Math.SQRT2 * 0.92);
    const sx = cx - sqSize / 2;
    const sy = cy - sqSize / 2;

    if (isStart) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist >= innerR - 4 && dist <= outerR + 6) {
        wheelDraggingRef.current = 'ring';
      } else {
        wheelDraggingRef.current = 'sv';
      }
    }

    if (wheelDraggingRef.current === 'ring') {
      let deg = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      onSelectForeground(rgbToHex(hsvToRgb({ h: deg, s: hsv.s, v: hsv.v })));
    } else if (wheelDraggingRef.current === 'sv') {
      const s = Math.max(0, Math.min(100, ((x - sx) / sqSize) * 100));
      const v = Math.max(0, Math.min(100, (1 - (y - sy) / sqSize) * 100));
      onSelectForeground(rgbToHex(hsvToRgb({ h: hsv.h, s, v })));
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Foreground / Background + Eyedropper + Hex */}
      <div className="flex items-center gap-3">
        <div className="relative w-13 h-12 shrink-0">
          <div
            className="w-7 h-7 rounded-md border border-[#C8C0B2] absolute right-0 bottom-0"
            style={{ backgroundColor: backgroundColor }}
            title={`Background ${backgroundColor}`}
          />
          <div
            className="w-9 h-9 rounded-lg border-2 border-[#2B2825] shadow-sm absolute left-0 top-0"
            style={{ backgroundColor: foregroundColor }}
            title={`Foreground ${foregroundColor}`}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => {
                const v = e.target.value;
                setHexDraft(v);
                if (isValidHex(v)) onSelectForeground(normalizeHex(v));
              }}
              onBlur={() => setHexDraft(foregroundColor.toUpperCase())}
              className="w-full min-w-0 min-h-[38px] rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] px-2.5 py-1.5 font-mono-num text-xs text-[#1B1917] focus:border-[#8C6F4D] focus:outline-none"
              aria-label="Hex color code"
            />
            <button
              type="button"
              onClick={onSwapColors}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#EFECE5] cursor-pointer"
              title="Swap foreground and background"
              aria-label="Swap colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onActivateEyedropper}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] text-[#4F4A43] hover:text-[#1B1917] hover:bg-[#EFECE5] cursor-pointer"
              title="Pick color from canvas"
              aria-label="Eyedropper"
            >
              <Pipette className="w-4 h-4" />
            </button>
          </div>
          <div className="text-xs text-[#6B655C] font-mono-num">
            RGB {rgb.r}, {rgb.g}, {rgb.b}
          </div>
        </div>
      </div>

      {/* Color Wheel */}
      <div className="flex justify-center py-1">
        <canvas
          ref={wheelCanvasRef}
          width={WHEEL_SIZE}
          height={WHEEL_SIZE}
          className="canvas-surface cursor-crosshair rounded-full"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromWheelPointer(e.clientX, e.clientY, true);
          }}
          onPointerMove={(e) => {
            if (!wheelDraggingRef.current) return;
            updateFromWheelPointer(e.clientX, e.clientY, false);
          }}
          onPointerUp={() => {
            wheelDraggingRef.current = null;
          }}
          onPointerCancel={() => {
            wheelDraggingRef.current = null;
          }}
        />
      </div>

      {/* HSV / HSL / RGB Sliders */}
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EFECE5] border border-[#E0DAD0]">
          {(['hsv', 'hsl', 'rgb'] as SliderMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSliderMode(m)}
              className={`py-2 min-h-[36px] text-xs uppercase font-semibold rounded-lg cursor-pointer transition-colors ${
                sliderMode === m ? 'bg-[#2B2825] text-[#FAF8F4]' : 'text-[#5F5A52] hover:text-[#1B1917]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {sliderMode === 'hsv' && (
          <div className="space-y-2.5">
            <SliderRow label="Hue" value={hsv.h} max={360} suffix="°" onChange={(v) => onSelectForeground(rgbToHex(hsvToRgb({ ...hsv, h: v })))} />
            <SliderRow label="Saturation" value={hsv.s} max={100} suffix="%" onChange={(v) => onSelectForeground(rgbToHex(hsvToRgb({ ...hsv, s: v })))} />
            <SliderRow label="Value" value={hsv.v} max={100} suffix="%" onChange={(v) => onSelectForeground(rgbToHex(hsvToRgb({ ...hsv, v: v })))} />
          </div>
        )}

        {sliderMode === 'hsl' && (
          <div className="space-y-2.5">
            <SliderRow label="Hue" value={hsl.h} max={360} suffix="°" onChange={(v) => onSelectForeground(rgbToHex(hslToRgb({ ...hsl, h: v })))} />
            <SliderRow label="Saturation" value={hsl.s} max={100} suffix="%" onChange={(v) => onSelectForeground(rgbToHex(hslToRgb({ ...hsl, s: v })))} />
            <SliderRow label="Lightness" value={hsl.l} max={100} suffix="%" onChange={(v) => onSelectForeground(rgbToHex(hslToRgb({ ...hsl, l: v })))} />
          </div>
        )}

        {sliderMode === 'rgb' && (
          <div className="space-y-2.5">
            <SliderRow label="Red" value={rgb.r} max={255} onChange={(v) => onSelectForeground(rgbToHex({ ...rgb, r: v }))} />
            <SliderRow label="Green" value={rgb.g} max={255} onChange={(v) => onSelectForeground(rgbToHex({ ...rgb, g: v }))} />
            <SliderRow label="Blue" value={rgb.b} max={255} onChange={(v) => onSelectForeground(rgbToHex({ ...rgb, b: v }))} />
          </div>
        )}
      </div>

      {/* Color Harmonies */}
      <div className="pt-3 border-t border-[#E5E0D6] space-y-2">
        <div className="text-xs font-medium text-[#5F5A52]">Harmonies</div>
        <div className="grid grid-cols-3 gap-2">
          <HarmonyStrip label="Comp." colors={harmonies.complementary} onSelect={onSelectForeground} />
          <HarmonyStrip label="Analog." colors={harmonies.analogous} onSelect={onSelectForeground} />
          <HarmonyStrip label="Triadic" colors={harmonies.triadic} onSelect={onSelectForeground} />
        </div>
      </div>

      {/* Recent Colors */}
      {recentColors.length > 0 && (
        <div className="pt-3 border-t border-[#E5E0D6] space-y-2">
          <div className="text-xs font-medium text-[#5F5A52]">Recent</div>
          <div className="flex flex-wrap gap-2">
            {recentColors.slice(0, 14).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onSelectForeground(c)}
                className="w-8 h-8 rounded-lg border border-[#C8C0B2] hover:scale-110 transition-transform cursor-pointer"
                style={{ backgroundColor: c }}
                title={c}
                aria-label={`Select recent color ${c}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Saved Palettes */}
      <div className="pt-3 border-t border-[#E5E0D6] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#5F5A52]">Palettes</span>
          <button
            type="button"
            onClick={() => setShowNewPalette((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] text-xs font-medium text-[#23211E] hover:bg-[#EFECE5] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        {showNewPalette && (
          <form
            className="flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPaletteName.trim()) return;
              onCreatePalette(newPaletteName.trim());
              setNewPaletteName('');
              setShowNewPalette(false);
            }}
          >
            <input
              type="text"
              value={newPaletteName}
              onChange={(e) => setNewPaletteName(e.target.value)}
              placeholder="Palette name"
              className="flex-1 min-w-0 min-h-[38px] rounded-lg border border-[#D4CCC0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1B1917]"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 min-h-[38px] rounded-lg bg-[#2B2825] text-[#FAF8F4] text-xs font-medium cursor-pointer"
            >
              Add
            </button>
          </form>
        )}

        <div className="space-y-3">
          {palettes.map((pal) => (
            <div key={pal.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#3F3B36] font-medium truncate">{pal.name}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddPaletteColor(pal.id, foregroundColor)}
                    className="p-1.5 rounded-md text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                    title="Add current color to palette"
                    aria-label={`Add color to ${pal.name}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {!pal.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeletePalette(pal.id)}
                      className="p-1.5 rounded-md text-[#5F5A52] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete palette"
                      aria-label={`Delete ${pal.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {pal.colors.map((swatch, idx) => (
                  <button
                    key={`${pal.id}_${swatch}_${idx}`}
                    type="button"
                    onClick={() => onSelectForeground(swatch)}
                    className="h-7 rounded-md border border-[#C8C0B2] hover:scale-110 transition-transform cursor-pointer"
                    style={{ backgroundColor: swatch }}
                    title={swatch}
                    aria-label={`Select swatch ${swatch}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  max: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, max, suffix = '', onChange }) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="text-[#5F5A52]">{label}</span>
      <span className="font-mono-num text-[#1B1917] font-medium">
        {Math.round(value)}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={0}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider"
    />
  </div>
);

const HarmonyStrip: React.FC<{
  label: string;
  colors: string[];
  onSelect: (hex: string) => void;
}> = ({ label, colors, onSelect }) => (
  <div className="space-y-1">
    <div className="flex h-7 rounded-md overflow-hidden border border-[#C8C0B2]">
      {colors.map((c, i) => (
        <button
          key={`${label}_${i}`}
          type="button"
          onClick={() => onSelect(c)}
          className="flex-1 h-full cursor-pointer hover:opacity-85"
          style={{ backgroundColor: c }}
          title={c}
          aria-label={`Select ${label} color ${c}`}
        />
      ))}
    </div>
    <span className="block text-[11px] text-[#6B655C]">{label}</span>
  </div>
);
