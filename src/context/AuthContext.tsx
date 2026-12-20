import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  signInWithPopup,
  signInWithCredential,
  reauthenticateWithPopup,
  linkWithPopup,
  linkWithCredential,
  GoogleAuthProvider,
  PhoneAuthProvider,
  signOut as fbSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth, db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { UserRole, AdminRecord, UserProfile, Student } from '../types';
import {
  getAdminRecords,
  getAdminRecordForCurrentUser,
  getStudents,
  getStudentsByParentEmail,
  getStudentsByParentPhone,
  getStudentById,
  getTeacherByEmail,
  getTeacherByPhone,
  ensureDailyAutoBackup,
} from '../services/db';
import { DRIVE_SCOPE } from '../services/googleDriveService';
import { toE164IN } from '../utils/phone';

// Strictly in-memory OAuth access token cache for Google Drive (never localStorage/sessionStorage).
let cachedDriveAccessToken: string | null = null;

export function getInMemoryDriveToken(): string | null {
  return cachedDriveAccessToken;
}

export type AuthModalMode = 'signin' | 'link';

interface AuthContextType {
  currentUser: User | null;
  userRole: UserRole;
  actualRole: UserRole;
  userProfile: UserProfile | null;
  adminRecords: AdminRecord[];
  activeAdminSlot: number | null;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  isParent: boolean;
  linkedStudents: Student[];
  loading: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  setAuthNotice: (msg: string | null) => void;
  driveAccessToken: string | null;
  clearDriveAccessToken: () => void;
  connectGoogleDrive: () => Promise<string | null>;
  signInWithGoogle: () => Promise<void>;
  linkGoogleAccount: () => Promise<void>;
  signOut: () => Promise<void>;
  switchRoleForDemo: (role: UserRole, linkedStudentId?: string) => Promise<void>;
  refreshAdminRecords: () => Promise<void>;
  refreshUserSession: () => Promise<void>;
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Founder & Super Admin allowlisted emails (Slot 1)
const BOOTSTRAPPED_ADMIN_EMAILS = [
  'satyam022kr@gmail.com',
  'aryanraj.sonu@steppingstone.edu',
  'aryanraj.sonu@gmail.com',
];

function createGoogleProvider(includeDriveScope = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  if (includeDriveScope) {
    provider.addScope(DRIVE_SCOPE);
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function isAndroidInAppWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (!/Android/i.test(ua)) return false;
  if (Capacitor.isNativePlatform()) return false;
  return /\bwv\b|; wv\)|WebView|FBAN|FBAV|Instagram|WhatsApp|Telegram|Twitter|Line\/|MicroMessenger/i.test(ua);
}

export function buildAndroidChromeIntentUrl(targetUrl?: string): string {
  const url = targetUrl || (typeof window !== 'undefined' ? window.location.href : '');
  const withoutScheme = url.replace(/^https?:\/\//i, '');
  const scheme = /^http:\/\//i.test(url) ? 'http' : 'https';
  return `intent://${withoutScheme}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}

function isUserCanceledAuthError(error: any): boolean {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || '').toLowerCase();
  return (
    code.includes('popup-closed-by-user') ||
    code.includes('cancelled') ||
    code.includes('canceled') ||
    msg.includes('user canceled') ||
    msg.includes('user cancelled') ||
    msg.includes('getcredentialcancellationexception') ||
    msg.includes('12501') ||
    msg.includes('authorization canceled')
  );
}

export function formatFirebaseAuthError(error: any): string {
  const code = error?.code || '';
  const msg = String(error?.message || '');

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing. Please try again.';
    case 'auth/popup-blocked':
      return 'Browser blocked the sign-in pop-up. Please allow pop-ups in Chrome or use Mobile OTP (+91) login.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-phone-number':
      return 'Please enter a valid 10-digit Indian mobile number (+91).';
    case 'auth/invalid-verification-code':
      return 'Incorrect OTP entered. Please check the 6-digit SMS code and try again.';
    case 'auth/code-expired':
      return 'This OTP has expired. Please tap "Resend OTP" to get a fresh code.';
    case 'auth/too-many-requests':
      return 'Too many OTP attempts from this device/number. Please wait a few minutes and try again.';
    case 'auth/quota-exceeded':
      return 'Daily SMS OTP quota reached on Firebase. Please try Google Sign-In or try again later.';
    case 'auth/captcha-check-failed':
      return 'Security verification (reCAPTCHA) failed. Please refresh the page and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email/phone using a different login method. Sign in with your existing method first, then link the other method inside Account Settings.';
    case 'auth/credential-already-in-use':
      return 'This phone number or Google account is already linked to another login profile. Please sign out and sign in directly with it.';
    case 'auth/provider-already-linked':
      return 'This login method is already linked to your account.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before linking a new account.';
    default:
      if (isUserCanceledAuthError(error)) {
        return 'Sign-in was canceled. Please try again.';
      }
      if (msg.includes('10:') || msg.toLowerCase().includes('developer_error')) {
        return 'Android Google Sign-In setup incomplete: add Debug & Release SHA-1/SHA-256 fingerprints and google-services.json in Firebase Console, then rebuild the APK.';
      }
      if (
        msg.includes('12500') ||
        msg.toLowerCase().includes('disallowed_useragent') ||
        msg.toLowerCase().includes('requested action is invalid') ||
        msg.toLowerCase().includes('action is not valid') ||
        msg.toLowerCase().includes('action is invalid')
      ) {
        return 'Google Sign-In cannot run inside an Android in-app WebView ("The requested action is invalid"). Please open the app in Google Chrome, use Mobile OTP (+91), or install the updated APK built with google-services.json and SHA-1/SHA-256.';
      }
      if (msg.toLowerCase().includes('not implemented') || msg.toLowerCase().includes('plugin')) {
        return 'Native Android sign-in bridge is not yet built into this APK. Rebuild the APK via GitHub Actions with google-services.json configured, or use Mobile OTP / Google Chrome.';
      }
      return msg || 'Authentication failed. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('guest');
  const [actualRole, setActualRole] = useState<UserRole>('guest');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [activeAdminSlot, setActiveAdminSlot] = useState<number | null>(null);
  const [linkedStudents, setLinkedStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');

  const openAuthModal = useCallback((mode: AuthModalMode = 'signin') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const setDriveTokenInMemory = useCallback((token: string | null) => {
    cachedDriveAccessToken = token;
    setDriveAccessToken(token);
  }, []);

  const clearDriveAccessToken = useCallback(() => {
    cachedDriveAccessToken = null;
    setDriveAccessToken(null);
  }, []);

  const refreshAdminRecords = useCallback(async () => {
    if (!auth.currentUser) {
      setAdminRecords([]);
      return;
    }
    try {
      const records = await getAdminRecords();
      setAdminRecords(records);
    } catch (e) {
      console.warn('Error loading admin records:', e);
    }
  }, []);

  const resolveUserRole = useCallback(
    async (user: User | null) => {
      setLoading(true);
      setCurrentUser(user);

      if (!user) {
        // Always wipe in-memory Google Drive token on sign-out
        cachedDriveAccessToken = null;
        setDriveAccessToken(null);
        setUserRole('guest');
        setActualRole('guest');
        setUserProfile(null);
        setActiveAdminSlot(null);
        setAdminRecords([]);
        setLinkedStudents([]);
        setLoading(false);
        return;
      }

      const email = (user.email || '').toLowerCase().trim();
      const phoneE164 = toE164IN(user.phoneNumber);
      const isFounder = !!email && BOOTSTRAPPED_ADMIN_EMAILS.includes(email);

      try {
        // 1. Founder / Super Admin (Slot 1)
        if (isFounder) {
          setUserRole('admin');
          setActualRole('admin');
          setActiveAdminSlot(1);
          const profile: UserProfile = {
            uid: user.uid,
            email,
            displayName: user.displayName || 'Aryan Raj (Sonu)',
            role: 'admin',
            phone: user.phoneNumber || undefined,
            phoneE164: phoneE164 || undefined,
            createdAt: new Date().toISOString(),
          };
          setUserProfile(profile);

          try {
            await setDoc(
              doc(db, 'admins', 'slot_1'),
              {
                uid: user.uid,
                email,
                displayName: profile.displayName,
                role: 'super_admin',
                slot: 1,
                designation: 'Founder & Super Admin',
                ...(phoneE164 ? { phone: user.phoneNumber, phoneE164 } : {}),
                status: 'active',
                addedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch (err) {
            console.warn('Could not sync Founder Slot 1:', err);
          }

          await refreshAdminRecords();
          ensureDailyAutoBackup(profile.displayName).catch(() => {});
          setLoading(false);
          return;
        }

        // 2. Check Authorized Admin Slots (Email OR Verified Mobile Number)
        const matchedAdmin = await getAdminRecordForCurrentUser(email, user.uid, phoneE164);
        if (matchedAdmin) {
          if (matchedAdmin.status === 'inactive') {
            setAuthNotice(
              'Your Admin account is currently DEACTIVATED by Founder Aryan Raj (Sonu). Contact the school office to reactivate access.'
            );
          } else {
            const slotNum = matchedAdmin.slot || 2;
            setUserRole('admin');
            setActualRole('admin');
            setActiveAdminSlot(slotNum);
            const profile: UserProfile = {
              uid: user.uid,
              email: email || matchedAdmin.email || '',
              displayName: matchedAdmin.displayName || user.displayName || 'Authorized Admin',
              role: 'admin',
              phone: user.phoneNumber || matchedAdmin.phone,
              phoneE164: phoneE164 || matchedAdmin.phoneE164,
              createdAt: matchedAdmin.addedAt || new Date().toISOString(),
            };
            setUserProfile(profile);
            await refreshAdminRecords();
            ensureDailyAutoBackup(profile.displayName).catch(() => {});
            setLoading(false);
            return;
          }
        }

        // 3. Teacher or Parent Role Lookup
        setActiveAdminSlot(null);
        setAdminRecords([]);

        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const data = userDoc.data() as UserProfile;
          const safeRole: UserRole = data.role === 'teacher' ? 'teacher' : 'parent';
          setUserRole(safeRole);
          setActualRole(safeRole);
          setUserProfile({
            ...data,
            email: email || data.email || '',
            phone: user.phoneNumber || data.phone,
            phoneE164: phoneE164 || data.phoneE164,
            role: safeRole,
          });

          if (safeRole === 'parent') {
            const linkedMap = new Map<string, Student>();
            if (Array.isArray(data.linkedStudentIds)) {
              for (const sid of data.linkedStudentIds) {
                const st = await getStudentById(sid);
                if (st) linkedMap.set(st.id, st);
              }
            }
            if (email) {
              const byEmail = await getStudentsByParentEmail(email);
              byEmail.forEach((st) => linkedMap.set(st.id, st));
            }
            if (phoneE164) {
              const byPhone = await getStudentsByParentPhone(phoneE164);
              byPhone.forEach((st) => linkedMap.set(st.id, st));
            }
            setLinkedStudents(Array.from(linkedMap.values()));
          } else {
            setLinkedStudents([]);
          }
          setLoading(false);
          return;
        }

        // Check if email OR phone matches an active teacher in Faculty Directory
        const matchedTeacher =
          (email ? await getTeacherByEmail(email) : null) ||
          (phoneE164 ? await getTeacherByPhone(phoneE164) : null);

        if (matchedTeacher && matchedTeacher.status === 'active') {
          const teacherProfile: UserProfile = {
            uid: user.uid,
            email: email || matchedTeacher.email || '',
            displayName: matchedTeacher.fullName || user.displayName || 'Faculty Member',
            role: 'teacher',
            phone: user.phoneNumber || matchedTeacher.phone,
            phoneE164: phoneE164 || matchedTeacher.phoneE164,
            assignedClasses: matchedTeacher.assignedClasses || [],
            assignedSubjects: matchedTeacher.assignedSubjects || [],
            createdAt: new Date().toISOString(),
          };
          try {
            await setDoc(userDocRef, teacherProfile);
          } catch {
            // Proceed with in-memory teacher profile
          }
          setUserRole('teacher');
          setActualRole('teacher');
          setUserProfile(teacherProfile);
          setLinkedStudents([]);
          setLoading(false);
          return;
        }

        // 4. Default Authenticated User -> Parent Portal (strictly linked children only)
        const linkedMap = new Map<string, Student>();
        if (email) {
          const byEmail = await getStudentsByParentEmail(email);
          byEmail.forEach((st) => linkedMap.set(st.id, st));
        }
        if (phoneE164) {
          const byPhone = await getStudentsByParentPhone(phoneE164);
          byPhone.forEach((st) => linkedMap.set(st.id, st));
        }

        const parentProfile: UserProfile = {
          uid: user.uid,
          email,
          displayName:
            user.displayName ||
            (phoneE164 ? `Parent (${phoneE164})` : 'Parent User'),
          role: 'parent',
          phone: user.phoneNumber || undefined,
          phoneE164: phoneE164 || undefined,
          linkedStudentIds: [],
          createdAt: new Date().toISOString(),
        };
        try {
          await setDoc(userDocRef, parentProfile);
        } catch {
          // Proceed cleanly
        }
        setUserRole('parent');
        setActualRole('parent');
        setUserProfile(parentProfile);
        setLinkedStudents(Array.from(linkedMap.values()));
      } catch (err) {
        console.warn('Auth resolution error:', err);
        setUserRole('guest');
        setActualRole('guest');
        setUserProfile(null);
        setLinkedStudents([]);
      } finally {
        setLoading(false);
      }
    },
    [refreshAdminRecords]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      resolveUserRole(user);
    });
    return () => unsubscribe();
  }, [resolveUserRole]);

  const refreshUserSession = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload().catch(() => {});
      await resolveUserRole(auth.currentUser);
    }
  }, [resolveUserRole]);

  const signInWithGoogle = useCallback(async () => {
    setAuthNotice(null);

    // Native Android APK path: use native Google Play Services via @capacitor-firebase/authentication.
    // Try Android Credential Manager first, falling back to legacy GoogleSignIn if unsupported.
    if (Capacitor.isNativePlatform()) {
      try {
        let result;
        try {
          result = await FirebaseAuthentication.signInWithGoogle({
            scopes: [],
            useCredentialManager: true,
          });
        } catch (cmErr: any) {
          if (isUserCanceledAuthError(cmErr)) {
            throw cmErr;
          }
          // Fallback for older Android versions or OEM devices without Credential Manager support
          result = await FirebaseAuthentication.signInWithGoogle({
            scopes: [],
            useCredentialManager: false,
          });
        }
        const idToken = result?.credential?.idToken;
        if (!idToken) {
          throw new Error(
            'Native Google Sign-In returned no ID token. Verify google-services.json and SHA-1/SHA-256 fingerprints in Firebase Console.'
          );
        }
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
        setIsAuthModalOpen(false);
        return;
      } catch (nativeErr: any) {
        console.error('Native Android Google Sign-In failed:', nativeErr);
        const friendly = formatFirebaseAuthError(nativeErr);
        setAuthNotice(friendly);
        throw new Error(friendly);
      }
    }

    // Never open Google OAuth popup inside Android in-app WebViews (causes "The requested action is invalid.")
    if (isAndroidInAppWebView()) {
      const friendly =
        'Google Sign-In is blocked inside this in-app browser/WebView ("The requested action is invalid"). Tap "Open in Google Chrome" below or sign in with Mobile OTP (+91).';
      setAuthNotice(friendly);
      throw new Error(friendly);
    }

    // Standard Web / Android Chrome / Desktop PWA path (identity only — no personal Drive consent!)
    const provider = createGoogleProvider(false);
    try {
      await signInWithPopup(auth, provider);
      setIsAuthModalOpen(false);
    } catch (error: any) {
      console.error('Google Sign-In failed:', error);
      const friendly = formatFirebaseAuthError(error);
      setAuthNotice(friendly);
      throw new Error(friendly);
    }
  }, []);

  const connectGoogleDrive = useCallback(async (): Promise<string | null> => {
    setAuthNotice(null);

    if (Capacitor.isNativePlatform()) {
      try {
        const result = await FirebaseAuthentication.signInWithGoogle({
          scopes: [DRIVE_SCOPE],
          useCredentialManager: false,
        });
        const accessToken = result?.credential?.accessToken || null;
        if (accessToken) {
          setDriveTokenInMemory(accessToken);
          return accessToken;
        }
        throw new Error('Could not obtain Google Drive permission token on Android.');
      } catch (err: any) {
        const friendly = formatFirebaseAuthError(err);
        setAuthNotice(friendly);
        throw new Error(friendly);
      }
    }

    const provider = createGoogleProvider(true);
    try {
      let result;
      if (auth.currentUser) {
        const hasGoogle = auth.currentUser.providerData.some((p) => p.providerId === 'google.com');
        if (hasGoogle) {
          result = await reauthenticateWithPopup(auth.currentUser, provider);
        } else {
          result = await linkWithPopup(auth.currentUser, provider);
        }
      } else {
        result = await signInWithPopup(auth, provider);
      }
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (!cred?.accessToken) {
        throw new Error('Google Drive permission was not granted. Please allow Google Drive access and try again.');
      }
      setDriveTokenInMemory(cred.accessToken);
      return cred.accessToken;
    } catch (error: any) {
      const friendly = formatFirebaseAuthError(error);
      setAuthNotice(friendly);
      throw new Error(friendly);
    }
  }, [setDriveTokenInMemory]);

  const linkGoogleAccount = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('Please sign in first before linking a Google account.');
    }
    setAuthNotice(null);

    if (Capacitor.isNativePlatform()) {
      try {
        let result;
        try {
          result = await FirebaseAuthentication.signInWithGoogle({
            scopes: [],
            useCredentialManager: true,
          });
        } catch (cmErr: any) {
          if (isUserCanceledAuthError(cmErr)) {
            throw cmErr;
          }
          result = await FirebaseAuthentication.signInWithGoogle({
            scopes: [],
            useCredentialManager: false,
          });
        }
        const idToken = result?.credential?.idToken;
        if (!idToken) {
          throw new Error('Could not obtain Google credential on Android.');
        }
        const credential = GoogleAuthProvider.credential(idToken);
        await linkWithCredential(auth.currentUser, credential);
        await refreshUserSession();
        return;
      } catch (err: any) {
        const friendly = formatFirebaseAuthError(err);
        setAuthNotice(friendly);
        throw new Error(friendly);
      }
    }

    if (isAndroidInAppWebView()) {
      const friendly =
        'Google account linking is blocked inside this in-app WebView. Please open the app in Google Chrome.';
      setAuthNotice(friendly);
      throw new Error(friendly);
    }

    const provider = createGoogleProvider(false);
    try {
      await linkWithPopup(auth.currentUser, provider);
      await refreshUserSession();
    } catch (error: any) {
      const friendly = formatFirebaseAuthError(error);
      setAuthNotice(friendly);
      throw new Error(friendly);
    }
  }, [refreshUserSession]);

  const signOut = useCallback(async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut().catch(() => {});
      }
      await fbSignOut(auth);
      cachedDriveAccessToken = null;
      setDriveAccessToken(null);
      setUserRole('guest');
      setActualRole('guest');
      setUserProfile(null);
      setActiveAdminSlot(null);
      setAdminRecords([]);
      setLinkedStudents([]);
      setAuthNotice(null);
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  }, []);

  // Safe portal preview switcher: STRICTLY restricted to already-authenticated Admins
  const switchRoleForDemo = useCallback(
    async (role: UserRole, linkedStudentId?: string) => {
      if (actualRole !== 'admin') return;
      setUserRole(role);
      if (role === 'admin') {
        setUserProfile({
          uid: currentUser?.uid || 'slot_1',
          email: currentUser?.email || 'satyam022kr@gmail.com',
          displayName: currentUser?.displayName || 'Aryan Raj (Sonu)',
          role: 'admin',
          createdAt: new Date().toISOString(),
        });
      } else if (role === 'teacher') {
        setUserProfile({
          uid: currentUser?.uid || 'teacher_preview',
          email: currentUser?.email || '',
          displayName: `${currentUser?.displayName || 'Admin'} (Teacher Preview)`,
          role: 'teacher',
          createdAt: new Date().toISOString(),
        });
      } else if (role === 'parent') {
        const allStudents = await getStudents();
        const target = linkedStudentId
          ? allStudents.filter((s) => s.id === linkedStudentId)
          : allStudents.slice(0, 1);
        setLinkedStudents(target);
        setUserProfile({
          uid: currentUser?.uid || 'parent_preview',
          email: currentUser?.email || '',
          displayName: `${currentUser?.displayName || 'Admin'} (Parent Preview)`,
          role: 'parent',
          linkedStudentIds: target.map((s) => s.id),
          createdAt: new Date().toISOString(),
        });
      }
    },
    [actualRole, currentUser]
  );

  const isSuperAdmin = userRole === 'admin' && actualRole === 'admin' && activeAdminSlot === 1;
  const isAdmin = userRole === 'admin' && actualRole === 'admin';
  const isTeacher = userRole === 'teacher';
  const isParent = userRole === 'parent';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userRole,
        actualRole,
        userProfile,
        adminRecords,
        activeAdminSlot,
        isSuperAdmin,
        isAdmin,
        isTeacher,
        isParent,
        linkedStudents,
        loading,
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
        setAuthNotice,
        driveAccessToken,
        clearDriveAccessToken,
        connectGoogleDrive,
        signInWithGoogle,
        linkGoogleAccount,
        signOut,
        switchRoleForDemo,
        refreshAdminRecords,
        refreshUserSession,
        isAuthModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Re-export PhoneAuthProvider helper type cleanly for AuthModal
export { PhoneAuthProvider };
