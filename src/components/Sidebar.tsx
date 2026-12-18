import React from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  CreditCard,
  CalendarCheck,
  Award,
  GraduationCap,
  Bell,
  FileSpreadsheet,
  Shield,
  Smartphone,
  Globe,
  X,
  BookOpen,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenAdminSlots: () => void;
  onOpenAndroidApk: () => void;
  onOpenShareModal: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  onClose,
  onOpenAdminSlots,
  onOpenAndroidApk,
  onOpenShareModal,
}) => {
  const { userRole, isAdmin, isTeacher, isParent, activeAdminSlot } = useAuth();

  const handleNav = (tab: string) => {
    setActiveTab(tab);
    onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:sticky top-0 lg:top-16 z-50 lg:z-30 h-screen lg:h-[calc(100vh-4rem)] w-64 bg-slate-900 text-slate-100 flex flex-col justify-between transition-transform duration-300 ease-in-out border-r border-slate-800 shadow-xl lg:shadow-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
          {/* Mobile Header Inside Drawer */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 lg:hidden">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
              <span className="font-bold text-sm tracking-wide text-white">PORTAL MENU</span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Current Role Banner */}
          <div className="bg-gradient-to-r from-blue-900/60 to-indigo-900/60 rounded-xl p-3 border border-blue-800/40 text-xs">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-blue-300">
              Active Portal:
            </div>
            <div className="font-bold text-white text-sm mt-0.5 flex items-center justify-between">
              <span>
                {isAdmin
                  ? `Admin Panel ${activeAdminSlot ? `(Slot ${activeAdminSlot})` : ''}`
                  : isTeacher
                  ? 'Teacher Workspace'
                  : isParent
                  ? 'Parent Portal'
                  : 'Public Website'}
              </span>
              {isAdmin && <Shield className="w-4 h-4 text-amber-400" />}
            </div>
          </div>

          {/* Navigation Links based on Role */}
          <nav className="space-y-1">
            {isAdmin && (
              <>
                <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Academic Management
                </div>

                <button
                  onClick={() => handleNav('dashboard')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'dashboard'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0 text-blue-400" />
                  <span>Admin Dashboard</span>
                </button>

                <button
                  onClick={() => handleNav('admissions')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'admissions'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>New Admission</span>
                </button>

                <button
                  onClick={() => handleNav('students')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'students'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0 text-cyan-400" />
                  <span>Students Directory</span>
                </button>

                <button
                  onClick={() => handleNav('fees')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'fees'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Fee Management</span>
                </button>

                <button
                  onClick={() => handleNav('attendance')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'attendance'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <CalendarCheck className="w-4 h-4 shrink-0 text-violet-400" />
                  <span>Daily Attendance</span>
                </button>

                <button
                  onClick={() => handleNav('examinations')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'examinations'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Award className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>Exams & Report Cards</span>
                </button>

                <div className="pt-2 px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Administration
                </div>

                <button
                  onClick={() => handleNav('teachers')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'teachers'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>Teachers & Staff</span>
                </button>

                <button
                  onClick={() => handleNav('notices')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'notices'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Bell className="w-4 h-4 shrink-0 text-yellow-400" />
                  <span>School Circulars</span>
                </button>

                <button
                  onClick={() => handleNav('reports')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'reports'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0 text-teal-400" />
                  <span>Excel Reports & Backup</span>
                </button>

                <button
                  onClick={() => {
                    onOpenAdminSlots();
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 hover:bg-slate-800 hover:text-amber-200 transition"
                >
                  <Shield className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>3 Admin Accounts</span>
                </button>
              </>
            )}

            {isTeacher && (
              <>
                <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Teacher Operations
                </div>

                <button
                  onClick={() => handleNav('attendance')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'attendance'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <CalendarCheck className="w-4 h-4 shrink-0 text-violet-400" />
                  <span>Class Attendance</span>
                </button>

                <button
                  onClick={() => handleNav('examinations')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'examinations'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Award className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>Subject Marks Entry</span>
                </button>

                <button
                  onClick={() => handleNav('students')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'students'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0 text-cyan-400" />
                  <span>My Class Students</span>
                </button>

                <button
                  onClick={() => handleNav('notices')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'notices'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Bell className="w-4 h-4 shrink-0 text-yellow-400" />
                  <span>Staff Notices</span>
                </button>
              </>
            )}

            {isParent && (
              <>
                <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Parent Access
                </div>

                <button
                  onClick={() => handleNav('portal')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'portal'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0 text-purple-400" />
                  <span>Child Dashboard</span>
                </button>

                <button
                  onClick={() => handleNav('notices')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === 'notices'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Bell className="w-4 h-4 shrink-0 text-yellow-400" />
                  <span>School Circulars</span>
                </button>
              </>
            )}

            <div className="pt-2 px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Website & App
            </div>

            <button
              onClick={() => handleNav('website')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                activeTab === 'website'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0 text-blue-400" />
              <span>Public School Website</span>
            </button>

            <button
              onClick={() => {
                onOpenShareModal();
                onClose();
              }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-300 hover:bg-slate-800 hover:text-emerald-200 transition"
            >
              <Share2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Share Portal & App</span>
            </button>

            <button
              onClick={() => {
                onOpenAndroidApk();
                onClose();
              }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 hover:bg-slate-800 hover:text-amber-200 transition"
            >
              <Smartphone className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Android APK Guide</span>
            </button>

            <div className="pt-2">
              <PWAInstallButton variant="sidebar" onOpenApkModal={onOpenAndroidApk} />
            </div>
          </nav>
        </div>

        {/* School Footer Card */}
        <div className="p-3 bg-slate-950/80 border-t border-slate-800/80 m-2 rounded-xl text-[11px] text-slate-400 space-y-1">
          <div className="font-bold text-white flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>STEPPING STONE ACADEMY</span>
          </div>
          <div className="text-slate-400">Hemra Chauk, Begusarai, Bihar</div>
          <div className="text-blue-300 font-medium">Founder: Aryan Raj (Sonu)</div>
        </div>
      </aside>
    </>
  );
};
