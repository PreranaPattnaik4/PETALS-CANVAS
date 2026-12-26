import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import botanicalImg from '../../assets/images/media_graphite_botanical_1798284043331.jpg';
import strokesImg from '../../assets/images/brushes_graphite_strokes_1798284039434.jpg';
import painterlyImg from '../../assets/images/media_painterly_study_1798284043804.jpg';

interface MediaRoadmapSectionProps {
  onStartCreating: () => void;
}

interface RoadmapPhase {
  id: string;
  phaseLabel: string;
  title: string;
  status: 'Available' | 'Coming';
  summary: string;
  mediums: string[];
  imageUrl?: string;
  imageAlt?: string;
}

const PHASES: RoadmapPhase[] = [
  {
    id: 'phase-1',
    phaseLabel: 'Phase 1',
    title: 'Graphite & Sketching',
    status: 'Available',
    summary:
      'Pressure-sensitive HB through 6B graphite grades, 0.5mm mechanical drafting lead, gestural sketch & crosshatch pencils, flat shading lead, vinyl/kneaded erasers, and ten paper grain stocks — ready to draw with today.',
    mediums: ['HB · 2B · 4B · 6B', 'Mechanical 0.5', 'Crosshatch', 'Shading', 'Kneaded Eraser'],
    imageUrl: botanicalImg,
    imageAlt: 'Botanical graphite study demonstrating Phase 1 HB to 6B shading on cotton paper',
  },
  {
    id: 'phase-2',
    phaseLabel: 'Phase 2',
    title: 'Colored Pencils, Crayons, Charcoal, Ink & Calligraphy',
    status: 'Coming',
    summary:
      'Planned dry & ink engines designed around wax bloom layering, grainy crayon texture, dusty vine and compressed charcoal smudge physics, waterproof technical liners, and velocity-reactive brush calligraphy.',
    mediums: ['Wax Colored Pencils', 'Crayons', 'Vine & Compressed Charcoal', 'Brush Pen & Dip Nib'],
    imageUrl: strokesImg,
    imageAlt: 'Textured paper tooth grain study for dry media and expressive linework',
  },
  {
    id: 'phase-3',
    phaseLabel: 'Phase 3',
    title: 'Watercolor, Gouache, Acrylic, Oil & Painting Media',
    status: 'Coming',
    summary:
      'Upcoming wet pigment simulation built for translucent watercolor blooms, creamy matte gouache coverage, soft pastel chalk dust, and heavy sculptural bristle acrylic and impasto oil mixing.',
    mediums: ['Watercolor Washes', 'Matte Gouache', 'Soft Pastel', 'Impasto Oil & Acrylic'],
    imageUrl: painterlyImg,
    imageAlt: 'Physical watercolor, gouache, pastel, and impasto oil painting swatch study',
  },
  {
    id: 'phase-4',
    phaseLabel: 'Phase 4',
    title: 'Advanced Editing & Layer Systems',
    status: 'Coming',
    summary:
      'Next-generation architectural workflow expansions introducing clipping masks, non-destructive tonal filters, distortion sculpting, multi-page storybooks, and precision perspective rulers.',
    mediums: ['Clipping Masks', 'Liquify & Effects', 'Perspective Guides', 'Page Assist'],
  },
];

export const MediaRoadmapSection: React.FC<MediaRoadmapSectionProps> = ({
  onStartCreating,
}) => {
  const [activePhaseId, setActivePhaseId] = useState<string>('phase-1');
  const activePhase = PHASES.find((p) => p.id === activePhaseId) ?? PHASES[0];

  return (
    <section
      id="whats-coming"
      className="bg-[#070709] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-12">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
            Artistic Media Roadmap
          </p>
          <h2
            className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-white text-balance"
            style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
          >
            Traditional Art, Digital Freedom.
          </h2>
          <p className="text-sm sm:text-base text-[#B8B2A8] leading-relaxed">
            Built step by step with tactile honesty. Explore Phase 1 graphite and sketching in the
            studio today alongside the planned expansion phases ahead.
          </p>
        </div>

        {/* Interactive Phase Selector + Demonstration Frame */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left 4-Phase List */}
          <div className="lg:col-span-6 space-y-3.5">
            {PHASES.map((phase) => {
              const selected = phase.id === activePhase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => setActivePhaseId(phase.id)}
                  className={`w-full text-left p-5 rounded-2xl border transition-all cursor-pointer card-glow-sm ${
                    selected
                      ? 'bg-[#17161B] border-[#E2C697]'
                      : 'bg-[#111115] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="text-xs font-mono-num text-[#E2C697]">
                      {phase.phaseLabel}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        phase.status === 'Available' ? 'text-white' : 'text-[#8E8980]'
                      }`}
                    >
                      {phase.status}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    {phase.phaseLabel} — {phase.title} ({phase.status})
                  </h3>
                  <p className="mt-1.5 text-sm text-[#B2ACA2] leading-relaxed">
                    {phase.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Large Demonstration Frame */}
          <div className="lg:col-span-6 relative flex flex-col">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-6 inset-x-8 h-16 rounded-full bg-[#E2C697]/22 blur-3xl"
            />
            <div className="relative flex-1 flex flex-col rounded-3xl overflow-hidden border border-white/14 bg-[#121216] card-glow">
              <div className="aspect-[4/3] w-full bg-[#18181D] overflow-hidden relative">
                {activePhase.imageUrl ? (
                  <img
                    src={activePhase.imageUrl}
                    alt={activePhase.imageAlt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#121216] p-8 flex flex-col justify-center gap-4 text-[#FAF8F4]">
                    <div className="text-xs font-mono-num text-[#E2C697]">
                      Layer Compositing Architecture
                    </div>
                    <div className="space-y-3 max-w-md">
                      {[
                        { name: 'Group · Botanical Foreground', depth: 0, meta: 'Clipping Parent' },
                        { name: 'Layer Mask · Soft Vignette', depth: 1, meta: 'Non-Destructive Alpha' },
                        { name: 'Adjustment · Curves & Balance', depth: 1, meta: 'Live Non-Destructive' },
                        { name: 'Background Canvas Tooth', depth: 0, meta: 'Cold-Pressed 300 GSM' },
                      ].map((row) => (
                        <div
                          key={row.name}
                          style={{ marginLeft: row.depth * 24 }}
                          className="p-3.5 rounded-xl border border-white/12 bg-[#1A1A20] flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-white">{row.name}</span>
                          <span className="font-mono-num text-[#9C968D]">{row.meta}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#E2C697] font-mono-num">
                    <span>{activePhase.phaseLabel} Showcase</span>
                    <span>Status: {activePhase.status}</span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                    {activePhase.title}
                  </h3>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#B2ACA2]">
                    {activePhase.mediums.map((m, idx) => (
                      <React.Fragment key={m}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{m}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {activePhase.status === 'Available' ? (
                  <button
                    type="button"
                    onClick={onStartCreating}
                    className="self-start inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-white text-[#0E0D0C] text-sm font-semibold hover:bg-[#EFECE5] transition-colors cursor-pointer whitespace-nowrap shadow-[0_8px_22px_-6px_rgba(226,198,151,0.38)]"
                  >
                    <span>Try Graphite &amp; Sketching Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <p className="text-xs text-[#9C968D]">
                    In development for upcoming studio updates — Phase 1 tools are live in the canvas today.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
