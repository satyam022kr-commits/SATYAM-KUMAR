import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut as fbSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { auth, db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { UserRole, AdminRecord, UserProfile, Student } from '../types';
import {
  getAdminRecords,
  getAdminRecordForCurrentUser,
  getStudents,
  getStudentsByParentEmail,
  getStudentById,
  getTeacherByEmail,
  ensureDailyAutoBackup,
} from '../services/db';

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
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  switchRoleForDemo: (role: UserRole, linkedStudentId?: string) => Promise<void>;
  refreshAdminRecords: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Founder & Super Admin allowlisted emails (Slot 1)
const BOOTSTRAPPED_ADMIN_EMAILS = [
  'satyam022kr@gmail.com',
  'aryanraj.sonu@steppingstone.edu',
  'aryanraj.sonu@gmail.com',
];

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

  const refreshAdminRecords = async () => {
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
  };

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      console.warn('Redirect sign-in check:', err?.message);
    });
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setLoading(true);
      setCurrentUser(user);
      setAuthNotice(null);

      if (!user) {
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
      const isFounder = BOOTSTRAPPED_ADMIN_EMAILS.includes(email);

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
            createdAt: new Date().toISOString(),
          };
          setUserProfile(profile);

          // Ensure Slot 1 exists in Firestore for audit & UI display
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

        // 2. Check Authorized Admin Slots (Slot 2: Principal Sir, Slot 3: Authorized Teacher)
        const matchedAdmin = await getAdminRecordForCurrentUser(email, user.uid);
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
              email,
              displayName: matchedAdmin.displayName || user.displayName || 'Authorized Admin',
              role: 'admin',
              phone: matchedAdmin.phone,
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
          // Prevent self-escalation if an admin role was ever written outside allowlist
          const safeRole: UserRole = data.role === 'teacher' ? 'teacher' : 'parent';
          setUserRole(safeRole);
          setActualRole(safeRole);
          setUserProfile({ ...data, role: safeRole });

          if (safeRole === 'parent') {
            const linkedMap = new Map<string, Student>();
            if (Array.isArray(data.linkedStudentIds)) {
              for (const sid of data.linkedStudentIds) {
                const st = await getStudentById(sid);
                if (st) linkedMap.set(st.id, st);
              }
            }
            const byEmail = await getStudentsByParentEmail(email);
            byEmail.forEach((st) => linkedMap.set(st.id, st));
            setLinkedStudents(Array.from(linkedMap.values()));
          } else {
            setLinkedStudents([]);
          }
          setLoading(false);
          return;
        }

        // Check if email matches an active teacher in Faculty Directory
        const matchedTeacher = await getTeacherByEmail(email);
        if (matchedTeacher && matchedTeacher.status === 'active') {
          const teacherProfile: UserProfile = {
            uid: user.uid,
            email,
            displayName: matchedTeacher.fullName || user.displayName || 'Faculty Member',
            role: 'teacher',
            phone: matchedTeacher.phone,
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
        const parentProfile: UserProfile = {
          uid: user.uid,
          email,
          displayName: user.displayName || 'Parent User',
          role: 'parent',
          linkedStudentIds: [],
          createdAt: new Date().toISOString(),
        };
        try {
          await setDoc(userDocRef, parentProfile);
        } catch {
          // Proceed cleanly
        }
        const matchedChildren = await getStudentsByParentEmail(email);
        setUserRole('parent');
        setActualRole('parent');
        setUserProfile(parentProfile);
        setLinkedStudents(matchedChildren);
      } catch (err) {
        console.warn('Auth resolution error:', err);
        setUserRole('guest');
        setActualRole('guest');
        setUserProfile(null);
        setLinkedStudents([]);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setAuthNotice(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      const code = error?.code || '';
      // In Android WebView or strict mobile browsers, popups may be blocked/unsupported; fall back to redirect flow
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/web-storage-unsupported'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          console.error('Google Redirect Sign-In failed:', redirectErr);
          setAuthNotice(redirectErr?.message || 'Google Sign-In could not be completed.');
          throw redirectErr;
        }
      }
      console.error('Google Sign-In failed:', error);
      setAuthNotice(error?.message || 'Google Sign-In could not be completed. Please allow popups and try again.');
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await fbSignOut(auth);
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
  };

  // Safe portal preview switcher: STRICTLY restricted to already-authenticated Admins
  const switchRoleForDemo = async (role: UserRole, linkedStudentId?: string) => {
    if (actualRole !== 'admin') {
      return;
    }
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
  };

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
        signInWithGoogle,
        signOut,
        switchRoleForDemo,
        refreshAdminRecords,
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
