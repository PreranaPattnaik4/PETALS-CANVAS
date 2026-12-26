import React, { useState } from 'react';
import {
  Brush,
  Eraser,
  Layers,
  Palette,
  Sliders,
  Maximize2,
  Minimize2,
  Undo2,
  Redo2,
  RotateCcw,
  Hand,
  Pipette,
  FlipHorizontal2,
  Map,
  ScrollText,
  ArrowRight,
} from 'lucide-react';
import botanicalImg from '../../assets/images/media_graphite_botanical_1798284043331.jpg';

interface WorkspaceShowcaseSectionProps {
  onOpenStudio: () => void;
}

type LayoutPreviewMode = 'default' | 'floating' | 'fullscreen';

export const WorkspaceShowcaseSection: React.FC<WorkspaceShowcaseSectionProps> = ({
  onOpenStudio,
}) => {
  const [layoutMode, setLayoutMode] = useState<LayoutPreviewMode>('default');
  const [activeSubPanel, setActiveSubPanel] = useState<'brushes' | 'color' | 'layers'>('brushes');

  const highlights = [
    {
      title: 'Customizable Studio Subheader',
      detail: 'Pin, drag-reorder, hide, or restore any tool panel directly above your canvas with one-tap Default restore.',
    },
    {
      title: 'Dockable & Floating Panels',
      detail: 'Snap panels to left or right docks with resizable widths and tab groups, or float them freely near your hand.',
    },
    {
      title: 'Brush Library & Studio',
      detail: 'Adjust size up to 1000 px, grain bite, spacing, pressure curves, tilt response, and stabilization in real time.',
    },
    {
      title: 'Full-Screen Drawing Mode',
      detail: 'Collapse every chrome bar with Tab or one tap so only your paper, artwork, and stylus remain on screen.',
    },
  ];

  return (
    <section
      id="features"
      className="bg-[#070709] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-12">
        {/* Heading + Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
              Creative Workspace · Dockable &amp; Modular
            </p>
            <h2
              className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-white text-balance"
              style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
            >
              A Workspace That Moves With You.
            </h2>
            <p className="text-sm sm:text-base text-[#B8B2A8] leading-relaxed">
              Arrange brushes, color wheels, layers, navigator, and paper controls to fit sketching,
              illustration, or focused study sessions — and return to Default layout anytime.
            </p>
          </div>

          {/* Interactive Layout Mode Tabs */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#121216] border border-white/12 self-start lg:self-end shrink-0 card-glow-sm">
            {[
              { id: 'default' as const, label: 'Default Docked' },
              { id: 'floating' as const, label: 'Floating Panels' },
              { id: 'fullscreen' as const, label: 'Full-Screen Canvas' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setLayoutMode(mode.id)}
                className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  layoutMode === mode.id
                    ? 'bg-white text-[#0E0D0C] shadow-xs'
                    : 'text-[#B2ACA2] hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Realistic Tablet Workspace Mockup with glowing shadow below */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 inset-x-10 h-20 rounded-full bg-[#E2C697]/26 blur-3xl"
          />
          <div className="relative rounded-[28px] p-3 sm:p-4 bg-[#141418] card-glow-hero border border-white/15">
            <div className="rounded-[20px] overflow-hidden bg-[#EAE5DC] border border-[#DCD6CA] flex flex-col min-h-[440px] sm:min-h-[540px] relative">
            {/* Top Workspace Header */}
            {layoutMode !== 'fullscreen' && (
              <>
                <div className="h-[52px] bg-[#FAF8F4] border-b border-[#DCD6CA] px-3 sm:px-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display font-semibold text-base sm:text-lg text-[#1B1917] whitespace-nowrap">
                      PETALS CANVAS
                    </span>
                    <span className="text-xs text-[#6B655C] truncate hidden sm:inline">
                      Botanical Peony Study · 2048 × 2048
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="p-2 rounded-lg text-[#5F5A52]"><Undo2 className="w-4 h-4" /></span>
                    <span className="p-2 rounded-lg text-[#5F5A52]"><Redo2 className="w-4 h-4" /></span>
                    <button
                      type="button"
                      onClick={onOpenStudio}
                      className="ml-1 px-3 py-1.5 rounded-lg bg-[#2B2825] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1B1917] cursor-pointer whitespace-nowrap"
                    >
                      Launch Live
                    </button>
                  </div>
                </div>

                {/* Customizable Subheader */}
                <div className="h-[44px] bg-[#FAF8F4] border-b border-[#DCD6CA] px-3 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1.5">
                    {[
                      { id: 'brushes' as const, label: 'Brushes', icon: <Brush className="w-3.5 h-3.5" /> },
                      { id: 'color' as const, label: 'Color Studio', icon: <Palette className="w-3.5 h-3.5" /> },
                      { id: 'layers' as const, label: 'Layers', icon: <Layers className="w-3.5 h-3.5" /> },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSubPanel(tab.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                          activeSubPanel === tab.id
                            ? 'bg-[#2B2825] border-[#2B2825] text-[#FAF8F4]'
                            : 'bg-[#EFECE5] border-[#DCD6CA] text-[#23211E] hover:bg-[#E5E0D6]'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    ))}
                    <span className="px-2.5 py-1.5 rounded-lg border border-[#DCD6CA] bg-[#EFECE5]/70 text-xs font-medium text-[#5F5A52] hidden md:inline-flex items-center gap-1.5 whitespace-nowrap">
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      Symmetry
                    </span>
                    <span className="px-2.5 py-1.5 rounded-lg border border-[#DCD6CA] bg-[#EFECE5]/70 text-xs font-medium text-[#5F5A52] hidden md:inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Map className="w-3.5 h-3.5" />
                      Navigator
                    </span>
                    <span className="px-2.5 py-1.5 rounded-lg border border-[#DCD6CA] bg-[#EFECE5]/70 text-xs font-medium text-[#5F5A52] hidden lg:inline-flex items-center gap-1.5 whitespace-nowrap">
                      <ScrollText className="w-3.5 h-3.5" />
                      Paper
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLayoutMode('default')}
                    className="px-2.5 py-1 rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] text-[11px] font-semibold text-[#5F5A52] hover:text-[#1B1917] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Default</span>
                  </button>
                </div>
              </>
            )}

            {/* Main Studio Body */}
            <div className="flex-1 flex relative overflow-hidden">
              {/* Left Tool Rail */}
              {layoutMode !== 'fullscreen' && (
                <div className="w-12 sm:w-14 bg-[#FAF8F4] border-r border-[#DCD6CA] py-3 flex flex-col items-center gap-2 shrink-0">
                  {[
                    { icon: <Brush className="w-4 h-4" />, active: true, label: 'Brush Tool' },
                    { icon: <Eraser className="w-4 h-4" />, active: false, label: 'Eraser Tool' },
                    { icon: <Pipette className="w-4 h-4" />, active: false, label: 'Eyedropper Tool' },
                    { icon: <Hand className="w-4 h-4" />, active: false, label: 'Pan Canvas' },
                    { icon: <Sliders className="w-4 h-4" />, active: false, label: 'Brush Controls' },
                  ].map((tool) => (
                    <span
                      key={tool.label}
                      title={tool.label}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        tool.active
                          ? 'bg-[#2B2825] text-[#FAF8F4]'
                          : 'text-[#5F5A52]'
                      }`}
                    >
                      {tool.icon}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => setLayoutMode('fullscreen')}
                    className="mt-auto w-9 h-9 rounded-lg text-[#5F5A52] hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer"
                    title="Preview Full-Screen Mode"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Center Drawing Paper Stage */}
              <div className="flex-1 p-5 sm:p-8 flex items-center justify-center relative">
                <div className="w-full max-w-[540px] aspect-[4/3] rounded-md overflow-hidden shadow-[0_14px_38px_rgba(35,33,30,0.18)] border border-[#D4CCC0] bg-[#F7F3EB]">
                  <img
                    src={botanicalImg}
                    alt="Artwork centered on the PETALS CANVAS paper sheet"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                {layoutMode === 'fullscreen' && (
                  <button
                    type="button"
                    onClick={() => setLayoutMode('default')}
                    className="absolute top-4 right-4 px-3.5 py-2 rounded-xl bg-[#FAF8F4]/92 border border-[#DCD6CA] text-xs font-semibold text-[#1B1917] shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Exit Full Screen</span>
                  </button>
                )}

                {/* Floating Window Mode Preview */}
                {layoutMode === 'floating' && (
                  <div className="hidden md:flex flex-col w-60 rounded-2xl bg-[#FAF8F4]/96 backdrop-blur-md border border-[#C8C0B2] shadow-2xl absolute right-6 top-6 overflow-hidden">
                    <div className="px-3 py-2 bg-[#EFECE5] border-b border-[#DCD6CA] flex items-center justify-between text-xs font-bold text-[#1B1917]">
                      <span>
                        {activeSubPanel === 'brushes'
                          ? 'Brush Settings · Floating'
                          : activeSubPanel === 'color'
                          ? 'Color Studio · Floating'
                          : 'Layers · Floating'}
                      </span>
                      <span className="text-[11px] font-normal text-[#6B655C]">Undocked</span>
                    </div>
                    <MockInspectorBody panel={activeSubPanel} />
                  </div>
                )}
              </div>

              {/* Right Docked Panel Mode */}
              {layoutMode === 'default' && (
                <div className="hidden md:flex flex-col w-64 bg-[#FAF8F4] border-l border-[#DCD6CA] shrink-0">
                  <div className="px-3.5 py-2.5 bg-[#EFECE5] border-b border-[#DCD6CA] flex items-center justify-between text-xs font-bold text-[#1B1917]">
                    <span>
                      {activeSubPanel === 'brushes'
                        ? 'Brush Studio'
                        : activeSubPanel === 'color'
                        ? 'Color Studio'
                        : 'Layers Panel'}
                    </span>
                    <span className="text-[11px] font-normal text-[#6B655C]">Right Dock</span>
                  </div>
                  <MockInspectorBody panel={activeSubPanel} />
                </div>
              )}
            </div>
            </div>
          </div>
        </div>

        {/* Workspace Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
          {highlights.map((item, idx) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-[#111115] p-5 space-y-2 card-glow-sm"
            >
              <div className="text-xs font-mono-num text-[#E2C697]">0{idx + 1}.</div>
              <h3 className="text-base font-semibold text-white">{item.title}</h3>
              <p className="text-sm text-[#B2ACA2] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#E2C697] transition-colors cursor-pointer"
          >
            <span>Customize your workspace inside the studio</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};

const MockInspectorBody: React.FC<{ panel: 'brushes' | 'color' | 'layers' }> = ({ panel }) => {
  if (panel === 'color') {
    return (
      <div className="p-3.5 space-y-3 text-xs">
        <div className="h-24 rounded-xl bg-gradient-to-br from-[#EFECE5] via-[#C8A67D] to-[#2B2825] border border-[#DCD6CA]" />
        <div className="flex items-center justify-between">
          <span className="text-[#5F5A52]">Active HEX</span>
          <span className="font-mono-num font-semibold text-[#1B1917]">#8C6F4D</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {['#2B2825', '#8C6F4D', '#5E6B5A', '#4B5E73'].map((hex) => (
            <span
              key={hex}
              className="h-6 rounded-md border border-black/15"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (panel === 'layers') {
    return (
      <div className="p-3.5 space-y-2 text-xs">
        {[
          { name: 'Peony Shading 4B', blend: 'Multiply · 85%', active: true },
          { name: 'Botanical Lineart', blend: 'Normal · 100%', active: false },
          { name: 'Rough Construction', blend: 'Normal · 42%', active: false },
        ].map((layer) => (
          <div
            key={layer.name}
            className={`p-2.5 rounded-xl border ${
              layer.active
                ? 'bg-[#EFECE5] border-[#8C6F4D]'
                : 'bg-[#FAF8F4] border-[#DCD6CA]'
            }`}
          >
            <div className="font-semibold text-[#1B1917]">{layer.name}</div>
            <div className="text-[11px] text-[#6B655C] mt-0.5">{layer.blend}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="p-3.5 space-y-3 text-xs">
      <div className="space-y-1">
        <div className="flex justify-between text-[#5F5A52]">
          <span>Brush Size</span>
          <span className="font-mono-num font-semibold text-[#1B1917]">18 px</span>
        </div>
        <div className="h-1.5 rounded-full bg-[#DCD6CA] overflow-hidden">
          <div className="h-full w-2/5 bg-[#2B2825] rounded-full" />
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-[#5F5A52]">
          <span>Paper Grain Bite</span>
          <span className="font-mono-num font-semibold text-[#1B1917]">72%</span>
        </div>
        <div className="h-1.5 rounded-full bg-[#DCD6CA] overflow-hidden">
          <div className="h-full w-3/4 bg-[#8C6F4D] rounded-full" />
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-[#5F5A52]">
          <span>Stabilization</span>
          <span className="font-mono-num font-semibold text-[#1B1917]">24%</span>
        </div>
        <div className="h-1.5 rounded-full bg-[#DCD6CA] overflow-hidden">
          <div className="h-full w-1/4 bg-[#2B2825] rounded-full" />
        </div>
      </div>
    </div>
  );
};
