import React from 'react';
import { FolderOpen, Download, HardDrive, ShieldCheck } from 'lucide-react';
import stylusDeskImg from '../../assets/images/workspace_stylus_desk_1798284042585.jpg';

interface TabletAndFilesSectionProps {
  onOpenStudio: () => void;
  onOpenLibrary: () => void;
}

const TABLET_CAPABILITIES = [
  {
    title: 'Pressure-Sensitive Drawing',
    detail: 'Hardware pen pressure maps smoothly to graphite darkness, opacity, flow, and tapered stroke weight.',
  },
  {
    title: 'Stylus Tilt Support',
    detail: 'Tilt your stylus sideways to broaden shading leads naturally like holding a traditional wooden pencil.',
  },
  {
    title: 'Palm Rejection Mode',
    detail: 'Enable Stylus-Only drawing inside Studio Settings so your wrist rests comfortably against the glass.',
  },
  {
    title: 'Pinch-to-Zoom & Canvas Rotation',
    detail: 'Rotate the artboard freely for natural wrist arcs and pinch smoothly from 10% overview to 800% detail.',
  },
  {
    title: 'Touch-Friendly Studio Controls',
    detail: 'Minimum 44 px sliders, dockable tabs, and quick-restore buttons built cleanly for fingers and pens alike.',
  },
  {
    title: 'Progressive Web App & Offline Ready',
    detail: 'Install PETALS CANVAS directly onto your tablet home screen and paint smoothly without an internet connection.',
  },
];

const FILE_FORMAT_SPECS = [
  { name: 'Local IndexedDB Autosave', detail: 'Every brush session saves incrementally in your browser database.' },
  { name: 'Native .petals Project Files', detail: 'Back up full multi-layer artwork with paper surface settings.' },
  { name: 'Lossless PNG Export', detail: 'Crisp uncompressed gallery export with full resolution intact.' },
  { name: 'Transparent PNG Export', detail: 'Toggle transparent background to isolate linework or stickers.' },
  { name: 'Compact JPG & WebP Export', detail: 'Fast web-ready exports with adjustable visual quality.' },
  { name: 'Complete Offline Ownership', detail: 'Zero cloud lock-in, zero forced accounts, and zero uploads required.' },
];

export const TabletAndFilesSection: React.FC<TabletAndFilesSectionProps> = ({
  onOpenStudio,
  onOpenLibrary,
}) => {
  return (
    <>
      {/* SECTION 9: DESIGNED FOR TABLET ARTISTS */}
      <section className="bg-[#0A0A0D] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
                Tablet &amp; Stylus Architecture
              </p>
              <h2
                className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-white text-balance"
                style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
              >
                Made for the Way Artists Create.
              </h2>
              <p className="text-sm sm:text-base text-[#B8B2A8] leading-relaxed">
                Coalesced high-frequency pointer sampling captures rapid hatching, subtle pressure
                ramps, and natural hand angles without stutter — on tablet displays or desktop pen
                monitors.
              </p>
            </div>

            <div className="lg:col-span-7 relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 inset-x-8 h-16 rounded-full bg-[#E2C697]/24 blur-3xl"
              />
              <div className="relative rounded-3xl overflow-hidden border border-white/14 bg-[#121216] aspect-[16/9] card-glow">
                <img
                  src={stylusDeskImg}
                  alt="Digital illustrator sketching with a stylus on a tilted studio tablet"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-4">
            {TABLET_CAPABILITIES.map((cap, idx) => (
              <div
                key={cap.title}
                className="rounded-2xl border border-white/10 bg-[#111115] p-5 space-y-2 card-glow-sm"
              >
                <div className="text-xs font-mono-num text-[#E2C697]">0{idx + 1}.</div>
                <h3 className="text-base font-semibold text-white">{cap.title}</h3>
                <p className="text-sm text-[#B2ACA2] leading-relaxed">{cap.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 10: YOUR ART. YOUR FILES. */}
      <section
        id="about"
        className="bg-[#070709] text-[#F5F2EC] py-20 sm:py-24 lg:py-28 border-b border-white/10"
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
              Local-First Storage &amp; Open Exports
            </p>
            <h2
              className="font-display font-semibold tracking-[-0.02em] leading-[1.06] text-white text-balance"
              style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)' }}
            >
              Your Creative Work Stays Yours.
            </h2>
            <p className="text-sm sm:text-base text-[#B8B2A8] leading-relaxed">
              Your drawings live directly on your device through local IndexedDB persistence and
              portable `.petals` archives. No mandatory cloud sync traps, no training scraping —
              just reliable local storage and clean exports whenever you are ready to share.
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenStudio}
                className="px-5 py-3 min-h-[44px] rounded-xl bg-white text-[#0E0D0C] text-sm font-semibold hover:bg-[#EFECE5] transition-colors cursor-pointer whitespace-nowrap shadow-[0_8px_22px_-6px_rgba(226,198,151,0.38)]"
              >
                Open Studio Canvas
              </button>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl border border-white/20 bg-white/6 text-white text-sm font-medium hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-4 h-4 text-[#E2C697]" />
                <span>Browse Project Library</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FILE_FORMAT_SPECS.map((spec, i) => (
              <div
                key={spec.name}
                className="rounded-2xl border border-white/12 bg-[#121216] p-5 space-y-2 card-glow-sm"
              >
                <div className="flex items-center justify-between text-xs text-[#E2C697]">
                  <span className="font-mono-num">0{i + 1}</span>
                  {i < 2 ? (
                    <HardDrive className="w-4 h-4" />
                  ) : i < 5 ? (
                    <Download className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                </div>
                <h3 className="text-base font-semibold text-white">{spec.name}</h3>
                <p className="text-sm text-[#B2ACA2] leading-relaxed">{spec.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
