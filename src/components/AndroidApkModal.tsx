import React, { useState } from 'react';
import { Smartphone, Download, CheckCircle, Copy, X, Shield, Terminal, Info, ExternalLink } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AndroidApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AndroidApkModal: React.FC<AndroidApkModalProps> = ({ isOpen, onClose }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  if (!isOpen) return null;

  const permanentUrl = 'https://ais-pre-d62l5zobcbzo436bf5iaob-535320231083.asia-northeast1.run.app';

  const handleInstallPWA = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowManualSteps(true);
      }
    } else {
      setShowManualSteps(true);
    }
  };

  const copyCode = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const capacitorCommands = `# The /android Capacitor project is ALREADY generated & synced!
# Option A: Build APK directly via command line (requires Java JDK + Android SDK)
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# APK output: android/app/build/outputs/apk/debug/app-debug.apk

# Option B: Open in Android Studio to generate Signed Release APK
npx cap open android
# Build > Generate Signed Bundle / APK > APK (release)`;

  const bubblewrapCommands = `# Or build automatically in the cloud with GitHub Actions (No Android Studio needed):
# Push to GitHub -> Actions -> "Build Android APK (STEPPING STONE ACADEMY)" -> Download artifact

# Or build a TWA APK wrapping the live PWA URL:
npm install -g @bubblewrap/cli
bubblewrap init --manifest="${permanentUrl}/manifest.json"
bubblewrap build`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-blue-200 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/10 rounded-xl">
              <Smartphone className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Android APK Project &amp; Instant Install</h2>
              <p className="text-xs text-blue-200 mt-0.5">
                Stepping Stone Academy • Begusarai, Bihar • Aryan Raj (Sonu)
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Quick PWA Installation for Android & Desktop */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-blue-900 flex items-center gap-2 text-sm">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Direct Android Chrome &amp; Desktop Installation (PWA)</span>
                </h3>
                <p className="text-xs text-blue-800 mt-1">
                  Installs directly on Android, iPhone, iPad, and Windows/Mac with full-screen app icon, splash screen, and offline caching.
                </p>
              </div>
              <button
                onClick={handleInstallPWA}
                disabled={isInstalled}
                className="shrink-0 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:bg-emerald-600 text-white font-medium text-xs rounded-lg shadow-sm flex items-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>{isInstalled ? 'App Installed' : 'Install App Now'}</span>
              </button>
            </div>

            {showManualSteps && !isInstalled && (
              <div className="p-3 bg-white border border-blue-200 rounded-lg text-xs text-slate-700 space-y-1.5">
                <div className="font-bold text-blue-950 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-700" />
                  <span>{isIOS ? 'iPhone / iPad Safari Instructions:' : 'Android Chrome / Desktop Instructions:'}</span>
                </div>
                {isIOS ? (
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    <li>Open this URL in <strong>Safari</strong>.</li>
                    <li>Tap the <strong>Share</strong> icon at the bottom of Safari.</li>
                    <li>Select <strong>Add to Home Screen</strong> &rarr; <strong>Add</strong>.</li>
                  </ol>
                ) : (
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    <li>Open the permanent URL below in <strong>Google Chrome</strong> on Android.</li>
                    <li>Tap the <strong>three dots menu (⋮)</strong> at top-right.</li>
                    <li>Tap <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</li>
                  </ol>
                )}
              </div>
            )}
          </div>

          {/* Permanent Live URL Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <div className="font-bold text-slate-900">Permanent Live App URL</div>
              <div className="font-mono text-[11px] text-blue-700 truncate mt-0.5">{permanentUrl}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => copyCode(permanentUrl, 0)}
                className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg flex items-center gap-1"
              >
                {copiedIndex === 0 ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIndex === 0 ? 'Copied' : 'Copy URL'}</span>
              </button>
              <a
                href={permanentUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open</span>
              </a>
            </div>
          </div>

          {/* Option A: Pre-configured Capacitor Android Project */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-600" />
                <span>Capacitor Android APK Project Ready (/android)</span>
              </h4>
              <button
                onClick={() => copyCode(capacitorCommands, 1)}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
              >
                {copiedIndex === 1 ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIndex === 1 ? 'Copied!' : 'Copy Script'}</span>
              </button>
            </div>
            <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed border border-slate-800">
              {capacitorCommands}
            </pre>
          </div>

          {/* Option B: Cloud GitHub Actions or Bubblewrap CLI */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-600" />
                <span>Cloud APK Build (GitHub Actions) &amp; Bubblewrap TWA</span>
              </h4>
              <button
                onClick={() => copyCode(bubblewrapCommands, 2)}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
              >
                {copiedIndex === 2 ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIndex === 2 ? 'Copied!' : 'Copy Script'}</span>
              </button>
            </div>
            <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed border border-slate-800">
              {bubblewrapCommands}
            </pre>
          </div>

          {/* Android App Configuration Specs */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 space-y-2">
            <h5 className="font-semibold text-slate-900">Application Package Details:</h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
              <div><span className="font-medium text-slate-800">App Name:</span> STEPPING STONE ACADEMY</div>
              <div><span className="font-medium text-slate-800">Package ID:</span> com.steppingstone.academy</div>
              <div><span className="font-medium text-slate-800">Campus:</span> Hemra Chauk, Begusarai</div>
              <div><span className="font-medium text-slate-800">Manager:</span> Aryan Raj (Sonu)</div>
              <div><span className="font-medium text-slate-800">Classes:</span> Play Group to Class 8</div>
              <div><span className="font-medium text-slate-800">Offline Caching:</span> Service Worker Enabled</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-4 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-medium transition"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
