import React, { useState } from 'react';
import { Menu, X, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';

interface LandingNavbarProps {
  artistName: string | null;
  onOpenStudio: () => void;
  onOpenSignIn: () => void;
}

const NAV_LINKS = [
  { href: '#discover', label: 'Discover' },
  { href: '#features', label: 'Features' },
  { href: '#brushes', label: 'Brushes' },
  { href: '#creative-tools', label: 'Creative Tools' },
  { href: '#whats-coming', label: "What's Coming" },
  { href: '#about', label: 'About' },
];

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  artistName,
  onOpenStudio,
  onOpenSignIn,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-[#070709]/88 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Brand Lockup */}
        <a
          href="#discover"
          className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C697] rounded-lg"
        >
          <BrandLogo size={34} />
          <span className="font-display text-[22px] sm:text-2xl font-semibold tracking-wide text-white leading-none">
            PETALS CANVAS
          </span>
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 text-[14px] font-medium text-[#B2ACA2]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-white transition-colors relative after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1.5px] after:bg-[#E2C697] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-none focus-visible:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Right Actions + Mobile Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSignIn}
            className="hidden sm:inline-flex items-center px-3.5 py-2 min-h-[40px] text-[14px] font-medium text-[#D6D0C6] hover:text-[#E2C697] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {artistName ? artistName : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-white text-[#0E0D0C] text-[14px] font-semibold hover:bg-[#EFECE5] transition-colors cursor-pointer shadow-[0_6px_20px_-4px_rgba(226,198,151,0.35)] whitespace-nowrap shrink-0"
          >
            <span>Open Studio</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl border border-white/15 bg-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Tablet & Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#0D0D10] px-5 py-4 space-y-2 shadow-2xl">
          <nav aria-label="Mobile" className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-3 rounded-xl flex items-center text-sm font-medium text-[#EAE4D9] hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-white/10 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSignIn();
              }}
              className="flex-1 min-h-[44px] px-4 rounded-xl border border-white/15 bg-white/5 text-sm font-medium text-[#EAE4D9] cursor-pointer whitespace-nowrap"
            >
              {artistName ? `Signed in: ${artistName}` : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenStudio();
              }}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-white text-sm font-semibold text-[#0E0D0C] cursor-pointer whitespace-nowrap"
            >
              Open Studio
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
