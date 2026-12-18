import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Save,
  Filter,
  BarChart2,
  Calendar as CalendarIcon,
  Sparkles,
  Layers,
  CheckSquare,
  Square,
  AlertCircle,
  X,
  FileText,
} from 'lucide-react';
import { SchoolClass, SCHOOL_CLASSES, Student, AttendanceStatus } from '../types';
import {
  getStudents,
  saveAttendance,
  getAttendanceByDateAndClass,
  saveBulkAttendance,
  saveBulkAttendanceDateRange,
} from '../services/db';
import { useAuth } from '../context/AuthContext';

export const Attendance: React.FC = () => {
  const { userProfile, isAdmin, isTeacher } = useAuth();
  const [selectedClass, setSelectedClass] = useState<SchoolClass>('Class 1');
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // Multi-select for selective bulk operations
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Bulk Attendance Modal State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkPreset, setBulkPreset] = useState<'all_present' | 'all_leave' | 'all_absent' | 'date_range'>('all_present');
  const [bulkReason, setBulkReason] = useState('Regular Class Schedule');
  const [rangeStartDate, setRangeStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [rangeEndDate, setRangeEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);
  const [bulkModalError, setBulkModalError] = useState<string | null>(null);

  useEffect(() => {
    loadClassAndAttendance();
  }, [selectedClass, selectedSection, selectedDate]);

  const loadClassAndAttendance = async () => {
    setLoading(true);
    setSaveSuccess(false);
    setSelectedStudentIds([]);
    try {
      const allStudents = await getStudents();
      const classStudents = allStudents.filter(
        (s) => s.currentClass === selectedClass && (s.section || 'A') === selectedSection
      );
      setStudents(classStudents);

      const existingRecord = await getAttendanceByDateAndClass(
        selectedClass,
        selectedDate,
        selectedSection
      );

      if (existingRecord && existingRecord.records) {
        setAttendanceRecords(existingRecord.records);
      } else {
        // Default everyone to 'P' (Present)
        const initial: Record<string, AttendanceStatus> = {};
        classStudents.forEach((st) => {
          initial[st.id] = 'P';
        });
        setAttendanceRecords(initial);
      }
    } catch (e) {
      console.warn('Error loading attendance:', e);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastType(type);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  // Toggle single student selection checkbox
  const handleToggleStudentSelect = (studentId: string) => {
    if (selectedStudentIds.includes(studentId)) {
      setSelectedStudentIds(selectedStudentIds.filter((id) => id !== studentId));
    } else {
      setSelectedStudentIds([...selectedStudentIds, studentId]);
    }
  };

  // Select all / deselect all
  const handleSelectAllStudents = () => {
    if (selectedStudentIds.length === students.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(students.map((s) => s.id));
    }
  };

  // Apply status to selected students
  const handleApplyToSelected = (status: AttendanceStatus) => {
    if (selectedStudentIds.length === 0) {
      showToast('Please select at least one student using the checkboxes.', 'error');
      return;
    }
    const updated = { ...attendanceRecords };
    selectedStudentIds.forEach((id) => {
      updated[id] = status;
    });
    setAttendanceRecords(updated);
    showToast(`Updated ${selectedStudentIds.length} students to ${status === 'P' ? 'Present' : status === 'A' ? 'Absent' : 'Leave'}!`);
  };

  // Quick Whole Class Preset
  const handleQuickMarkAll = (status: AttendanceStatus) => {
    const updated: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      updated[s.id] = status;
    });
    setAttendanceRecords(updated);
    showToast(`All ${students.length} students set to ${status === 'P' ? 'Present' : status === 'A' ? 'Absent' : 'Leave'}. Click "Save Attendance" to commit.`);
  };

  // Save Current Date Register
  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAttendance(
        selectedClass,
        selectedSection,
        selectedDate,
        attendanceRecords,
        userProfile?.displayName || 'Faculty Member'
      );
      setSaveSuccess(true);
      showToast(`Attendance saved successfully for ${selectedClass} (${selectedDate})!`);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (e: any) {
      showToast('Failed to save attendance: ' + (e?.message || 'Permission error.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Execute Bulk Modal Action
  const handleExecuteBulkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkModalError(null);
    if (students.length === 0) {
      setBulkModalError('No students enrolled in this class to update.');
      return;
    }

    setIsApplyingBulk(true);
    const teacherName = userProfile?.displayName || 'Faculty Member';

    try {
      if (bulkPreset === 'all_present') {
        const records: Record<string, AttendanceStatus> = {};
        students.forEach((s) => {
          records[s.id] = 'P';
        });
        await saveBulkAttendance(
          selectedClass,
          selectedSection,
          selectedDate,
          records,
          teacherName,
          'Bulk 100% Present',
          bulkReason
        );
        setAttendanceRecords(records);
        showToast(`Bulk Update: Entire ${selectedClass} marked Present!`);
      } else if (bulkPreset === 'all_leave') {
        const records: Record<string, AttendanceStatus> = {};
        students.forEach((s) => {
          records[s.id] = 'L';
        });
        await saveBulkAttendance(
          selectedClass,
          selectedSection,
          selectedDate,
          records,
          teacherName,
          'Class Event / Holiday Leave',
          bulkReason
        );
        setAttendanceRecords(records);
        showToast(`Bulk Update: Entire ${selectedClass} marked on Leave (${bulkReason})!`);
      } else if (bulkPreset === 'all_absent') {
        const records: Record<string, AttendanceStatus> = {};
        students.forEach((s) => {
          records[s.id] = 'A';
        });
        await saveBulkAttendance(
          selectedClass,
          selectedSection,
          selectedDate,
          records,
          teacherName,
          'Bulk Absent',
          bulkReason
        );
        setAttendanceRecords(records);
        showToast(`Bulk Update: Entire ${selectedClass} marked Absent.`);
      } else if (bulkPreset === 'date_range') {
        // Multi-day range
        const start = new Date(rangeStartDate);
        const end = new Date(rangeEndDate);
        const dates: string[] = [];

        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          dates.push(d.toISOString().split('T')[0]);
        }

        const records: Record<string, AttendanceStatus> = {};
        students.forEach((s) => {
          records[s.id] = 'P';
        });

        await saveBulkAttendanceDateRange(
          selectedClass,
          selectedSection,
          dates,
          records,
          teacherName,
          bulkReason
        );
        showToast(`Bulk Update: Marked ${dates.length} days for ${selectedClass}!`);
      }

      setIsBulkModalOpen(false);
      setBulkModalError(null);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err: any) {
      setBulkModalError('Bulk attendance update failed: ' + (err?.message || 'Permission or network error.'));
    } finally {
      setIsApplyingBulk(false);
    }
  };

  // Metrics
  const total = students.length;
  const presentCount = Object.values(attendanceRecords).filter((s) => s === 'P').length;
  const absentCount = Object.values(attendanceRecords).filter((s) => s === 'A').length;
  const leaveCount = Object.values(attendanceRecords).filter((s) => s === 'L').length;
  const attendanceRate = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-20 right-6 z-50 px-4 py-2.5 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 ${
            toastType === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-blue-950 text-white border-blue-800'
          }`}
        >
          {toastType === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header & Selector */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-violet-600" />
              <span>Daily Class Attendance & Bulk Operations</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Stepping Stone Academy • Mark entire class in 1-click or update individual records
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bulk Class Update Modal Trigger */}
            <button
              onClick={() => setIsBulkModalOpen(true)}
              className="px-3.5 py-2 bg-gradient-to-r from-violet-700 to-indigo-700 hover:from-violet-800 hover:to-indigo-800 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition"
              title="Open Bulk Attendance Panel"
            >
              <Layers className="w-4 h-4 text-amber-300" />
              <span>Bulk Class Attendance</span>
            </button>

            {/* Commit / Save Attendance Button */}
            <button
              onClick={handleSave}
              disabled={saving || students.length === 0}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Select Class</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value as SchoolClass)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold text-blue-900 outline-none"
            >
              {SCHOOL_CLASSES.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">Section</label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold outline-none"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">Attendance Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium outline-none"
            />
          </div>
        </div>

        {/* Real-time Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100 text-center">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <span className="text-[10px] text-slate-400 font-bold uppercase">Total Class Strength</span>
            <div className="text-xl font-black text-slate-900">{total}</div>
          </div>
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
            <span className="text-[10px] text-emerald-700 font-bold uppercase">Present Students</span>
            <div className="text-xl font-black text-emerald-700">{presentCount}</div>
          </div>
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
            <span className="text-[10px] text-rose-700 font-bold uppercase">Absent Students</span>
            <div className="text-xl font-black text-rose-600">{absentCount}</div>
          </div>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <span className="text-[10px] text-amber-800 font-bold uppercase">Attendance %</span>
            <div className="text-xl font-black text-amber-700">{attendanceRate}%</div>
          </div>
        </div>
      </div>

      {/* Student List Register with Multi-Select Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Bulk Action Controls Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={handleSelectAllStudents}
              className="flex items-center gap-1.5 font-bold text-slate-700 hover:text-blue-700 transition"
            >
              {selectedStudentIds.length === students.length && students.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-blue-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>
                {selectedStudentIds.length > 0
                  ? `${selectedStudentIds.length} Selected`
                  : 'Select All'}
              </span>
            </button>
            <span className="text-slate-300">|</span>
            <span className="font-bold text-slate-800">
              {selectedClass} ({selectedSection}) • {selectedDate}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedStudentIds.length > 0 && (
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 px-1.5 uppercase">Mark Selected:</span>
                <button
                  type="button"
                  onClick={() => handleApplyToSelected('P')}
                  className="px-2 py-0.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold rounded text-[10px] transition"
                >
                  Present (P)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyToSelected('A')}
                  className="px-2 py-0.5 bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold rounded text-[10px] transition"
                >
                  Absent (A)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyToSelected('L')}
                  className="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold rounded text-[10px] transition"
                >
                  Leave (L)
                </button>
              </div>
            )}

            {/* Quick 1-click Whole Class Setters */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickMarkAll('P')}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition"
              >
                All Present
              </button>
              <button
                type="button"
                onClick={() => handleQuickMarkAll('A')}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs transition"
              >
                All Absent
              </button>
              <button
                type="button"
                onClick={() => handleQuickMarkAll('L')}
                className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg text-xs transition"
              >
                All Leave
              </button>
            </div>
          </div>
        </div>

        {/* Student Register Rows */}
        <div className="divide-y divide-slate-100">
          {students.length > 0 ? (
            students.map((student, idx) => {
              const currentStatus = attendanceRecords[student.id] || 'P';
              const isChecked = selectedStudentIds.includes(student.id);

              return (
                <div
                  key={student.id}
                  className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    isChecked ? 'bg-blue-50/50' : 'hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Multi-Select Checkbox */}
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleStudentSelect(student.id)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />

                    <span className="text-xs font-mono font-bold text-slate-400 w-6">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {student.photoUrl ? (
                      <img
                        src={student.photoUrl}
                        alt={student.fullName}
                        className="w-9 h-9 rounded-full object-cover border"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-900 font-bold flex items-center justify-center text-xs">
                        {student.fullName[0]?.toUpperCase() || 'S'}
                      </div>
                    )}

                    <div>
                      <div className="font-bold text-slate-900 text-xs">{student.fullName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Adm No: {student.admissionNo} • Father: {student.fatherName}
                      </div>
                    </div>
                  </div>

                  {/* Individual P / A / L Action Buttons */}
                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.id, 'P')}
                      className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition ${
                        currentStatus === 'P'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Present</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.id, 'A')}
                      className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition ${
                        currentStatus === 'A'
                          ? 'bg-rose-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Absent</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(student.id, 'L')}
                      className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition ${
                        currentStatus === 'L'
                          ? 'bg-amber-500 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Leave</span>
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-slate-400 text-xs">
              No students enrolled in {selectedClass} (Section {selectedSection}) yet.
            </div>
          )}
        </div>
      </div>

      {/* Bulk Attendance Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-violet-900 via-indigo-900 to-blue-950 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-amber-300" />
                <h3 className="font-bold text-sm">Bulk Attendance Automation</h3>
              </div>
              <button
                onClick={() => setIsBulkModalOpen(false)}
                className="text-blue-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteBulkAttendance} className="p-6 space-y-4 text-xs">
              {bulkModalError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{bulkModalError}</span>
                </div>
              )}

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Target Class:</span> {selectedClass} (Section {selectedSection}) • Total Strength: <span className="font-bold">{students.length} Students</span>
                </div>
              </div>

              {/* Preset Selector */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">
                  Select Bulk Operation Preset:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                      bulkPreset === 'all_present'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="preset"
                      checked={bulkPreset === 'all_present'}
                      onChange={() => setBulkPreset('all_present')}
                      className="mt-0.5 text-emerald-600"
                    />
                    <div>
                      <div className="font-bold text-xs">100% Full Attendance</div>
                      <div className="text-[10px] text-slate-500">Mark entire class Present</div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                      bulkPreset === 'all_leave'
                        ? 'border-amber-500 bg-amber-50 text-amber-950 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="preset"
                      checked={bulkPreset === 'all_leave'}
                      onChange={() => setBulkPreset('all_leave')}
                      className="mt-0.5 text-amber-600"
                    />
                    <div>
                      <div className="font-bold text-xs">Official Leave / Holiday</div>
                      <div className="text-[10px] text-slate-500">Excused sports meet or weather</div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                      bulkPreset === 'all_absent'
                        ? 'border-rose-500 bg-rose-50 text-rose-950 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="preset"
                      checked={bulkPreset === 'all_absent'}
                      onChange={() => setBulkPreset('all_absent')}
                      className="mt-0.5 text-rose-600"
                    />
                    <div>
                      <div className="font-bold text-xs">Class-wide Absence</div>
                      <div className="text-[10px] text-slate-500">Mark entire class Absent</div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                      bulkPreset === 'date_range'
                        ? 'border-violet-500 bg-violet-50 text-violet-950 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="preset"
                      checked={bulkPreset === 'date_range'}
                      onChange={() => setBulkPreset('date_range')}
                      className="mt-0.5 text-violet-600"
                    />
                    <div>
                      <div className="font-bold text-xs">Multi-Day Date Range</div>
                      <div className="text-[10px] text-slate-500">Mark consecutive days</div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Multi-Day Range Inputs */}
              {bulkPreset === 'date_range' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-violet-50/60 border border-violet-200 rounded-xl">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Start Date</label>
                    <input
                      type="date"
                      value={rangeStartDate}
                      onChange={(e) => setRangeStartDate(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">End Date</label>
                    <input
                      type="date"
                      value={rangeEndDate}
                      onChange={(e) => setRangeEndDate(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}

              {/* Reason / Official Note */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Official Session Note / Reason
                </label>
                <input
                  type="text"
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  placeholder="e.g. Begusarai Science Exhibition / Regular Class Day"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isApplyingBulk}
                  className="px-5 py-2 bg-violet-700 hover:bg-violet-800 text-white font-bold rounded-xl shadow-2xs flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>{isApplyingBulk ? 'Applying Bulk Attendance...' : 'Apply & Save to Cloud'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
