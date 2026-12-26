import React, { useState } from 'react';
import { ArrowRight, Compass, FolderOpen } from 'lucide-react';
import heroTabletFallback from '../../assets/images/hero_tablet_studio_1798284041121.jpg';

const HERO_SHOWCASE_URL =
  'https://www.dropbox.com/scl/fi/pw7a6c845utrc0txbg56s/c124c286-c31b-42a6-a5f8-80c6eeed6596.png?rlkey=9hib192hpvuc2tm3ovokfibed&st=c03tuzla&raw=1';

interface LandingHeroProps {
  onStartCreating: () => void;
  onOpenLibrary: () => void;
  projectCount: number;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  onStartCreating,
  onOpenLibrary,
  projectCount,
}) => {
  const [heroImgSrc, setHeroImgSrc] = useState(HERO_SHOWCASE_URL);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleHeroImgError = () => {
    if (heroImgSrc !== heroTabletFallback) {
      setHeroImgSrc(heroTabletFallback);
    } else {
      setHeroImgFailed(true);
    }
  };

  return (
    <section
      id="discover"
      className="relative overflow-hidden bg-[#070709] text-[#F5F2EC] pt-12 pb-20 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 border-b border-white/10"
    >
      {/* Subtle contour curves on pure black backdrop */}
      <svg
        viewBox="0 0 1440 720"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-full opacity-20"
      >
        <path
          d="M-60 540 C 210 380, 420 620, 740 430 C 1020 260, 1210 420, 1500 180"
          stroke="#E2C697"
          strokeWidth="1.2"
        />
        <path
          d="M-40 590 C 260 440, 480 650, 790 470 C 1080 300, 1260 445, 1520 230"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="0.9"
          strokeDasharray="6 8"
        />
        <path
          d="M110 70 C 310 170, 520 50, 760 140"
          stroke="#E2C697"
          strokeWidth="1"
        />
      </svg>

      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Centered Editorial Proposition */}
        <div className="max-w-3xl mx-auto text-center space-y-6 landing-rise">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
            PETALS CANVAS · Digital Drawing &amp; Painting Studio
          </p>

          <h1
            className="font-display font-semibold text-white tracking-[-0.02em] leading-[1.03] text-balance"
            style={{ fontSize: 'clamp(2.65rem, 5.2vw, 4.75rem)' }}
          >
            Your Canvas. Your Imagination. Your World.
          </h1>

          <p className="text-base sm:text-lg text-[#B8B2A8] leading-relaxed max-w-2xl mx-auto">
            An expressive digital drawing and painting studio designed for artists, illustrators,
            sketchers and creative minds. Bring your imagination to life, one stroke at a time.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={onStartCreating}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 min-h-[48px] rounded-xl bg-white text-[#0E0D0C] text-[15px] font-semibold hover:bg-[#EFECE5] transition-all cursor-pointer shadow-[0_12px_32px_-8px_rgba(226,198,151,0.45)] whitespace-nowrap shrink-0"
            >
              <span>Start Creating</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href="#features"
              className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl border border-white/20 bg-white/6 text-white text-[15px] font-medium hover:bg-white/12 transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4 text-[#E2C697]" />
              <span>Explore Features</span>
            </a>

            {projectCount > 0 && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-2 px-4 py-3 min-h-[48px] text-sm font-medium text-[#C8C2B8] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-4 h-4 text-[#E2C697]" />
                <span>Saved Artwork ({projectCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Large Visual Showcase Stage with ambient glow shadow below the card */}
        <div className="mt-12 sm:mt-16 relative max-w-[1140px] mx-auto landing-rise">
          {/* Diffused glowing floor halo directly underneath card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 inset-x-10 h-20 rounded-full bg-[#E2C697]/28 blur-3xl"
          />

          <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#121216] card-glow-hero">
            <div className="relative aspect-[16/9] w-full bg-[#101014]">
              {!heroImgFailed ? (
                <img
                  src={heroImgSrc}
                  alt="Artist creating digital illustration on tablet with stylus in the PETALS CANVAS studio"
                  referrerPolicy="no-referrer"
                  onError={handleHeroImgError}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-gradient-to-br from-[#1C1B1F] via-[#121216] to-[#0A0A0D] text-white">
                  <p className="font-display text-2xl sm:text-3xl font-semibold">
                    PETALS CANVAS Studio
                  </p>
                  <p className="text-sm text-[#A6A096] mt-2 max-w-md">
                    Pencil, Crayon, Colored Pencil, and Layered Illustration Workspace
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

              <div className="absolute inset-x-4 bottom-4 sm:inset-x-7 sm:bottom-6 flex flex-wrap items-end justify-between gap-4 text-[#FAF8F4]">
                <div>
                  <p className="font-display text-xl sm:text-2xl font-semibold leading-tight">
                    PETALS CANVAS Studio
                  </p>
                  <p className="text-xs sm:text-sm text-white/80 mt-1">
                    Pressure-Sensitive Pencils · Paper Textures · Layered Studio
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onStartCreating}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-white/95 text-[#0E0D0C] text-xs font-semibold hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open Live Canvas
                </button>
              </div>
            </div>
          </div>

          {/* Crisp capability index row */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-2">
            {[
              { label: 'Brush Size Range', value: '1 – 1000 px' },
              { label: 'Paper Surfaces', value: '10 Tactile Stocks' },
              { label: 'Blend & Layer Tools', value: 'Groups · Masks · Alpha Lock' },
              { label: 'Storage Model', value: '100% Local IndexedDB' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/10 bg-[#111115] p-4 card-glow-sm"
              >
                <div className="text-xs text-[#9C968D]">{item.label}</div>
                <div className="mt-1 text-sm sm:text-base font-semibold text-white font-mono-num">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
