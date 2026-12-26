import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#C8B8A0] bg-[#EFE9DF] text-[#23211E] hover:bg-[#E5DDD0] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-medium ${
          compact ? 'px-4 py-2 text-xs min-h-[42px]' : 'w-full px-5 py-3 text-sm min-h-[48px]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install Studio</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4CCC0] bg-[#FAF8F4] text-[#23211E] hover:bg-[#EFECE5] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-medium ${
            compact ? 'px-4 py-2 text-xs min-h-[42px]' : 'w-full px-5 py-3 text-sm min-h-[48px]'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install on iPad / iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#DCD6CA] bg-[#FAF8F4] p-6 text-[#23211E] shadow-2xl">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-2xl font-semibold text-[#1B1917]">
                  Add to Home Screen
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#EAE5DC] cursor-pointer"
                  aria-label="Close instructions"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-3 text-sm text-[#5F5A52] leading-relaxed">
                Install PETALS CANVAS for full-screen offline drawing:
              </p>
              <ol className="mt-3 space-y-2 text-sm text-[#23211E] list-decimal list-inside">
                <li>Tap the Share icon in Safari.</li>
                <li>Scroll and select Add to Home Screen.</li>
                <li>Tap Add to launch in studio mode.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[46px] rounded-xl bg-[#2B2825] py-3 text-sm font-medium text-[#FAF8F4] hover:bg-[#1B1917] transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 left-5 z-50 rounded-xl border border-[#C8B8A0] bg-[#FAF8F4]/95 px-4 py-2.5 text-xs font-medium text-[#23211E] shadow-lg backdrop-blur-sm"
    >
      Offline mode — all drawing and local saves remain active
    </div>
  );
};
