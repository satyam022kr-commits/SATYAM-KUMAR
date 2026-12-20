import React, { useState } from 'react';
import {
  Menu,
  Shield,
  Smartphone,
  User,
  LogOut,
  ChevronDown,
  Globe,
  GraduationCap,
  Users,
  Share2,
  Link2,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  onToggleSidebar: () => void;
  onOpenAdminSlots: () => void;
  onOpenAndroidApk: () => void;
  onOpenShareModal: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  onOpenAdminSlots,
  onOpenAndroidApk,
  onOpenShareModal,
  activeTab,
  setActiveTab,
}) => {
  const {
    currentUser,
    actualRole,
    activeAdminSlot,
    isAdmin,
    isTeacher,
    isParent,
    signOut,
    openAuthModal,
    switchRoleForDemo,
  } = useAuth();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-2xs">
      {/* Top micro bar for Begusarai Campus Announcement */}
      <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white text-[11px] py-1.5 px-4 font-medium flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap">
          <span className="bg-amber-400 text-blue-950 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider">
            Official Portal
          </span>
          <span className="hidden sm:inline text-blue-200">Campus: Hemra Chauk, Begusarai, Bihar</span>
          <span className="hidden sm:inline text-blue-300">•</span>
          <span className="text-white font-semibold">Founder & Manager: Aryan Raj (Sonu)</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setActiveTab('website')}
            className={`flex items-center gap-1 transition px-2 py-0.5 rounded text-[10px] ${
              activeTab === 'website' ? 'bg-white/20 text-white font-bold' : 'text-blue-200 hover:text-white'
            }`}
          >
            <Globe className="w-3 h-3" />
            <span className="hidden xs:inline">School Website</span>
          </button>
          <button
            onClick={onOpenAndroidApk}
            className="flex items-center gap-1 bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 px-2 py-0.5 rounded border border-amber-400/30 font-semibold transition text-[10px]"
          >
            <Smartphone className="w-3 h-3" />
            <span>Android APK</span>
          </button>
        </div>
      </div>

      {/* Main Header Bar */}
      <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {currentUser && (
            <button
              onClick={onToggleSidebar}
              className="lg:hidden p-2 text-slate-600 hover:text-blue-900 hover:bg-slate-100 rounded-lg transition"
              aria-label="Toggle Navigation"
            >
              <Menu className="w-6 h-6" />
            </button>
          )}

          <div
            className="cursor-pointer select-none"
            onClick={() => setActiveTab(isAdmin ? 'dashboard' : isTeacher ? 'attendance' : isParent ? 'portal' : 'website')}
          >
            <Logo size="md" />
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Direct Install PWA Button */}
          <PWAInstallButton variant="header" onOpenApkModal={onOpenAndroidApk} />

          {/* Quick Share Button */}
          <button
            onClick={onOpenShareModal}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-900 border border-slate-200 rounded-lg transition active:scale-95 shadow-2xs"
            title="Share Stepping Stone Academy Portal & Application"
          >
            <Share2 className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Share</span>
          </button>

          {/* Admin Slots Security Quick Button — strictly visible to authenticated Admins */}
          {isAdmin && (
            <button
              onClick={onOpenAdminSlots}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 rounded-lg hover:bg-blue-100 transition shadow-2xs"
              title="Manage 3 Authorized Admin Accounts"
            >
              <Shield className="w-3.5 h-3.5 text-blue-700" />
              <span>3 Admins Access</span>
            </button>
          )}

          {/* Portal View Switcher — ONLY available when logged in as an authorized Admin */}
          {currentUser && actualRole === 'admin' && (
            <div className="relative">
              <button
                onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg border border-slate-300 transition"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="capitalize">
                  {isAdmin
                    ? `Admin ${activeAdminSlot ? `(Slot ${activeAdminSlot})` : ''}`
                    : isTeacher
                    ? 'Teacher Preview'
                    : isParent
                    ? 'Parent Preview'
                    : 'Website'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {roleMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs"
                  onClick={() => setRoleMenuOpen(false)}
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Admin Portal Preview:
                  </div>

                  <button
                    onClick={() => {
                      switchRoleForDemo('admin');
                      setActiveTab('dashboard');
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-blue-50 transition ${
                      isAdmin ? 'text-blue-700 font-bold bg-blue-50/60' : 'text-slate-700'
                    }`}
                  >
                    <Shield className="w-4 h-4 text-blue-700" />
                    <div>
                      <div className="font-semibold">Admin Dashboard</div>
                      <div className="text-[10px] text-slate-500">Full admission, fee & staff control</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      switchRoleForDemo('teacher');
                      setActiveTab('attendance');
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-blue-50 transition ${
                      isTeacher ? 'text-blue-700 font-bold bg-blue-50/60' : 'text-slate-700'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    <div>
                      <div className="font-semibold">Preview Teacher View</div>
                      <div className="text-[10px] text-slate-500">Attendance & exam marks</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      switchRoleForDemo('parent');
                      setActiveTab('portal');
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-blue-50 transition ${
                      isParent ? 'text-blue-700 font-bold bg-blue-50/60' : 'text-slate-700'
                    }`}
                  >
                    <Users className="w-4 h-4 text-purple-600" />
                    <div>
                      <div className="font-semibold">Preview Parent Portal</div>
                      <div className="text-[10px] text-slate-500">Student fees & report cards view</div>
                    </div>
                  </button>

                  <div className="border-t border-slate-100 my-1"></div>

                  <button
                    onClick={() => setActiveTab('website')}
                    className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-50 text-slate-600"
                  >
                    <Globe className="w-4 h-4 text-slate-500" />
                    <div>
                      <div className="font-medium">Public School Website</div>
                      <div className="text-[10px] text-slate-400">Admissions info & contact</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* User Account / Google Sign-in */}
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 p-1 pl-2 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition"
              >
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-bold text-slate-800 leading-tight">
                    {currentUser.displayName || 'Authorized User'}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight">
                    {currentUser.email || currentUser.phoneNumber || 'Verified Account'}
                  </div>
                </div>
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt="User"
                    className="w-7 h-7 rounded-full border border-blue-400 object-cover"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-blue-700 text-white font-bold flex items-center justify-center text-xs">
                    {(currentUser.displayName || currentUser.phoneNumber || 'U')[0].toUpperCase()}
                  </div>
                )}
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs"
                  onClick={() => setUserMenuOpen(false)}
                >
                  <div className="px-3 py-2 border-b border-slate-100">
                    <div className="font-bold text-slate-900 truncate">
                      {currentUser.displayName || 'Signed In'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {currentUser.email || currentUser.phoneNumber}
                    </div>
                  </div>
                  <button
                    onClick={() => openAuthModal('link')}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                  >
                    <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                    Link Google / Mobile
                  </button>
                  {isAdmin && (
                    <button
                      onClick={onOpenAdminSlots}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                    >
                      <Shield className="w-3.5 h-3.5 text-blue-600" />
                      3 Admin Accounts
                    </button>
                  )}
                  <button
                    onClick={() => {
                      signOut();
                      setActiveTab('website');
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 font-medium"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('signin')}
              className="px-3.5 py-1.5 bg-blue-800 hover:bg-blue-900 text-white rounded-lg text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition"
            >
              <User className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
