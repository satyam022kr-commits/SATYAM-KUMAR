import React, { useState } from 'react';
import { Download, Smartphone, X, CheckCircle, Apple, Monitor } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'header' | 'banner' | 'sidebar';
  onOpenApkModal?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  variant = 'header',
  onOpenApkModal,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  // If already running standalone, hide the prompt
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (!outcome) {
        setShowModal(true);
      }
    } else {
      setShowModal(true);
    }
  };

  return (
    <>
      {variant === 'header' && (
        <button
          onClick={handleInstallClick}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs shadow-sm transition-all active:scale-95 ${className}`}
          title="Install Stepping Stone Academy App on your Android Phone, Tablet or PC"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>
      )}

      {variant === 'sidebar' && (
        <button
          onClick={handleInstallClick}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-medium text-xs shadow-md hover:from-emerald-700 hover:to-teal-800 transition ${className}`}
        >
          <Download className="w-4 h-4" />
          <div className="text-left">
            <p className="font-bold">Install SSA App</p>
            <p className="text-[10px] text-emerald-100">Android & Desktop PWA</p>
          </div>
        </button>
      )}

      {variant === 'banner' && (
        <div className={`p-4 rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-900 text-white border border-blue-700/60 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4 ${className}`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center p-2 border border-white/20">
              <img src="/pwa-192x192.png" alt="SSA App" className="w-full h-full object-contain" />
            </div>
            <div>
              <h4 className="font-bold text-sm">Install STEPPING STONE ACADEMY App</h4>
              <p className="text-xs text-blue-200">Instant access from your home screen with offline capability.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleInstallClick}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-md transition"
            >
              <Smartphone className="w-4 h-4" />
              Install on Device
            </button>
            {onOpenApkModal && (
              <button
                onClick={onOpenApkModal}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold border border-white/20 transition"
              >
                Android APK Info
              </button>
            )}
          </div>
        </div>
      )}

      {/* Installation Instruction Modal for all platforms */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-blue-900 to-indigo-950 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 p-1 border border-white/20 flex items-center justify-center">
                  <img src="/pwa-192x192.png" alt="SSA Icon" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Install Stepping Stone Academy</h3>
                  <p className="text-xs text-blue-200">Direct Home Screen Installation</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 transition text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {isIOS ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
                    <Apple className="w-5 h-5 text-blue-600" />
                    <span>How to Install on iPhone / iPad (iOS Safari):</span>
                  </div>
                  <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pl-2">
                    <li className="flex items-start gap-2">
                      <span className="font-black text-blue-600 bg-blue-50 dark:bg-blue-950 w-5 h-5 rounded-full flex items-center justify-center shrink-0">1</span>
                      <span>Tap the <strong>Share</strong> button (box with an arrow pointing up) in Safari’s bottom toolbar.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-blue-600 bg-blue-50 dark:bg-blue-950 w-5 h-5 rounded-full flex items-center justify-center shrink-0">2</span>
                      <span>Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-blue-600 bg-blue-50 dark:bg-blue-950 w-5 h-5 rounded-full flex items-center justify-center shrink-0">3</span>
                      <span>Tap <strong>Add</strong> in the top right corner. The app will appear on your phone screen!</span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
                    <Smartphone className="w-5 h-5 text-emerald-600" />
                    <span>How to Install on Android / Chrome:</span>
                  </div>
                  <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pl-2">
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950 w-5 h-5 rounded-full flex items-center justify-center shrink-0">1</span>
                      <span>Tap the <strong>three dots menu (⋮)</strong> at the top right of your Chrome browser.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950 w-5 h-5 rounded-full flex items-center justify-center shrink-0">2</span>
                      <span>Select <strong>Install App</strong> or <strong>Add to Home screen</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950 w-5 h-5 rounded-full flex items-center justify-center shrink-0">3</span>
                      <span>Confirm by tapping <strong>Install</strong>. It launches in full-screen standalone mode with official school branding.</span>
                    </li>
                  </ol>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
                    <Monitor className="w-5 h-5 text-blue-600" />
                    <span>On Windows / Mac / Chromebook:</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-2">
                    Click the <strong>Install</strong> icon in Chrome's URL bar (right side next to the bookmark star) to install to your desktop app launcher.
                  </p>
                </div>
              )}

              <div className="rounded-xl bg-blue-50 dark:bg-blue-950/50 p-3 border border-blue-200 dark:border-blue-900 flex items-center gap-2.5 text-xs text-blue-900 dark:text-blue-200">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Includes offline support, instant load times, and automatic background updates.</span>
              </div>

              <div className="flex gap-2">
                {onOpenApkModal && (
                  <button
                    onClick={() => {
                      setShowModal(false);
                      onOpenApkModal();
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-xs transition"
                  >
                    View Android APK
                  </button>
                )}
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs transition shadow-sm"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
