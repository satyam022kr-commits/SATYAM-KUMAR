import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Download,
  CheckCircle,
  Copy,
  X,
  Shield,
  Terminal,
  Info,
  ExternalLink,
  Link2,
  AlertCircle,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useAuth } from '../context/AuthContext';
import { getSystemConfig, updateSystemConfig } from '../services/db';

interface AndroidApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AndroidApkModal: React.FC<AndroidApkModalProps> = ({ isOpen, onClose }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { isAdmin } = useAuth();

  const [apkUrl, setApkUrl] = useState('');
  const [apkUrlInput, setApkUrlInput] = useState('');
  const [savingApkUrl, setSavingApkUrl] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      getSystemConfig()
        .then((cfg) => {
          const url = cfg.apkDownloadUrl || '';
          setApkUrl(url);
          setApkUrlInput(url);
        })
        .catch(() => {});
    }
  }, [isOpen]);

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

  const handleSaveApkUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveNotice(null);
    const cleaned = apkUrlInput.trim();
    if (cleaned && !cleaned.startsWith('https://') && !cleaned.startsWith('http://')) {
      setSaveNotice({ type: 'error', text: 'Please enter a valid https:// download link for the APK.' });
      return;
    }
    setSavingApkUrl(true);
    try {
      await updateSystemConfig({ apkDownloadUrl: cleaned });
      setApkUrl(cleaned);
      setSaveNotice({
        type: 'success',
        text: cleaned
          ? 'Direct Android APK download link saved! Mobile users can now download it in 1 tap.'
          : 'APK download link cleared.',
      });
    } catch (err: any) {
      setSaveNotice({ type: 'error', text: 'Could not save link: ' + (err?.message || 'Permission error.') });
    } finally {
      setSavingApkUrl(false);
    }
  };

  const copyCode = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const capacitorCommands = `# The /android Capacitor project is ALREADY generated & synced!
# Build APK locally (requires Java JDK + Android SDK)
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# APK output: android/app/build/outputs/apk/debug/app-debug.apk`;

  const githubApkSteps = `# How to get your Direct Mobile APK Link from GitHub:
1. Open your GitHub repository -> "Actions" tab
2. Wait for "Build Android APK (STEPPING STONE ACADEMY)" to turn green
3. Open the "Releases" section on the right side of your GitHub repo
4. Right-click & Copy Link of "Stepping-Stone-Academy.apk"
   (Example: https://github.com/USERNAME/REPO/releases/download/latest-apk/Stepping-Stone-Academy.apk)
5. Paste that link below as Admin so every parent & teacher can download the APK on Android!`;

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
              <h2 className="text-xl font-bold">Download Android APK &amp; Mobile Install</h2>
              <p className="text-xs text-blue-200 mt-0.5">
                Stepping Stone Academy • Begusarai, Bihar • Aryan Raj (Sonu)
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Direct Android APK Download Section */}
          <div
            className={`rounded-xl p-4 border space-y-3 ${
              apkUrl ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                  <Download className={`w-4 h-4 ${apkUrl ? 'text-emerald-700' : 'text-amber-700'}`} />
                  <span>Direct Android Mobile APK Download (.apk)</span>
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {apkUrl
                    ? 'Tap below on your Android phone to download and install Stepping-Stone-Academy.apk directly.'
                    : 'Once GitHub Actions finishes building your APK, save the GitHub Release .apk link below so mobile users can download it in 1 tap.'}
                </p>
              </div>

              {apkUrl && (
                <a
                  href={apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download="Stepping-Stone-Academy.apk"
                  className="shrink-0 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-2 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Download APK</span>
                </a>
              )}
            </div>

            {isAdmin && (
              <form onSubmit={handleSaveApkUrl} className="pt-3 border-t border-slate-200/70 space-y-2 text-xs">
                <label className="block font-semibold text-slate-800 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-blue-700" />
                  <span>Admin: Set Direct APK Download Link (GitHub Release / Drive Link)</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={apkUrlInput}
                    onChange={(e) => setApkUrlInput(e.target.value)}
                    placeholder="https://github.com/.../releases/download/latest-apk/Stepping-Stone-Academy.apk"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={savingApkUrl}
                    className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg text-xs shrink-0 transition disabled:opacity-50"
                  >
                    {savingApkUrl ? 'Saving...' : 'Save APK Link'}
                  </button>
                </div>
                {saveNotice && (
                  <div
                    className={`p-2.5 rounded-lg flex items-center gap-2 font-semibold ${
                      saveNotice.type === 'error'
                        ? 'bg-rose-50 text-rose-800 border border-rose-200'
                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    }`}
                  >
                    {saveNotice.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <CheckCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{saveNotice.text}</span>
                  </div>
                )}
              </form>
            )}
          </div>

          {/* Instant 1-Tap Android PWA Installation */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-blue-900 flex items-center gap-2 text-sm">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Instant Install on Android Phone (No APK Wait Needed)</span>
                </h3>
                <p className="text-xs text-blue-800 mt-1">
                  Works immediately on Android Chrome, iPhone Safari, and Desktop with full-screen app icon, splash screen, and offline support.
                </p>
              </div>
              <button
                onClick={handleInstallPWA}
                disabled={isInstalled}
                className="shrink-0 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:bg-emerald-600 text-white font-medium text-xs rounded-lg shadow-sm flex items-center gap-2 transition"
              >
                <Smartphone className="w-4 h-4" />
                <span>{isInstalled ? 'App Installed' : 'Install App Now'}</span>
              </button>
            </div>

            {showManualSteps && !isInstalled && (
              <div className="p-3 bg-white border border-blue-200 rounded-lg text-xs text-slate-700 space-y-1.5">
                <div className="font-bold text-blue-950 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-700" />
                  <span>{isIOS ? 'iPhone / iPad Safari Instructions:' : 'Android Chrome Instructions:'}</span>
                </div>
                {isIOS ? (
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    <li>Open this URL in <strong>Safari</strong>.</li>
                    <li>Tap the <strong>Share</strong> icon at the bottom of Safari.</li>
                    <li>Select <strong>Add to Home Screen</strong> &rarr; <strong>Add</strong>.</li>
                  </ol>
                ) : (
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    <li>Open the URL below in <strong>Google Chrome</strong> on Android.</li>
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
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open</span>
              </a>
            </div>
          </div>

          {/* GitHub Actions + Release Instructions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-600" />
                <span>Check &amp; Share Your GitHub APK Build</span>
              </h4>
              <button
                onClick={() => copyCode(githubApkSteps, 2)}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
              >
                {copiedIndex === 2 ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIndex === 2 ? 'Copied!' : 'Copy Guide'}</span>
              </button>
            </div>
            <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed border border-slate-800">
              {githubApkSteps}
            </pre>
          </div>

          {/* Local Capacitor Commands */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-600" />
                <span>Local Android Studio / Gradle Script (/android)</span>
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
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-4 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-medium transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
