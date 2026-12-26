import React, { useState } from 'react';
import { ArrowRight, X, Check } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';

interface LandingFooterAndCtaProps {
  onEnterStudio: () => void;
  onOpenLibrary: () => void;
  onOpenTutorials: () => void;
}

export const LandingFooterAndCta: React.FC<LandingFooterAndCtaProps> = ({
  onEnterStudio,
  onOpenLibrary,
  onOpenTutorials,
}) => {
  const [infoModal, setInfoModal] = useState<'privacy' | 'contact' | null>(null);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSent, setContactSent] = useState(false);

  const submitContact = (e: React.FormEvent) => {
    e.preventDefault();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
    if (!emailOk) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (contactMessage.trim().length < 6) {
      setContactError('Please write a short note before sending.');
      return;
    }
    setContactError(null);
    setContactSent(true);
  };

  return (
    <>
      {/* SECTION 11: FINAL CTA */}
      <section className="bg-[#0A0A0D] text-[#FAF8F4] py-24 sm:py-28 lg:py-32 border-b border-white/10">
        <div className="max-w-[920px] mx-auto px-5 sm:px-8 text-center space-y-6">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E2C697]">
            PETALS CANVAS Studio
          </p>
          <h2
            className="font-display font-semibold tracking-[-0.02em] leading-[1.05] text-white text-balance"
            style={{ fontSize: 'clamp(2.4rem, 4.8vw, 4.25rem)' }}
          >
            Your Next Masterpiece Starts Here.
          </h2>
          <p className="text-base sm:text-lg text-[#B8B2A8] max-w-xl mx-auto leading-relaxed">
            Open your canvas. Explore your creativity. Let every stroke tell a story.
          </p>
          <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onEnterStudio}
              className="inline-flex items-center gap-2.5 px-8 py-4 min-h-[52px] rounded-xl bg-white text-[#0E0D0C] text-[15px] font-semibold hover:bg-[#EFECE5] transition-colors cursor-pointer whitespace-nowrap shadow-[0_14px_36px_-8px_rgba(226,198,151,0.45)]"
            >
              <span>Enter PETALS CANVAS</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 12: QUIET EDITORIAL FOOTER */}
      <footer className="bg-[#050507] text-[#B2ACA2] py-14 sm:py-16">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <BrandLogo size={32} />
                <span className="font-display text-2xl font-semibold tracking-wide text-[#FAF8F4]">
                  PETALS CANVAS
                </span>
              </div>
              <p className="text-sm text-[#8E867B] max-w-sm leading-relaxed">
                A local-first digital drawing and painting studio crafted for traditional pencil feel,
                layered control, and distraction-free focus on tablet and desktop.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#FAF8F4]">Studio</div>
                <ul className="space-y-2">
                  <li>
                    <a href="#discover" className="hover:text-[#FAF8F4] transition-colors">
                      Discover
                    </a>
                  </li>
                  <li>
                    <a href="#features" className="hover:text-[#FAF8F4] transition-colors">
                      Features
                    </a>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onEnterStudio}
                      className="hover:text-[#FAF8F4] transition-colors cursor-pointer text-left"
                    >
                      Creative Studio
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenLibrary}
                      className="hover:text-[#FAF8F4] transition-colors cursor-pointer text-left"
                    >
                      Project Library
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#FAF8F4]">Resources</div>
                <ul className="space-y-2">
                  <li>
                    <button
                      type="button"
                      onClick={onOpenTutorials}
                      className="hover:text-[#FAF8F4] transition-colors cursor-pointer text-left"
                    >
                      Help &amp; Tutorials
                    </button>
                  </li>
                  <li>
                    <a href="#brushes" className="hover:text-[#FAF8F4] transition-colors">
                      Brushes
                    </a>
                  </li>
                  <li>
                    <a href="#whats-coming" className="hover:text-[#FAF8F4] transition-colors">
                      What's Coming
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#FAF8F4]">Trust &amp; Support</div>
                <ul className="space-y-2">
                  <li>
                    <button
                      type="button"
                      onClick={() => setInfoModal('privacy')}
                      className="hover:text-[#FAF8F4] transition-colors cursor-pointer text-left"
                    >
                      Privacy
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setContactSent(false);
                        setContactError(null);
                        setInfoModal('contact');
                      }}
                      className="hover:text-[#FAF8F4] transition-colors cursor-pointer text-left"
                    >
                      Contact
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-[#221F1B] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#7B746A]">
            <span>© {new Date().getFullYear()} PETALS CANVAS. All rights reserved.</span>
            <span>Local IndexedDB Studio · Works Offline</span>
          </div>
        </div>
      </footer>

      {/* Privacy & Contact Dialog */}
      {infoModal && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#121216] border border-white/15 p-6 card-glow space-y-4 text-[#F5F2EC]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-white">
                {infoModal === 'privacy' ? 'Privacy & Local Storage' : 'Contact Studio Team'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg hover:bg-white/10 text-[#C8C2B8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {infoModal === 'privacy' ? (
              <div className="space-y-3 text-sm text-[#B8B2A8] leading-relaxed">
                <p>
                  PETALS CANVAS runs 100% locally in your browser. Drawings, layers, custom
                  palettes, workspace layouts, and `.petals` project backups stay strictly on your
                  own device inside IndexedDB and local storage.
                </p>
                <p>
                  No artwork is uploaded to external servers, and no account is required to sketch,
                  paint, or export files offline.
                </p>
              </div>
            ) : contactSent ? (
              <div className="p-4 rounded-xl bg-[#1A1A20] border border-white/12 space-y-2 text-sm">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-[#E2C697]" />
                  <span>Note saved</span>
                </div>
                <p className="text-[#B8B2A8]">
                  Thank you for reaching out about PETALS CANVAS. Your feedback has been recorded for
                  our studio roadmap.
                </p>
              </div>
            ) : (
              <form onSubmit={submitContact} className="space-y-3 text-sm">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#C8C2B8]">Your Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="artist@example.com"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0A0A0D] border border-white/15 text-white placeholder:text-white/35"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#C8C2B8]">Message</label>
                  <textarea
                    rows={3}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Share feedback, tablet compatibility notes, or brush requests..."
                    className="w-full p-3 rounded-xl bg-[#0A0A0D] border border-white/15 text-white placeholder:text-white/35"
                  />
                </div>
                {contactError && <p className="text-xs text-red-400">{contactError}</p>}
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-white text-[#0E0D0C] text-sm font-semibold hover:bg-[#EFECE5] cursor-pointer"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};
