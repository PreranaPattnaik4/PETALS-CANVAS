import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Lock, Copy, ArrowDownToLine, Undo2, Redo2, Plus } from 'lucide-react';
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
import { BlendMode } from '../../types/studio';

const STUDIO_PALETTES = [
  {
    name: 'Botanical Graphite',
    colors: ['#23211E', '#4F4942', '#8C6F4D', '#BFA480', '#DFD2BE', '#5D6B58'],
  },
  {
    name: 'Studio Pigments',
    colors: ['#9B4F3B', '#C98A4B', '#4B6574', '#2F4353', '#6E5B74', '#D7C3A3'],
  },
];

const RECENT_INITIAL = ['#8C6F4D', '#23211E', '#4B6574', '#9B4F3B', '#5D6B58', '#C98A4B'];

interface DemoLayer {
  id: string;
  name: string;
  opacity: number;
  blendMode: BlendMode;
  alphaLock: boolean;
  visible: boolean;
  swatch: string;
}

const INITIAL_LAYERS: DemoLayer[] = [
  {
    id: 'l-4',
    name: 'Detail Highlights',
    opacity: 92,
    blendMode: 'screen',
    alphaLock: false,
    visible: true,
    swatch: '#FAF8F4',
  },
  {
    id: 'l-3',
    name: '4B Botanical Shading',
    opacity: 84,
    blendMode: 'multiply',
    alphaLock: true,
    visible: true,
    swatch: '#5F5A52',
  },
  {
    id: 'l-2',
    name: 'Warm Under-wash',
    opacity: 68,
    blendMode: 'soft-light',
    alphaLock: false,
    visible: true,
    swatch: '#BFA480',
  },
  {
    id: 'l-1',
    name: 'HB Contour Base',
    opacity: 100,
    blendMode: 'normal',
    alphaLock: false,
    visible: true,
    swatch: '#2B2825',
  },
];

export const ColorAndLayersSection: React.FC = () => {
  // Interactive Color Studio state
  const [hex, setHex] = useState('#8C6F4D');
  const [hexInput, setHexInput] = useState('#8C6F4D');
  const [sliderMode, setSliderMode] = useState<'hsv' | 'hsl' | 'rgb'>('hsv');
  const [recentColors, setRecentColors] = useState<string[]>(RECENT_INITIAL);

  const rgb = useMemo(() => hexToRgb(hex), [hex]);
  const hsv = useMemo(() => rgbToHsv(rgb), [rgb]);
  const hsl = useMemo(() => rgbToHsl(rgb), [rgb]);
  const harmonies = useMemo(() => getColorHarmonies(hex), [hex]);

  const applyHex = (nextHex: string) => {
    const norm = normalizeHex(nextHex);
    setHex(norm);
    setHexInput(norm);
    setRecentColors((prev) => [norm, ...prev.filter((c) => c !== norm)].slice(0, 6));
  };

  // Interactive Layers demo state
  const [layers, setLayers] = useState<DemoLayer[]>(INITIAL_LAYERS);
  const [activeLayerId, setActiveLayerId] = useState('l-3');
  const [historyNote, setHistoryNote] = useState('Edited layer stack');
  const [canUndoDemo, setCanUndoDemo] = useState(false);

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];

  const updateActiveLayer = (patch: Partial<DemoLayer>, note: string) => {
    setLayers((prev) => prev.map((l) => (l.id === activeLayer.id ? { ...l, ...patch } : l)));
    setHistoryNote(note);
    setCanUndoDemo(true);
  };

  const handleDuplicateDemo = () => {
    const copy: DemoLayer = {
      ...activeLayer,
      id: `l-${Date.now()}`,
      name: `${activeLayer.name} Copy`,
    };
    const idx = layers.findIndex((l) => l.id === activeLayer.id);
    const next = [...layers];
    next.splice(idx, 0, copy);
    setLayers(next);
    setActiveLayerId(copy.id);
    setHistoryNote(`Duplicated ${activeLayer.name}`);
    setCanUndoDemo(true);
  };

  const handleResetDemo = () => {
    setLayers(INITIAL_LAYERS);
    setActiveLayerId('l-3');
    setHistoryNote('Restored original layer order');
    setCanUndoDemo(false);
  };

  return (
    <div id="creative-tools">
      {/* SECTION 6: COLOR STUDIO */}
      <section className="bg-[#0A0A0D] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
              Color Studio · Harmonic Mixing
            </p>
            <h2
              className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-white text-balance"
              style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
            >
              Color Beyond Imagination.
            </h2>
            <p className="text-sm sm:text-base text-[#B8B2A8] leading-relaxed">
              Dial in exact pigments with simultaneous HSV, HSL, and RGB precision or enter HEX
              values directly. Live harmony strips surface complementary, analogous, and triadic
              pairings beside your saved palettes and recent swatches.
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/10 text-sm">
              {[
                'HSV, HSL & RGB Sliders',
                'Direct HEX Color Input',
                'Complementary & Analogous',
                'Triadic Color Harmonies',
                'Custom Palettes',
                'Recent Color Memory',
              ].map((feat) => (
                <div key={feat} className="text-[#EAE4D9] font-medium">
                  {feat}
                </div>
              ))}
            </div>
          </div>

          {/* Right Interactive Color Studio Widget */}
          <div className="lg:col-span-7 relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-6 inset-x-8 h-16 rounded-full bg-[#E2C697]/24 blur-3xl"
            />
            <div className="relative rounded-3xl bg-[#121216] border border-white/14 p-6 sm:p-8 card-glow space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-12 h-12 rounded-xl border border-white/20 shadow-inner shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                  <div>
                    <div className="text-xs text-[#9C968D]">Selected Studio Color</div>
                    <div className="text-base font-mono-num font-semibold text-white">{hex}</div>
                  </div>
                </div>

                {/* HEX Input + Mode Switcher */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={hexInput}
                    aria-label="HEX color value"
                    onChange={(e) => {
                      setHexInput(e.target.value);
                      if (isValidHex(e.target.value)) {
                        setHex(normalizeHex(e.target.value));
                      }
                    }}
                    className="w-28 min-h-[40px] px-3 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs font-mono-num font-semibold text-white"
                  />

                  <div className="inline-flex p-1 rounded-xl bg-[#0A0A0D] border border-white/12">
                    {(['hsv', 'hsl', 'rgb'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSliderMode(m)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase cursor-pointer whitespace-nowrap ${
                          sliderMode === m
                            ? 'bg-white text-[#0E0D0C]'
                            : 'text-[#9C968D] hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                {/* Tactile Color Wheel Visual & Hue Pick */}
                <div className="sm:col-span-5 flex flex-col items-center gap-4">
                  <div
                    className="relative w-44 h-44 rounded-full p-4 shadow-[0_14px_34px_-10px_rgba(226,198,151,0.22)] border border-white/15 flex items-center justify-center"
                    style={{
                      background:
                        'conic-gradient(#ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
                    }}
                  >
                    <div
                      className="w-full h-full rounded-full bg-[#121216] p-3 flex items-center justify-center shadow-sm"
                    >
                      <div
                        className="w-full h-full rounded-full border border-white/15"
                        style={{ backgroundColor: hex }}
                      />
                    </div>
                  </div>
                </div>

                {/* Live HSV / HSL / RGB Sliders */}
                <div className="sm:col-span-7 space-y-3.5 text-xs">
                  {sliderMode === 'hsv' && (
                    <>
                      <ColorRangeRow
                        label="Hue"
                        value={hsv.h}
                        max={360}
                        display={`${hsv.h}°`}
                        onChange={(h) => applyHex(rgbToHex(hsvToRgb({ ...hsv, h })))}
                      />
                      <ColorRangeRow
                        label="Saturation"
                        value={hsv.s}
                        max={100}
                        display={`${hsv.s}%`}
                        onChange={(s) => applyHex(rgbToHex(hsvToRgb({ ...hsv, s })))}
                      />
                      <ColorRangeRow
                        label="Brightness"
                        value={hsv.v}
                        max={100}
                        display={`${hsv.v}%`}
                        onChange={(v) => applyHex(rgbToHex(hsvToRgb({ ...hsv, v })))}
                      />
                    </>
                  )}

                  {sliderMode === 'hsl' && (
                    <>
                      <ColorRangeRow
                        label="Hue"
                        value={hsl.h}
                        max={360}
                        display={`${hsl.h}°`}
                        onChange={(h) => applyHex(rgbToHex(hslToRgb({ ...hsl, h })))}
                      />
                      <ColorRangeRow
                        label="Saturation"
                        value={hsl.s}
                        max={100}
                        display={`${hsl.s}%`}
                        onChange={(s) => applyHex(rgbToHex(hslToRgb({ ...hsl, s })))}
                      />
                      <ColorRangeRow
                        label="Lightness"
                        value={hsl.l}
                        max={100}
                        display={`${hsl.l}%`}
                        onChange={(l) => applyHex(rgbToHex(hslToRgb({ ...hsl, l })))}
                      />
                    </>
                  )}

                  {sliderMode === 'rgb' && (
                    <>
                      <ColorRangeRow
                        label="Red"
                        value={rgb.r}
                        max={255}
                        display={`${rgb.r}`}
                        onChange={(r) => applyHex(rgbToHex({ ...rgb, r }))}
                      />
                      <ColorRangeRow
                        label="Green"
                        value={rgb.g}
                        max={255}
                        display={`${rgb.g}`}
                        onChange={(g) => applyHex(rgbToHex({ ...rgb, g }))}
                      />
                      <ColorRangeRow
                        label="Blue"
                        value={rgb.b}
                        max={255}
                        display={`${rgb.b}`}
                        onChange={(b) => applyHex(rgbToHex({ ...rgb, b }))}
                      />
                    </>
                  )}

                  {/* Color Harmonies */}
                  <div className="pt-2 space-y-2 border-t border-white/10">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="text-[11px] text-[#9C968D] mb-1">Complementary</div>
                        <div className="flex gap-1">
                          {harmonies.complementary.map((c, i) => (
                            <button
                              key={`${c}_${i}`}
                              type="button"
                              onClick={() => applyHex(c)}
                              title={c}
                              className="flex-1 h-7 rounded-md border border-white/15 cursor-pointer"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-[#9C968D] mb-1">Analogous</div>
                        <div className="flex gap-1">
                          {harmonies.analogous.map((c, i) => (
                            <button
                              key={`${c}_${i}`}
                              type="button"
                              onClick={() => applyHex(c)}
                              title={c}
                              className="flex-1 h-7 rounded-md border border-white/15 cursor-pointer"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-[#9C968D] mb-1">Triadic</div>
                        <div className="flex gap-1">
                          {harmonies.triadic.map((c, i) => (
                            <button
                              key={`${c}_${i}`}
                              type="button"
                              onClick={() => applyHex(c)}
                              title={c}
                              className="flex-1 h-7 rounded-md border border-white/15 cursor-pointer"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Colors + Custom Palettes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10 text-xs">
                <div>
                  <div className="text-[#9C968D] mb-2">Recent Colors</div>
                  <div className="flex items-center gap-1.5">
                    {recentColors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => applyHex(c)}
                        title={c}
                        className="w-8 h-8 rounded-lg border border-white/15 cursor-pointer"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {STUDIO_PALETTES.map((pal) => (
                    <div key={pal.name} className="flex items-center justify-between gap-2">
                      <span className="text-[#B8B2A8] truncate">{pal.name}</span>
                      <div className="flex items-center gap-1">
                        {pal.colors.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => applyHex(c)}
                            title={c}
                            className="w-5 h-5 rounded border border-white/15 cursor-pointer"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: LAYERS & CREATIVE CONTROL */}
      <section className="bg-[#070709] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Interactive Layers Stack Mockup */}
          <div className="lg:col-span-6 order-2 lg:order-1 relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-6 inset-x-8 h-16 rounded-full bg-[#E2C697]/24 blur-3xl"
            />
            <div className="relative rounded-3xl bg-[#121216] border border-white/14 p-5 sm:p-6 space-y-5 card-glow">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div>
                  <div className="text-sm font-semibold text-white">Layers Studio</div>
                  <div className="text-xs text-[#9C968D]">{historyNote}</div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canUndoDemo}
                    onClick={handleResetDemo}
                    title="Undo preview edit"
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-[#35302A] bg-[#25221E] text-[#FAF8F4] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    title="Reset demo stack"
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-[#35302A] bg-[#25221E] text-[#FAF8F4] flex items-center justify-center cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDuplicateDemo}
                    title="Duplicate active layer"
                    className="px-3 min-h-[36px] rounded-lg bg-[#FAF8F4] text-[#1B1917] text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                </div>
              </div>

              {/* Active Layer Blend Mode + Opacity + Alpha Lock */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-[#161512] border border-[#2C2823] text-xs items-center">
                <div className="sm:col-span-5 space-y-1">
                  <label className="text-[#9C9488] block">Blend Mode</label>
                  <select
                    value={activeLayer.blendMode}
                    onChange={(e) =>
                      updateActiveLayer({ blendMode: e.target.value as BlendMode }, `Blend: ${e.target.value}`)
                    }
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#25221E] border border-[#38332C] text-[#FAF8F4] font-medium"
                  >
                    <option value="normal">Normal</option>
                    <option value="multiply">Multiply</option>
                    <option value="screen">Screen</option>
                    <option value="overlay">Overlay</option>
                    <option value="soft-light">Soft Light</option>
                  </select>
                </div>

                <div className="sm:col-span-4 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#9C9488]">Opacity</span>
                    <span className="font-mono-num text-[#FAF8F4]">{activeLayer.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={activeLayer.opacity}
                    onChange={(e) =>
                      updateActiveLayer({ opacity: Number(e.target.value) }, `${activeLayer.name} opacity ${e.target.value}%`)
                    }
                    className="w-full accent-[#C8B294] cursor-pointer"
                  />
                </div>

                <div className="sm:col-span-3 flex sm:justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveLayer(
                        { alphaLock: !activeLayer.alphaLock },
                        `Alpha Lock ${!activeLayer.alphaLock ? 'enabled' : 'disabled'}`
                      )
                    }
                    className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      activeLayer.alphaLock
                        ? 'bg-[#C8B294] border-[#C8B294] text-[#1B1917]'
                        : 'bg-[#25221E] border-[#38332C] text-[#C6BFB3]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Alpha Lock</span>
                  </button>
                </div>
              </div>

              {/* Layer Rows */}
              <div className="space-y-2">
                {layers.map((layer) => {
                  const selected = layer.id === activeLayer.id;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => setActiveLayerId(layer.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#27231E] border-[#C8B294]'
                          : 'bg-[#161512] border-[#292622] hover:border-[#403B34]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-lg border border-white/15 shrink-0"
                          style={{ backgroundColor: layer.swatch }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#FAF8F4] truncate flex items-center gap-1.5">
                            <span>{layer.name}</span>
                            {layer.alphaLock && <Lock className="w-3 h-3 text-[#C8B294] shrink-0" />}
                          </div>
                          <div className="text-xs text-[#9C9488] font-mono-num">
                            {layer.blendMode} · {layer.opacity}%
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setLayers((prev) =>
                              prev.map((l) => (l.id === layer.id ? { ...l, visible: !l.visible } : l))
                            )
                          }
                          aria-label={`Toggle ${layer.name} visibility`}
                          className="w-8 h-8 rounded-lg hover:bg-[#2F2B25] text-[#B5AEA3] flex items-center justify-center cursor-pointer"
                        >
                          {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 opacity-45" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#2F2B26] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9C9488]">
                <span className="flex items-center gap-1.5">
                  <Copy className="w-3.5 h-3.5" /> Duplicate &amp; Reorder
                </span>
                <span className="flex items-center gap-1.5">
                  <ArrowDownToLine className="w-3.5 h-3.5" /> Merge Down · Full Undo History
                </span>
              </div>
            </div>
          </div>

          {/* Right Copy */}
          <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#C8B294]">
              Layers &amp; Non-Destructive Control
            </p>
            <h2
              className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-[#FAF8F4] text-balance"
              style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
            >
              Every Detail Under Your Control.
            </h2>
            <p className="text-sm sm:text-base text-[#C6BFB3] leading-relaxed">
              Separate rough sketches from inked linework, halftone shading, and tonal washes across
              multiple independent layers. Lock alpha channels to recolor strokes effortlessly, mix
              blend modes, reorder layers, merge down, or step cleanly through undo and redo history.
            </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10 text-xs">
                  {[
                    'Multiple Layers',
                    'Layer Opacity',
                    '10 Blend Modes',
                    'Alpha Lock',
                    'Duplicate Layer',
                    'Reorder Stack',
                    'Merge Down',
                    'Undo & Redo',
                  ].map((feat) => (
                    <div key={feat} className="text-[#EAE4D9] font-medium">
                      {feat}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
  );
};

const ColorRangeRow: React.FC<{
  label: string;
  value: number;
  max: number;
  display: string;
  onChange: (val: number) => void;
}> = ({ label, value, max, display, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between">
      <span className="text-[#9C968D] font-medium">{label}</span>
      <span className="font-mono-num text-white font-semibold">{display}</span>
    </div>
    <input
      type="range"
      min={0}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider-dark"
    />
  </div>
);
