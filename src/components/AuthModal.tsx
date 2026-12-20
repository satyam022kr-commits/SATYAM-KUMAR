import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Smartphone,
  ShieldCheck,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  ArrowLeft,
  Link2,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  linkWithPhoneNumber,
  signInWithCredential,
  linkWithCredential,
  ConfirmationResult,
  PhoneAuthProvider,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth } from '../firebase';
import {
  useAuth,
  formatFirebaseAuthError,
  isAndroidInAppWebView,
  buildAndroidChromeIntentUrl,
} from '../context/AuthContext';
import { isValidIndianMobile, toE164IN, formatPhoneDisplay } from '../utils/phone';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'signin' | 'link';
}

const RESEND_SECONDS = 60;

const GoogleLogoSvg = () => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    className="w-5 h-5 shrink-0"
    style={{ display: 'block' }}
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'signin',
}) => {
  const {
    currentUser,
    signInWithGoogle,
    linkGoogleAccount,
    refreshUserSession,
  } = useAuth();

  const [tab, setTab] = useState<'google' | 'phone'>('google');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  // Web confirmation result OR Native verificationId
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const nativeVerificationIdRef = useRef<string | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  const isLinkingMode = initialMode === 'link' && !!currentUser;
  const hasGoogleLinked = !!currentUser?.providerData?.some((p) => p.providerId === 'google.com');
  const hasPhoneLinked = !!currentUser?.providerData?.some((p) => p.providerId === 'phone');

  // Countdown timer for Resend OTP
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // Reset modal state on open/close & default tab in link mode
  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSuccessMsg(null);
      setStep('phone');
      setOtpCode('');
      if (isLinkingMode) {
        if (!hasPhoneLinked) setTab('phone');
        else if (!hasGoogleLinked) setTab('google');
      }
    } else {
      cleanupRecaptcha();
    }
  }, [isOpen, isLinkingMode, hasGoogleLinked, hasPhoneLinked]);

  // Cleanup native phone auth listeners on unmount
  useEffect(() => {
    return () => {
      cleanupRecaptcha();
      if (Capacitor.isNativePlatform()) {
        FirebaseAuthentication.removeAllListeners().catch(() => {});
      }
    };
  }, []);

  const cleanupRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore already-cleared verifier
      }
      recaptchaRef.current = null;
    }
  };

  const getOrCreateRecaptcha = () => {
    if (!recaptchaContainerRef.current) {
      throw new Error('reCAPTCHA container is not ready. Please close and reopen the login dialog.');
    }
    if (!recaptchaRef.current) {
      recaptchaRef.current = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
        size: 'normal',
        callback: () => {
          setErrorMsg(null);
        },
        'expired-callback': () => {
          setErrorMsg('Security verification expired. Please complete reCAPTCHA again.');
        },
      });
    }
    return recaptchaRef.current;
  };

  if (!isOpen) return null;

  const handleGoogleAction = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (isLinkingMode) {
        await linkGoogleAccount();
        setSuccessMsg('Google account linked successfully! You can now sign in with Google or Mobile OTP.');
      } else {
        await signInWithGoogle();
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google Sign-In failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isValidIndianMobile(phoneDigits)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    const phoneE164 = toE164IN(phoneDigits);
    setBusy(true);

    try {
      if (Capacitor.isNativePlatform()) {
        nativeVerificationIdRef.current = null;
        await FirebaseAuthentication.removeAllListeners().catch(() => {});

        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('SMS request timed out. Please check your mobile network and try again.'));
          }, 30000);

          FirebaseAuthentication.addListener('phoneCodeSent', (event) => {
            clearTimeout(timeout);
            nativeVerificationIdRef.current = event.verificationId;
            resolve();
          }).catch(() => {});

          FirebaseAuthentication.addListener('phoneVerificationCompleted', async (event) => {
            clearTimeout(timeout);
            try {
              const verificationId =
                nativeVerificationIdRef.current ||
                (event?.credential as { verificationId?: string } | null)?.verificationId;
              const smsCode =
                event?.verificationCode ||
                (event?.credential as { smsCode?: string } | null)?.smsCode;
              if (verificationId && smsCode) {
                const cred = PhoneAuthProvider.credential(verificationId, smsCode);
                if (isLinkingMode && auth.currentUser) {
                  await linkWithCredential(auth.currentUser, cred);
                  await refreshUserSession();
                } else {
                  await signInWithCredential(auth, cred);
                }
                setSuccessMsg('Mobile number verified automatically!');
                setTimeout(() => onClose(), 800);
              }
              resolve();
            } catch (autoErr) {
              reject(autoErr);
            }
          }).catch(() => {});

          FirebaseAuthentication.addListener('phoneVerificationFailed', (event) => {
            clearTimeout(timeout);
            reject(new Error(event?.message || 'Phone verification failed on Android.'));
          }).catch(() => {});

          // With skipNativeAuth: true, keep the Firebase user strictly in JS auth.
          // Request verificationId via signInWithPhoneNumber, then link in JS via linkWithCredential.
          FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: phoneE164 }).catch((err) => {
            clearTimeout(timeout);
            reject(err);
          });
        });

        setStep('otp');
        setCountdown(RESEND_SECONDS);
        setSuccessMsg(`6-digit OTP sent to ${formatPhoneDisplay(phoneE164)}.`);
      } else {
        const verifier = getOrCreateRecaptcha();
        let result: ConfirmationResult;
        if (isLinkingMode && auth.currentUser) {
          result = await linkWithPhoneNumber(auth.currentUser, phoneE164, verifier);
        } else {
          result = await signInWithPhoneNumber(auth, phoneE164, verifier);
        }
        confirmationRef.current = result;
        setStep('otp');
        setCountdown(RESEND_SECONDS);
        setSuccessMsg(`6-digit OTP sent to ${formatPhoneDisplay(phoneE164)}.`);
      }
    } catch (err: any) {
      cleanupRecaptcha();
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit OTP received via SMS.');
      return;
    }

    setBusy(true);
    try {
      if (Capacitor.isNativePlatform()) {
        if (!nativeVerificationIdRef.current) {
          throw new Error('Verification session expired. Please request a new OTP.');
        }
        const cred = PhoneAuthProvider.credential(nativeVerificationIdRef.current, cleanCode);
        if (isLinkingMode && auth.currentUser) {
          await linkWithCredential(auth.currentUser, cred);
          await refreshUserSession();
          setSuccessMsg('Mobile number linked successfully! No duplicate account created.');
        } else {
          await signInWithCredential(auth, cred);
          onClose();
        }
      } else {
        if (!confirmationRef.current) {
          throw new Error('OTP session expired. Please tap "Change Mobile Number" and request a fresh OTP.');
        }
        await confirmationRef.current.confirm(cleanCode);
        if (isLinkingMode) {
          await refreshUserSession();
          setSuccessMsg('Mobile number linked successfully! You can now sign in with either Google or Mobile OTP.');
        } else {
          onClose();
        }
      }
    } catch (err: any) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleChangePhone = () => {
    cleanupRecaptcha();
    confirmationRef.current = null;
    nativeVerificationIdRef.current = null;
    setStep('phone');
    setOtpCode('');
    setCountdown(0);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden my-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white p-5 relative">
          <button
            onClick={onClose}
            aria-label="Close login modal"
            className="absolute top-4 right-4 text-blue-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 pr-8">
            <div className="p-2.5 bg-amber-400/20 text-amber-300 rounded-xl border border-amber-400/30">
              {isLinkingMode ? <Link2 className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-lg font-extrabold leading-tight">
                {isLinkingMode ? 'Link Login Methods' : 'STEPPING STONE ACADEMY'}
              </h2>
              <p className="text-[11px] text-blue-200 mt-0.5">
                {isLinkingMode
                  ? 'Link Google & +91 Mobile to prevent duplicate accounts'
                  : 'Secure Sign-In • Admin, Faculty & Parent Portal'}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Linked status pills in account link mode */}
          {isLinkingMode && (
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                  hasGoogleLinked
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <CheckCircle
                  className={`w-4 h-4 shrink-0 ${
                    hasGoogleLinked ? 'text-emerald-600' : 'text-slate-300'
                  }`}
                />
                <div className="min-w-0">
                  <div className="font-bold">Google</div>
                  <div className="truncate opacity-80">
                    {hasGoogleLinked ? currentUser?.email || 'Linked' : 'Not linked'}
                  </div>
                </div>
              </div>
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                  hasPhoneLinked
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <CheckCircle
                  className={`w-4 h-4 shrink-0 ${
                    hasPhoneLinked ? 'text-emerald-600' : 'text-slate-300'
                  }`}
                />
                <div className="min-w-0">
                  <div className="font-bold">Mobile OTP</div>
                  <div className="truncate opacity-80">
                    {hasPhoneLinked ? formatPhoneDisplay(currentUser?.phoneNumber) : 'Not linked'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Method Tabs */}
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setTab('google');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                tab === 'google'
                  ? 'bg-white text-blue-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Google Account</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('phone');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                tab === 'phone'
                  ? 'bg-white text-blue-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile OTP (+91)</span>
            </button>
          </div>

          {/* Inline Error / Success Messages */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: Official-Style Sign in with Google */}
          {tab === 'google' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                {isLinkingMode
                  ? 'Link your Google email to this session so you can sign in with either Google or Mobile OTP without creating a duplicate account.'
                  : 'Sign in securely with your Google account to unlock your authorized Admin, Teacher, or Parent workspace.'}
              </p>

              {isAndroidInAppWebView() && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-[11px] text-amber-950 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>In-App Browser / WebView Detected:</strong> Google Sign-In shows &ldquo;The requested action is invalid&rdquo; inside Android in-app browsers. Open in <strong>Google Chrome</strong> or use <strong>Mobile OTP (+91)</strong>.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={buildAndroidChromeIntentUrl()}
                      className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg inline-flex items-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in Google Chrome</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('phone');
                        setErrorMsg(null);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-lg inline-flex items-center gap-1.5 transition"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Use Mobile OTP (+91)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Official Google Material-style button */}
              <button
                type="button"
                disabled={busy || (isLinkingMode && hasGoogleLinked)}
                onClick={handleGoogleAction}
                className="w-full h-11 px-4 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60 border border-slate-300 rounded-lg shadow-2xs flex items-center justify-center gap-3 text-sm font-semibold text-slate-800 transition cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin text-blue-700" /> : <GoogleLogoSvg />}
                <span>
                  {isLinkingMode
                    ? hasGoogleLinked
                      ? 'Google Account Already Linked'
                      : 'Link Google Account'
                    : 'Sign in with Google'}
                </span>
              </button>

              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-[11px] text-emerald-950 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Only your basic verified Google identity is requested. You are <strong>never</strong> asked to share your personal Google Drive. School backups are managed securely via central Firebase Cloud Storage.
                </span>
              </div>

              {Capacitor.isNativePlatform() && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                  <strong>Android App Tip:</strong> Native Google Sign-In uses your phone&apos;s Google Play Services. If it reports a configuration error, use the <strong>Mobile OTP (+91)</strong> tab or open the PWA in Android Chrome.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Mobile Number (+91) + OTP */}
          {tab === 'phone' && (
            <div className="space-y-4">
              {isLinkingMode && hasPhoneLinked ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2.5">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold">Mobile Number Already Linked</div>
                    <div className="text-emerald-800 mt-0.5">
                      Verified number: {formatPhoneDisplay(currentUser?.phoneNumber)}
                    </div>
                  </div>
                </div>
              ) : step === 'phone' ? (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      10-Digit Indian Mobile Number
                    </label>
                    <div className="flex items-stretch rounded-xl border border-slate-300 overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
                      <span className="px-3.5 bg-slate-100 text-slate-800 font-bold text-sm flex items-center border-r border-slate-300">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phoneDigits}
                        onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        autoFocus
                        className="flex-1 px-3.5 py-2.5 text-sm font-semibold tracking-wider text-slate-900 outline-none bg-white"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Registered Admins, Teachers &amp; Parents automatically match their school records by mobile number.
                    </p>
                  </div>

                  {/* Visible reCAPTCHA mount for web browsers */}
                  {!Capacitor.isNativePlatform() && (
                    <div className="flex justify-center overflow-x-auto py-1">
                      <div ref={recaptchaContainerRef} />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || phoneDigits.length !== 10}
                    className="w-full py-2.5 px-4 bg-blue-800 hover:bg-blue-900 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 transition"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending OTP...</span>
                      </>
                    ) : (
                      <>
                        <Smartphone className="w-4 h-4" />
                        <span>Send OTP via SMS</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                    <div>
                      <span className="text-slate-500">OTP sent to: </span>
                      <strong className="text-slate-900">{formatPhoneDisplay(phoneDigits)}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={handleChangePhone}
                      className="text-blue-700 hover:underline font-bold flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Change</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Enter 6-Digit Verification Code (OTP)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      autoFocus
                      className="w-full px-4 py-3 border border-slate-300 rounded-xl text-center text-xl font-mono font-bold tracking-[0.45em] text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 transition"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying OTP...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>{isLinkingMode ? 'Verify & Link Mobile' : 'Verify & Sign In'}</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={handleChangePhone}
                      className="text-slate-600 hover:text-slate-900 font-medium"
                    >
                      Change mobile number
                    </button>
                    {countdown > 0 ? (
                      <span className="text-slate-500 font-semibold">
                        Resend OTP in {countdown}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          cleanupRecaptcha();
                          handleSendOtp();
                        }}
                        className="text-blue-700 hover:underline font-bold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Resend OTP</span>
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 text-[11px] text-slate-500 text-center">
          Protected by Firebase Authentication • Hemra Chauk, Begusarai
        </div>
      </div>
    </div>
  );
};
