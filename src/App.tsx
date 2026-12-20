/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ShieldAlert, X, User } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { AdminSlotsModal } from './components/AdminSlotsModal';
import { AndroidApkModal } from './components/AndroidApkModal';
import { ShareModal } from './components/ShareModal';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SplashScreen } from './components/SplashScreen';
import { ShareOptions } from './services/shareService';

import { AdminDashboard } from './pages/AdminDashboard';
import { Admissions } from './pages/Admissions';
import { StudentsList } from './pages/StudentsList';
import { StudentDetail } from './pages/StudentDetail';
import { FeeManagement } from './pages/FeeManagement';
import { Attendance } from './pages/Attendance';
import { Examinations } from './pages/Examinations';
import { TeachersManagement } from './pages/TeachersManagement';
import { Notices } from './pages/Notices';
import { ReportsAndBackup } from './pages/ReportsAndBackup';
import { ParentPortal } from './pages/ParentPortal';
import { PublicWebsite } from './pages/PublicWebsite';
import { Student } from './types';

function MainApp() {
  const {
    currentUser,
    isAdmin,
    isTeacher,
    isParent,
    loading,
    authNotice,
    clearAuthNotice,
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<string>('website');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isAdminSlotsOpen, setIsAdminSlotsOpen] = useState(false);
  const [isAndroidApkOpen, setIsAndroidApkOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [customShare, setCustomShare] = useState<ShareOptions | undefined>(undefined);

  // Automatically route authenticated users to their authorized workspace
  useEffect(() => {
    if (loading) return;
    if (!currentUser) {
      setActiveTab('website');
      return;
    }
    if (isAdmin) {
      if (activeTab === 'website' || activeTab === 'portal') {
        setActiveTab('dashboard');
      }
    } else if (isTeacher) {
      const allowedTeacherTabs = ['attendance', 'examinations', 'students', 'student_detail', 'notices', 'website'];
      if (!allowedTeacherTabs.includes(activeTab)) {
        setActiveTab('attendance');
      }
    } else if (isParent) {
      const allowedParentTabs = ['portal', 'notices', 'website'];
      if (!allowedParentTabs.includes(activeTab)) {
        setActiveTab('portal');
      }
    }
  }, [currentUser, isAdmin, isTeacher, isParent, loading]);

  const handleOpenShare = (custom?: ShareOptions) => {
    setCustomShare(custom);
    setIsShareOpen(true);
  };

  // Cross-page navigation state
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [feeTargetStudent, setFeeTargetStudent] = useState<Student | null>(null);

  const handleSelectStudent = (id: string) => {
    setSelectedStudentId(id);
    setActiveTab('student_detail');
  };

  const handleCollectFeeFromStudent = (student: Student) => {
    setFeeTargetStudent(student);
    setActiveTab('fees');
  };

  const handleAdmissionSuccess = (newStudentId: string) => {
    setSelectedStudentId(newStudentId);
    setActiveTab('student_detail');
  };

  const handleGoToPortalFromWebsite = async (requestedRole?: string) => {
    if (!currentUser) {
      openAuthModal('signin');
      return;
    }
    if (isAdmin) {
      setActiveTab(requestedRole === 'parent' ? 'portal' : 'dashboard');
    } else if (isTeacher) {
      setActiveTab('attendance');
    } else {
      setActiveTab('portal');
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-800 antialiased">
      <SplashScreen />

      {/* Header */}
      <Header
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onOpenAdminSlots={() => setIsAdminSlotsOpen(true)}
        onOpenAndroidApk={() => setIsAndroidApkOpen(true)}
        onOpenShareModal={() => handleOpenShare()}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Auth / Security Notice Banner */}
      {authNotice && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 max-w-[1600px] mx-auto">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-medium">{authNotice}</span>
          </div>
          <button
            onClick={clearAuthNotice}
            className="p-1 text-amber-800 hover:bg-amber-200/50 rounded-md"
            aria-label="Dismiss Notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Body with Sidebar + Content */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        {currentUser && activeTab !== 'website' && (
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            onOpenAdminSlots={() => setIsAdminSlotsOpen(true)}
            onOpenAndroidApk={() => setIsAndroidApkOpen(true)}
            onOpenShareModal={() => handleOpenShare()}
          />
        )}

        {/* Dynamic Page Content */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto ${!currentUser || activeTab === 'website' ? 'max-w-6xl mx-auto' : ''}`}>
          {!currentUser && activeTab !== 'website' ? (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-4 max-w-md mx-auto my-12 shadow-sm">
              <User className="w-12 h-12 text-blue-700 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">Sign In Required</h2>
              <p className="text-xs text-slate-500">
                Please sign in with your authorized Google account or Mobile OTP (+91) to access the STEPPING STONE ACADEMY school portal.
              </p>
              <button
                onClick={() => openAuthModal('signin')}
                className="px-5 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                Sign In (Google or Mobile OTP)
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && isAdmin && (
                <AdminDashboard
                  onNavigate={(tab) => setActiveTab(tab)}
                  onOpenAdminSlots={() => setIsAdminSlotsOpen(true)}
                  onOpenAndroidApk={() => setIsAndroidApkOpen(true)}
                  onOpenShareModal={handleOpenShare}
                />
              )}

              {activeTab === 'admissions' && isAdmin && (
                <Admissions
                  onAdmissionSuccess={handleAdmissionSuccess}
                  onCancel={() => setActiveTab('students')}
                />
              )}

              {activeTab === 'students' && (isAdmin || isTeacher) && (
                <StudentsList
                  onSelectStudent={handleSelectStudent}
                  onCollectFee={handleCollectFeeFromStudent}
                  onNewAdmission={() => setActiveTab('admissions')}
                />
              )}

              {activeTab === 'student_detail' && selectedStudentId && (isAdmin || isTeacher) && (
                <StudentDetail
                  studentId={selectedStudentId}
                  onBack={() => setActiveTab('students')}
                  onCollectFee={handleCollectFeeFromStudent}
                  onOpenShareModal={handleOpenShare}
                />
              )}

              {activeTab === 'fees' && isAdmin && (
                <FeeManagement
                  preselectedStudent={feeTargetStudent}
                  onClearPreselected={() => setFeeTargetStudent(null)}
                  onOpenShareModal={handleOpenShare}
                />
              )}

              {activeTab === 'attendance' && (isAdmin || isTeacher) && <Attendance />}

              {activeTab === 'examinations' && (isAdmin || isTeacher) && (
                <Examinations onOpenShareModal={handleOpenShare} />
              )}

              {activeTab === 'teachers' && isAdmin && <TeachersManagement />}

              {activeTab === 'notices' && <Notices onOpenShareModal={handleOpenShare} />}

              {activeTab === 'reports' && isAdmin && <ReportsAndBackup />}

              {activeTab === 'portal' && (isParent || isAdmin) && (
                <ParentPortal onOpenShareModal={handleOpenShare} />
              )}

              {activeTab === 'website' && (
                <PublicWebsite
                  onGoToPortal={handleGoToPortalFromWebsite}
                  onOpenAndroidApk={() => setIsAndroidApkOpen(true)}
                  onOpenShareModal={handleOpenShare}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global Modals */}
      {isAdmin && (
        <AdminSlotsModal
          isOpen={isAdminSlotsOpen}
          onClose={() => setIsAdminSlotsOpen(false)}
        />
      )}

      <AndroidApkModal
        isOpen={isAndroidApkOpen}
        onClose={() => setIsAndroidApkOpen(false)}
      />

      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        customShare={customShare}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        initialMode={authModalMode}
      />

      {/* Offline Status Connectivity Banner */}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
