import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Filter,
  Download,
  Eye,
  CreditCard,
  TrendingUp,
  Trash2,
  CheckCircle,
  AlertCircle,
  X,
  ShieldCheck,
  UserPlus,
  UserCheck,
} from 'lucide-react';
import { Student, SchoolClass, SCHOOL_CLASSES } from '../types';
import { getStudents, deleteStudent, promoteStudent, updateStudent } from '../services/db';
import { exportStudentsToExcel } from '../services/excelService';
import { useAuth } from '../context/AuthContext';

interface StudentsListProps {
  onSelectStudent: (studentId: string) => void;
  onCollectFee: (student: Student) => void;
  onNewAdmission: () => void;
}

export const StudentsList: React.FC<StudentsListProps> = ({
  onSelectStudent,
  onCollectFee,
  onNewAdmission,
}) => {
  const { userProfile, isAdmin, isSuperAdmin } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);

  // Promotion Modal State
  const [promotingStudent, setPromotingStudent] = useState<Student | null>(null);
  const [targetClass, setTargetClass] = useState<SchoolClass>('Class 2');
  const [newAnnualFee, setNewAnnualFee] = useState<number>(14000);
  const [promotionRemarks, setPromotionRemarks] = useState('Promoted to next class based on annual performance');
  const [isPromoting, setIsPromoting] = useState(false);

  // Status / Transfer Modal State (Preserves permanent history without deletion)
  const [statusModalStudent, setStatusModalStudent] = useState<Student | null>(null);
  const [nextStatus, setNextStatus] = useState<Student['status']>('transferred');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Delete Confirmation Modal State
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  useEffect(() => {
    loadStudents();
  }, []);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 3500);
  };

  const loadStudents = async () => {
    setLoading(true);
    try {
      const list = await getStudents();
      setStudents(list);
    } catch (e) {
      console.warn('Failed to load students:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent || !isSuperAdmin) return;
    try {
      await deleteStudent(
        deletingStudent.id,
        deletingStudent.fullName,
        deletingStudent.admissionNo,
        userProfile?.displayName || 'Founder'
      );
      setStudents((prev) => prev.filter((s) => s.id !== deletingStudent.id));
      showToast(`Deleted record for ${deletingStudent.fullName}.`);
    } catch (e: any) {
      showToast('Delete failed: ' + (e?.message || 'Permission denied'), true);
    } finally {
      setDeletingStudent(null);
    }
  };

  const handleOpenStatusModal = (student: Student) => {
    setStatusModalStudent(student);
    setNextStatus(student.status === 'active' ? 'transferred' : 'active');
  };

  const handleUpdateStudentStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalStudent) return;
    setIsUpdatingStatus(true);
    try {
      await updateStudent(
        statusModalStudent.id,
        { status: nextStatus },
        userProfile?.displayName || 'Admin'
      );
      setStudents((prev) =>
        prev.map((s) => (s.id === statusModalStudent.id ? { ...s, status: nextStatus } : s))
      );
      showToast(
        `${statusModalStudent.fullName} marked as "${nextStatus.replace('_', ' ').toUpperCase()}". All academic & fee history remains permanently preserved.`
      );
      setStatusModalStudent(null);
    } catch (e: any) {
      showToast('Could not update status: ' + (e?.message || 'Error'), true);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleOpenPromotion = (student: Student) => {
    const currentIdx = SCHOOL_CLASSES.indexOf(student.currentClass);
    const nextCls =
      currentIdx >= 0 && currentIdx < SCHOOL_CLASSES.length - 1
        ? SCHOOL_CLASSES[currentIdx + 1]
        : student.currentClass;

    setPromotingStudent(student);
    setTargetClass(nextCls);
    setNewAnnualFee(student.annualFee + 1000);
    setPromotionRemarks(`Promoted from ${student.currentClass} to ${nextCls}`);
  };

  const handleExecutePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promotingStudent) return;

    setIsPromoting(true);
    try {
      await promoteStudent(
        promotingStudent,
        targetClass,
        newAnnualFee,
        promotionRemarks,
        userProfile?.displayName || 'Admin'
      );
      showToast(
        `${promotingStudent.fullName} promoted to ${targetClass}! Previous class records archived permanently.`
      );
      setPromotingStudent(null);
      await loadStudents();
    } catch (e: any) {
      showToast('Promotion error: ' + (e?.message || 'Permission denied'), true);
    } finally {
      setIsPromoting(false);
    }
  };

  // Filtered Students
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.parentPhone.includes(searchQuery);

    const matchesClass = classFilter === 'all' || s.currentClass === classFilter;
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesClass && matchesStatus;
  });

  const getStatusBadge = (status: Student['status']) => {
    if (status === 'active') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'transferred') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (status === 'passed_out') return 'bg-blue-50 text-blue-800 border-blue-200';
    return 'bg-rose-50 text-rose-700 border-rose-200';
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            toast.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.text}</span>
          </div>
          <button onClick={() => setToast(null)} className="p-0.5 hover:opacity-70">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header bar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-700" />
              <span>Student Academic Directory</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Stepping Stone Academy • Permanent student records, transfer archive &amp; class promotion history
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => exportStudentsToExcel(filteredStudents)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel ({filteredStudents.length})</span>
            </button>
            {isAdmin && (
              <button
                onClick={onNewAdmission}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>New Admission</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-100 text-xs">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by student name, admission number, or parent mobile..."
              className="w-full pl-9 pr-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="all">All Classes (PG to 8)</option>
              {SCHOOL_CLASSES.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Enrolled</option>
              <option value="transferred">Transferred / Left</option>
              <option value="passed_out">Passed Out (Alumni)</option>
              <option value="suspended">Inactive / Suspended</option>
            </select>
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase font-semibold text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3.5">Student &amp; Adm No</th>
                <th className="px-4 py-3.5">Class / Sec</th>
                <th className="px-4 py-3.5">Father &amp; Mobile</th>
                <th className="px-4 py-3.5 text-right">Annual Fee</th>
                <th className="px-4 py-3.5 text-right">Paid / Balance</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    Loading permanent student directory...
                  </td>
                </tr>
              ) : filteredStudents.length > 0 ? (
                filteredStudents.map((student) => {
                  const paid = student.totalFeePaid || 0;
                  const balance = Math.max(0, student.annualFee - paid);

                  return (
                    <tr key={student.id} className="hover:bg-blue-50/40 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {student.photoUrl ? (
                            <img
                              src={student.photoUrl}
                              alt={student.fullName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs">
                              {student.fullName[0]?.toUpperCase() || 'S'}
                            </div>
                          )}
                          <div>
                            <div
                              onClick={() => onSelectStudent(student.id)}
                              className="font-bold text-slate-900 hover:text-blue-700 cursor-pointer text-xs"
                            >
                              {student.fullName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {student.admissionNo} • Roll: {student.rollNo || '01'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md text-[11px]">
                          {student.currentClass} - {student.section || 'A'}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-slate-700">
                        <div className="font-medium">{student.fatherName}</div>
                        <div className="text-[10px] text-slate-400">{student.parentPhone}</div>
                      </td>

                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        ₹ {student.annualFee.toLocaleString('en-IN')}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="font-bold text-emerald-700">
                          ₹ {paid.toLocaleString('en-IN')}
                        </div>
                        {balance > 0 ? (
                          <div className="text-[10px] font-semibold text-rose-600">
                            Due: ₹ {balance.toLocaleString('en-IN')}
                          </div>
                        ) : (
                          <div className="text-[10px] font-semibold text-emerald-600">
                            Fully Cleared
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-center">
                        <span
                          className={`border px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getStatusBadge(
                            student.status
                          )}`}
                        >
                          {student.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onSelectStudent(student.id)}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition"
                            title="View Full Profile & Academic History"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {isAdmin && (
                            <>
                              <button
                                onClick={() => onCollectFee(student)}
                                className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition"
                                title="Collect Fee Payment"
                              >
                                <CreditCard className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleOpenPromotion(student)}
                                className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition"
                                title="Promote to Next Class"
                              >
                                <TrendingUp className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleOpenStatusModal(student)}
                                className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition"
                                title="Mark Transferred / Alumni / Reactivate (Preserves History)"
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>

                              {isSuperAdmin && (
                                <button
                                  onClick={() => setDeletingStudent(student)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                  title="Permanently Delete Record (Founder Only)"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-medium">No student records found matching filter.</p>
                    {isAdmin && (
                      <button
                        onClick={onNewAdmission}
                        className="mt-3 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold"
                      >
                        Admit Student
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Status / Transfer Modal (Preserves History Forever) */}
      {statusModalStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-900 to-blue-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-amber-300" />
                <h3 className="font-bold text-sm">Update Student Enrollment Status</h3>
              </div>
              <button onClick={() => setStatusModalStudent(null)} className="text-blue-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateStudentStatus} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900">
                <strong>Permanent History Guarantee:</strong> Changing status to <em>Transferred</em> or <em>Passed Out</em> archives enrollment without ever deleting attendance, receipts, or marks.
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Student</label>
                <div className="font-bold text-slate-900">
                  {statusModalStudent.fullName} ({statusModalStudent.admissionNo})
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as Student['status'])}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-bold text-slate-900"
                >
                  <option value="active">Active Enrolled</option>
                  <option value="transferred">Transferred / Left School</option>
                  <option value="passed_out">Passed Out (Alumni)</option>
                  <option value="suspended">Inactive / Suspended</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStatusModalStudent(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingStatus}
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg shadow-2xs"
                >
                  {isUpdatingStatus ? 'Saving...' : 'Update Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-rose-700 text-white p-5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Confirm Permanent Record Removal</h3>
              <button onClick={() => setDeletingStudent(null)} className="text-rose-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-700">
                Are you sure you want to delete <strong>{deletingStudent.fullName}</strong> ({deletingStudent.admissionNo})?
              </p>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
                Tip: If this student left school, prefer <strong>Mark Transferred</strong> instead so their historical receipts and marks remain archived.
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setDeletingStudent(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg"
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Class Promotion Modal (Preserves Academic Records) */}
      {promotingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="w-5 h-5 text-amber-300" />
                <h3 className="font-bold text-sm">
                  Class Promotion: {promotingStudent.fullName}
                </h3>
              </div>
              <button
                onClick={() => setPromotingStudent(null)}
                className="text-blue-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecutePromotion} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Permanent History Protection:</span> All attendance, marks, and fee payment history for <span className="font-semibold">{promotingStudent.currentClass}</span> will be permanently archived in the student's profile.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-medium mb-1">Current Class</label>
                  <input
                    type="text"
                    disabled
                    value={promotingStudent.currentClass}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Promote To Class <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={targetClass}
                    onChange={(e) => setTargetClass(e.target.value as SchoolClass)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-blue-900"
                  >
                    {SCHOOL_CLASSES.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  New Academic Session Annual Fee (INR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  required
                  value={newAnnualFee}
                  onChange={(e) => setNewAnnualFee(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Promotion Remarks</label>
                <textarea
                  rows={2}
                  value={promotionRemarks}
                  onChange={(e) => setPromotionRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPromotingStudent(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPromoting}
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-bold shadow-2xs flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>{isPromoting ? 'Promoting...' : 'Confirm Promotion'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
