import React, { useState, useEffect } from 'react';
import {
  Users,
  GraduationCap,
  CreditCard,
  AlertCircle,
  CalendarCheck,
  TrendingUp,
  UserPlus,
  Receipt,
  Download,
  Bell,
  ArrowRight,
  Shield,
  Clock,
  Sparkles,
  Share2,
} from 'lucide-react';
import { Student, Payment, Teacher, AuditLog, SchoolClass, SCHOOL_CLASSES } from '../types';
import { getStudents, getPayments, getTeachers, getAuditLogs } from '../services/db';
import { exportStudentsToExcel, exportFeeCollectionsToExcel } from '../services/excelService';
import { ShareOptions } from '../services/shareService';

interface AdminDashboardProps {
  onNavigate: (tab: string) => void;
  onOpenAdminSlots: () => void;
  onOpenAndroidApk: () => void;
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onOpenAdminSlots,
  onOpenAndroidApk,
  onOpenShareModal,
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [sList, pList, tList, logs] = await Promise.all([
        getStudents(),
        getPayments(),
        getTeachers(),
        getAuditLogs(),
      ]);
      setStudents(sList);
      setPayments(pList);
      setTeachers(tList);
      setAuditLogs(logs);
    } catch (e) {
      console.warn('Dashboard load error:', e);
    } finally {
      setLoading(false);
    }
  };

  // Calculations
  const totalStudents = students.length;
  const totalTeachers = teachers.length;
  const totalCollected = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalAnnualFees = students.reduce((acc, s) => acc + (s.annualFee || 0), 0);
  const totalPendingDues = Math.max(0, totalAnnualFees - totalCollected);

  // Class-wise breakdown
  const classCounts: Record<string, number> = {};
  SCHOOL_CLASSES.forEach((cls) => {
    classCounts[cls] = students.filter((s) => s.currentClass === cls).length;
  });

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 transform skew-x-12 pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-amber-400 text-blue-950 px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider">
                Founder: Aryan Raj (Sonu)
              </span>
              <span className="text-blue-200 text-xs">Campus: Hemra Chauk, Begusarai, Bihar</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              STEPPING STONE ACADEMY
            </h1>
            <p className="text-sm text-blue-100 max-w-xl mt-1">
              Integrated School Management System for Play Group to Class 8. Managing admissions, fee collections, attendance, report cards, and parent communications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onNavigate('admissions')}
              className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-blue-950 font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>New Admission</span>
            </button>
            <button
              onClick={() => onNavigate('fees')}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl backdrop-blur-xs border border-white/20 flex items-center gap-2 transition"
            >
              <Receipt className="w-4 h-4" />
              <span>Collect Fee</span>
            </button>
            <button
              onClick={() => onOpenShareModal?.()}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition"
              title="Share School App with Public, Students & Parents"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Portal</span>
            </button>
            <button
              onClick={onOpenAdminSlots}
              className="px-4 py-2.5 bg-blue-950/70 hover:bg-blue-950 text-amber-300 font-semibold text-xs rounded-xl border border-amber-400/30 flex items-center gap-2 transition"
            >
              <Shield className="w-4 h-4" />
              <span>3 Admins Access</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Students */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Enrolled Students
            </span>
            <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              {totalStudents}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <span className="text-blue-600 font-semibold">Play Group to Class 8</span>
            </div>
          </div>
        </div>

        {/* Total Fee Collected */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Fee Collections
            </span>
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-emerald-700">
              ₹ {totalCollected.toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <span className="text-emerald-600 font-semibold">{payments.length} Receipts</span>
              <span>• Permanent Ledger</span>
            </div>
          </div>
        </div>

        {/* Total Pending Dues */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pending Fee Dues
            </span>
            <div className="p-2.5 bg-rose-50 text-rose-700 rounded-xl">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-rose-600">
              ₹ {totalPendingDues.toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <button
                onClick={() => onNavigate('fees')}
                className="text-rose-600 font-semibold hover:underline"
              >
                View Pending List &rarr;
              </button>
            </div>
          </div>
        </div>

        {/* Teaching Staff & Attendance */}
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Faculty & Staff
            </span>
            <div className="p-2.5 bg-violet-50 text-violet-700 rounded-xl">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              {totalTeachers}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <span className="text-violet-600 font-semibold">Active Teachers</span>
              <span>• Begusarai Campus</span>
            </div>
          </div>
        </div>
      </div>

      {/* Class-wise Strength Cards */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Class-wise Student Enrollment</h3>
            <p className="text-xs text-slate-500">Play Group through Class 8 active strength</p>
          </div>
          <button
            onClick={() => exportStudentsToExcel(students)}
            className="text-xs text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export to Excel</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {SCHOOL_CLASSES.map((cls) => {
            const count = classCounts[cls] || 0;
            return (
              <div
                key={cls}
                onClick={() => onNavigate('students')}
                className="cursor-pointer p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-blue-50/50 hover:border-blue-200 transition group text-center"
              >
                <div className="text-xs font-bold text-slate-700 group-hover:text-blue-800">
                  {cls}
                </div>
                <div className="text-xl font-black text-slate-900 mt-1 group-hover:text-blue-900">
                  {count}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Students</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Column Layout: Quick Operations & Recent Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Operations Column (1/3) */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">Quick Operations</h3>
            <div className="space-y-2">
              <button
                onClick={() => onNavigate('admissions')}
                className="w-full text-left p-3 rounded-lg border border-slate-100 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-blue-900">
                      Admit New Student
                    </div>
                    <div className="text-[11px] text-slate-500">Auto ID generation & documents</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => onNavigate('fees')}
                className="w-full text-left p-3 rounded-lg border border-slate-100 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-emerald-900">
                      Record Fee Payment
                    </div>
                    <div className="text-[11px] text-slate-500">Instant printable PDF receipts</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => onNavigate('attendance')}
                className="w-full text-left p-3 rounded-lg border border-slate-100 bg-slate-50 hover:bg-violet-50 hover:border-violet-200 flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <CalendarCheck className="w-4 h-4 text-violet-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-violet-900">
                      Mark Daily Attendance
                    </div>
                    <div className="text-[11px] text-slate-500">Class-wise P / A / L register</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => onNavigate('examinations')}
                className="w-full text-left p-3 rounded-lg border border-slate-100 bg-slate-50 hover:bg-amber-50 hover:border-amber-200 flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-amber-900">
                      Generate Report Cards
                    </div>
                    <div className="text-[11px] text-slate-500">CBSE format with percentage & grades</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={onOpenAndroidApk}
                className="w-full text-left p-3 rounded-lg border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <Download className="w-4 h-4 text-amber-700" />
                  <div>
                    <div className="text-xs font-bold text-amber-950">
                      Install Android APK
                    </div>
                    <div className="text-[11px] text-amber-800">For teachers & school tablets</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-600 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </div>

        {/* Live Activity & Audit Logs (2/3) */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Recent Administrative Activity & Audit Trail
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">Realtime Security</span>
              </div>

              <div className="space-y-3 overflow-y-auto max-h-[380px] pr-1">
                {auditLogs.length > 0 ? (
                  auditLogs.slice(0, 7).map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-lg border border-slate-100 bg-slate-50/60 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-800 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                          <span>{log.action}</span>
                          <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-normal uppercase">
                            {log.category}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5 text-[11px]">{log.details}</p>
                        <div className="text-[10px] text-slate-400 mt-1">
                          By <span className="font-medium text-slate-600">{log.performedBy}</span>
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-10 text-slate-400 text-xs">
                    No recent activity logs recorded. Actions like admissions and fee receipts will appear here automatically.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Authorized School Manager: Aryan Raj (Sonu)</span>
              <span>Begusarai, Bihar</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
