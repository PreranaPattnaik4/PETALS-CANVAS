import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { BUILT_IN_BRUSHES } from '../../engines/brushRegistry';
import { BrushPreviewCanvas } from '../../components/BrushPreviewCanvas';
import strokesImg from '../../assets/images/brushes_graphite_strokes_1798284039434.jpg';

interface BrushesShowcaseSectionProps {
  onStartWithBrush: (brushId: string) => void;
}

const UPCOMING_MEDIA_GROUPS = [
  {
    name: 'Colored Pencils & Crayons',
    detail: 'Wax bloom layering, burnishing, and tooth accumulation',
    status: 'Upcoming Engine',
  },
  {
    name: 'Charcoal & Soft Pastels',
    detail: 'Powdery vine/compressed sticks and velvety smudge chalk',
    status: 'Upcoming Engine',
  },
  {
    name: 'Ink & Calligraphy',
    detail: 'Tapered fountain nibs, sumi brushes, and architectural liners',
    status: 'Upcoming Engine',
  },
  {
    name: 'Watercolor, Gouache, Acrylic & Oil',
    detail: 'Wet-on-wet pigment granulation, opaque matte coats, impasto bristles',
    status: 'Upcoming Engine',
  },
];

export const BrushesShowcaseSection: React.FC<BrushesShowcaseSectionProps> = ({
  onStartWithBrush,
}) => {
  const availableBrushes = useMemo(
    () => BUILT_IN_BRUSHES.filter((b) => b.category === 'graphite' || b.category === 'eraser'),
    []
  );

  const [selectedBrushId, setSelectedBrushId] = useState<string>(availableBrushes[1]?.id ?? '2b-pencil');
  const selectedBrush =
    availableBrushes.find((b) => b.id === selectedBrushId) ?? availableBrushes[0];

  return (
    <section
      id="brushes"
      className="bg-[#0A0A0D] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-14">
        {/* Editorial Intro Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
              Phase 1 Brushes · Tactile Engine
            </p>
            <h2
              className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-white text-balance"
              style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
            >
              Find Your Perfect Stroke.
            </h2>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <p className="text-sm sm:text-base text-[#B8B2A8] leading-relaxed">
              Every graphite grade and studio eraser interacts organically with cold-pressed,
              cotton, and rough paper grain. Tilt the stylus for broad side-shading or hold upright
              for crisp drafting contours.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9C968D]">
              <span>Pressure-sensitive graphite</span>
              <span aria-hidden="true">·</span>
              <span>Tilt-responsive shading</span>
              <span aria-hidden="true">·</span>
              <span>Brush Studio tuning</span>
            </div>
          </div>
        </div>

        {/* Main Asymmetric 2-Column Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: High-res physical graphite sheet study + live highlight list */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="rounded-2xl overflow-hidden border border-white/12 bg-[#121216] aspect-[4/3] card-glow">
              <img
                src={strokesImg}
                alt="Graphite HB to 6B hatching, shading gradients, smudge, and eraser highlights on cotton paper"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="rounded-2xl border border-white/12 bg-[#121216] p-6 space-y-4 card-glow">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white">
                  {selectedBrush.name}
                </h3>
                <span className="text-xs font-mono-num text-[#E2C697]">
                  Available Now · Phase 1
                </span>
              </div>

              <p className="text-sm text-[#B8B2A8] leading-relaxed">
                {selectedBrush.description}
              </p>

              {/* Live stroke preview rendered directly by PETALS CANVAS brush engine */}
              <div className="rounded-xl overflow-hidden bg-[#FAF8F4] p-2.5 shadow-inner">
                <BrushPreviewCanvas
                  brush={selectedBrush}
                  settings={selectedBrush.defaultSettings}
                  width={420}
                  height={72}
                  color="#23211E"
                  paperColor="#F7F3EB"
                  paperSurface="cold-pressed"
                  className="w-full h-[64px] border-[#DFD7C8]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
                <div>
                  <div className="text-[#8E8980]">Base Size</div>
                  <div className="mt-0.5 font-mono-num text-white font-medium">
                    {selectedBrush.defaultSettings.size} px
                  </div>
                </div>
                <div>
                  <div className="text-[#8E8980]">Paper Bite</div>
                  <div className="mt-0.5 font-mono-num text-white font-medium">
                    {Math.round(selectedBrush.defaultSettings.grain * 100)}%
                  </div>
                </div>
                <div>
                  <div className="text-[#8E8980]">Tilt Shade</div>
                  <div className="mt-0.5 font-mono-num text-white font-medium">
                    {Math.round(selectedBrush.defaultSettings.tiltSensitivity * 100)}%
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartWithBrush(selectedBrush.id)}
                className="w-full min-h-[44px] px-4 rounded-xl bg-white text-[#0E0D0C] text-sm font-semibold hover:bg-[#EFECE5] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_10px_24px_-8px_rgba(226,198,151,0.35)]"
              >
                <span>Sketch with {selectedBrush.name}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right: Interactive Preset Selector Grid + Upcoming Media Distinction */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
                <span className="text-sm font-semibold text-white">
                  Available Graphite &amp; Eraser Collection ({availableBrushes.length})
                </span>
                <span className="text-xs text-[#9C968D]">
                  Tap any preset to inspect live stroke
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {availableBrushes.map((brush) => {
                  const active = brush.id === selectedBrush.id;
                  return (
                    <button
                      key={brush.id}
                      type="button"
                      onClick={() => setSelectedBrushId(brush.id)}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer card-glow-sm ${
                        active
                          ? 'bg-[#19181D] border-[#E2C697]'
                          : 'bg-[#111115] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {brush.name}
                        </span>
                        <span className="text-[11px] font-mono-num text-[#E2C697] shrink-0">
                          {brush.shortLabel}
                        </span>
                      </div>
                      <BrushPreviewCanvas
                        brush={brush}
                        settings={brush.defaultSettings}
                        width={260}
                        height={40}
                        color="#23211E"
                        paperColor="#F5F2EC"
                        paperSurface="cold-pressed"
                        className="w-full h-[38px] border-0"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest Distinction: Upcoming Media Engines */}
            <div className="rounded-2xl border border-white/12 bg-[#121216] p-6 space-y-4 card-glow">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  Upcoming Traditional Media Engines
                </h3>
                <span className="text-xs text-[#9C968D]">
                  Planned expansion roadmap
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {UPCOMING_MEDIA_GROUPS.map((group) => (
                  <div key={group.name} className="space-y-1 border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#EAE4D9]">{group.name}</span>
                      <span className="text-[11px] text-[#E2C697]/80 whitespace-nowrap">
                        {group.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#9C968D] leading-relaxed">{group.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
