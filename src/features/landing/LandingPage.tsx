import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { BrushesShowcaseSection } from './BrushesShowcaseSection';
import { WorkspaceShowcaseSection } from './WorkspaceShowcaseSection';
import { ColorAndLayersSection } from './ColorAndLayersSection';
import { MediaRoadmapSection } from './MediaRoadmapSection';
import { TabletAndFilesSection } from './TabletAndFilesSection';
import { LandingFooterAndCta } from './LandingFooterAndCta';

const ARTIST_PROFILE_KEY = 'petals_studio_artist_name';

interface LandingPageProps {
  projectCount: number;
  onOpenStudio: () => void;
  onStartWithBrush: (brushId: string) => void;
  onOpenLibrary: () => void;
  onOpenTutorials: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  projectCount,
  onOpenStudio,
  onStartWithBrush,
  onOpenLibrary,
  onOpenTutorials,
}) => {
  const [artistName, setArtistName] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ARTIST_PROFILE_KEY);
    } catch {
      return null;
    }
  });
  const [signInOpen, setSignInOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(artistName ?? '');
  const [signInError, setSignInError] = useState<string | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (cleaned.length < 2) {
      setSignInError('Please enter at least 2 characters for your studio name.');
      return;
    }
    try {
      localStorage.setItem(ARTIST_PROFILE_KEY, cleaned);
    } catch {
      // ignore storage failure
    }
    setArtistName(cleaned);
    setSignInError(null);
    setSignInOpen(false);
  };

  const handleSignOut = () => {
    try {
      localStorage.removeItem(ARTIST_PROFILE_KEY);
    } catch {
      // ignore
    }
    setArtistName(null);
    setNameDraft('');
    setSignInOpen(false);
  };

  return (
    <div className="min-h-screen w-full bg-[#070709] text-[#F5F2EC] flex flex-col">
      <LandingNavbar
        artistName={artistName}
        onOpenStudio={onOpenStudio}
        onOpenSignIn={() => {
          setSignInError(null);
          setNameDraft(artistName ?? '');
          setSignInOpen(true);
        }}
      />

      <main className="flex-1">
        <LandingHero
          onStartCreating={onOpenStudio}
          onOpenLibrary={onOpenLibrary}
          projectCount={projectCount}
        />

        <BrushesShowcaseSection onStartWithBrush={onStartWithBrush} />

        <WorkspaceShowcaseSection onOpenStudio={onOpenStudio} />

        <ColorAndLayersSection />

        <MediaRoadmapSection onStartCreating={onOpenStudio} />

        <TabletAndFilesSection
          onOpenStudio={onOpenStudio}
          onOpenLibrary={onOpenLibrary}
        />

        <LandingFooterAndCta
          onEnterStudio={onOpenStudio}
          onOpenLibrary={onOpenLibrary}
          onOpenTutorials={onOpenTutorials}
        />
      </main>

      {/* Studio Pass / Local Artist Sign In Modal */}
      {signInOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSignInOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#121216] border border-white/15 p-6 card-glow space-y-5 text-[#F5F2EC]"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  Artist Studio Pass
                </h2>
                <p className="text-xs text-[#A39E95] mt-0.5">
                  Personalize your local studio workspace on this device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSignInOpen(false)}
                aria-label="Close sign in dialog"
                className="w-9 h-9 rounded-lg hover:bg-white/10 text-[#C8C2B8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="studio-artist-name"
                  className="block text-xs font-semibold text-[#EAE4D9]"
                >
                  Artist Name or Signature
                </label>
                <input
                  id="studio-artist-name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Elena Vance"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-sm text-white placeholder:text-white/35"
                />
                {signInError && <p className="text-xs text-red-400">{signInError}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-white text-[#121215] text-sm font-semibold hover:bg-[#EFECE5] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{artistName ? 'Update Studio Name' : 'Sign In Locally'}</span>
                </button>
                {artistName && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[44px] px-4 rounded-xl border border-white/15 bg-white/8 text-xs font-semibold text-[#C6BFB3] hover:text-white cursor-pointer"
                  >
                    Sign Out
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-[#9C9488]">
                <span>{projectCount} local project(s) saved</span>
                <button
                  type="button"
                  onClick={() => {
                    setSignInOpen(false);
                    onOpenStudio();
                  }}
                  className="font-semibold text-[#E2C697] hover:underline cursor-pointer"
                >
                  Enter Workspace Directly
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
