import React, { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/useAppInstallAndUpdates';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handlePress = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePress}
        className={
          compact
            ? 'px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-400/60 text-[11px] font-bold text-white whitespace-nowrap transition-colors'
            : 'flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/60 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition-colors'
        }
      >
        <span>📲</span>
        <span>{isInstallable ? 'Install App' : compact ? 'App / APK' : 'Install on Android / Mobile'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                📲 Install CONGO LIFE on Mobile
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                ✕
              </button>
            </div>

            {isIOS ? (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs text-slate-200 leading-relaxed">
                <div className="font-bold text-amber-300">🍎 iPhone / iPad (Safari)</div>
                <p>1. Tap the <strong>Share</strong> icon in Safari at the bottom.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                <p>3. Launch CONGO LIFE full-screen from your Home Screen!</p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs text-slate-200 leading-relaxed">
                <div className="font-bold text-emerald-300">
                  🤖 {isAndroid ? 'Android Direct Install (Chrome / Edge)' : 'Android & Desktop App Install'}
                </div>
                <p>1. Open the app directly in Chrome (not inside an embedded preview frame).</p>
                <p>2. Tap Chrome menu <strong>⋮</strong> → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                <p>3. It installs like a native Android app with full-screen mode, icon & offline caching.</p>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-1.5 text-xs text-amber-100 leading-relaxed">
              <div className="font-bold text-amber-300">📦 Need a standalone .APK file?</div>
              <p>
                This cloud editor cannot compile Android native binaries because Java/Gradle/Android SDK are not installed here. To package a signed <strong>.APK</strong>, open{' '}
                <span className="font-mono text-amber-300">pwabuilder.com</span> and paste your published app URL — it generates an installable Android APK directly from this PWA.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) setShowGuide(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                >
                  📲 Install Now
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xl border border-amber-400">
      <span>📡</span>
      <span>Offline Mode — Cached game data active</span>
    </div>
  );
};
