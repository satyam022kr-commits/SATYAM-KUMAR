import React, { useState, useEffect } from 'react';
import {
  User,
  ArrowLeft,
  Calendar,
  CreditCard,
  History,
  Award,
  FileText,
  Phone,
  MapPin,
  CheckCircle,
  Download,
  AlertCircle,
  Clock,
  Printer,
  ShieldCheck,
  Share2,
} from 'lucide-react';
import { Student, Payment, ExamResult, Examination } from '../types';
import {
  getStudentById,
  getPayments,
  getStudentAttendanceSummary,
  getExamResults,
  getExaminations,
  updateStudent,
} from '../services/db';
import { generateFeeReceiptPDF, generateReportCardPDF } from '../services/pdfService';
import { useAuth } from '../context/AuthContext';
import { ShareOptions } from '../services/shareService';
import { uploadStudentDocument, formatStorageError } from '../services/storageService';
import { StudentDocument } from '../types';

interface StudentDetailProps {
  studentId: string;
  onBack: () => void;
  onCollectFee: (student: Student) => void;
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const StudentDetail: React.FC<StudentDetailProps> = ({
  studentId,
  onBack,
  onCollectFee,
  onOpenShareModal,
}) => {
  const { isAdmin, userProfile } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendanceStats, setAttendanceStats] = useState<any>(null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'profile' | 'fees' | 'academic_history' | 'attendance' | 'results' | 'docs'>('profile');
  const [editingParentEmail, setEditingParentEmail] = useState(false);
  const [parentEmailInput, setParentEmailInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailSavedMsg, setEmailSavedMsg] = useState('');
  const [docTitleInput, setDocTitleInput] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docMsg, setDocMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadData();
  }, [studentId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const s = await getStudentById(studentId);
      setStudent(s);
      if (s) {
        const [pList, att, rList, eList] = await Promise.all([
          getPayments(studentId),
          getStudentAttendanceSummary(studentId),
          getExamResults(undefined, studentId),
          getExaminations(),
        ]);
        setPayments(pList);
        setAttendanceStats(att);
        setResults(rList);
        setExams(eList);
      }
    } catch (e) {
      console.warn('Error loading student profile:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 text-xs">
        Loading permanent student profile...
      </div>
    );
  }

  if (!student) {
    return (
      <div className="py-20 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Student Record Not Found</h3>
        <button
          onClick={onBack}
          className="px-4 py-2 bg-blue-700 text-white rounded-lg text-xs font-semibold"
        >
          Return to Directory
        </button>
      </div>
    );
  }

  const paidAmount = student.totalFeePaid || payments.reduce((acc, p) => acc + p.amount, 0);
  const pendingAmount = Math.max(0, student.annualFee - paidAmount);

  return (
    <div className="space-y-6">
      {/* Top Navigation & Profile Summary Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-slate-600 hover:text-blue-700 text-xs font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Directory</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full uppercase">
              Permanent Student Record
            </span>
            {isAdmin && (
              <button
                onClick={() => onCollectFee(student)}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-2xs transition"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Collect Fee</span>
              </button>
            )}
          </div>
        </div>

        {/* Hero Info */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.fullName}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-blue-600 shadow-sm"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-900 to-indigo-700 text-white font-black text-2xl flex items-center justify-center shadow-sm">
                {student.fullName[0]?.toUpperCase() || 'S'}
              </div>
            )}

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {student.fullName}
                </h1>
                <span className="text-xs bg-blue-100 text-blue-900 font-bold px-2.5 py-0.5 rounded-lg">
                  {student.currentClass} - {student.section || 'A'}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-mono mt-1 flex flex-wrap items-center gap-3">
                <span>Admission No: <strong className="text-slate-800">{student.admissionNo}</strong></span>
                <span>•</span>
                <span>Roll No: <strong className="text-slate-800">{student.rollNo || '01'}</strong></span>
                <span>•</span>
                <span>Admitted: {student.admissionDate}</span>
              </div>
              <div className="text-xs text-slate-600 mt-1 flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-blue-600" />
                <span>Parent: {student.fatherName} ({student.parentPhone})</span>
              </div>
            </div>
          </div>

          {/* Quick Ledger Snapshot */}
          <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-xs">
            <div>
              <div className="text-slate-500 text-[10px] uppercase font-bold">Annual Fee</div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">
                ₹ {student.annualFee.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="w-px h-8 bg-slate-200"></div>
            <div>
              <div className="text-emerald-700 text-[10px] uppercase font-bold">Total Paid</div>
              <div className="font-bold text-emerald-700 text-sm mt-0.5">
                ₹ {paidAmount.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="w-px h-8 bg-slate-200"></div>
            <div>
              <div className="text-rose-600 text-[10px] uppercase font-bold">Remaining Due</div>
              <div className="font-bold text-rose-600 text-sm mt-0.5">
                ₹ {pendingAmount.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pt-6 mt-6 border-t border-slate-100 text-xs">
          {[
            { id: 'profile', label: 'Personal & Family', icon: User },
            { id: 'fees', label: `Fee Ledger (${payments.length})`, icon: CreditCard },
            { id: 'academic_history', label: `Class History (${student.academicHistory?.length || 1})`, icon: History },
            { id: 'attendance', label: 'Attendance Record', icon: Calendar },
            { id: 'results', label: `Exams & Results (${results.length})`, icon: Award },
            { id: 'docs', label: `Documents (${student.documents?.length || 0})`, icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-blue-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Profile & Family Details */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm pb-2 border-b border-slate-100">
              Personal Information
            </h3>
            <div className="grid grid-cols-2 gap-3 text-slate-600">
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Full Name</span>
                <span className="font-bold text-slate-800 text-xs">{student.fullName}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Date of Birth</span>
                <span className="font-medium text-slate-800 text-xs">{student.dob}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Gender</span>
                <span className="font-medium text-slate-800 text-xs">{student.gender}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Current Class</span>
                <span className="font-bold text-blue-900 text-xs">{student.currentClass} (Sec {student.section || 'A'})</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Admission Date</span>
                <span className="font-medium text-slate-800 text-xs">{student.admissionDate}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Previous School</span>
                <span className="font-medium text-slate-800 text-xs">{student.previousSchool || 'Direct Entry'}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm pb-2 border-b border-slate-100">
              Parent &amp; Address Details
            </h3>
            <div className="grid grid-cols-2 gap-3 text-slate-600">
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Father's Name</span>
                <span className="font-bold text-slate-800 text-xs">{student.fatherName}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Mother's Name</span>
                <span className="font-bold text-slate-800 text-xs">{student.motherName}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Primary Contact</span>
                <span className="font-medium text-slate-800 text-xs">{student.parentPhone}</span>
              </div>
              <div>
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Alternate Contact</span>
                <span className="font-medium text-slate-800 text-xs">{student.alternatePhone || 'N/A'}</span>
              </div>
              <div className="col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-slate-400 text-[10px] uppercase font-semibold">
                    Parent Portal Google Email
                  </span>
                  {isAdmin && !editingParentEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        setParentEmailInput(student.parentEmail || '');
                        setEmailSavedMsg('');
                        setEditingParentEmail(true);
                      }}
                      className="text-[11px] font-bold text-blue-700 hover:underline"
                    >
                      {student.parentEmail ? 'Edit Email' : '+ Link Parent Email'}
                    </button>
                  )}
                </div>

                {editingParentEmail ? (
                  <div className="mt-1.5 flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={parentEmailInput}
                      onChange={(e) => setParentEmailInput(e.target.value)}
                      placeholder="parent.gmail@gmail.com"
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingEmail}
                        onClick={async () => {
                          setSavingEmail(true);
                          try {
                            const normalized = parentEmailInput.toLowerCase().trim();
                            await updateStudent(
                              student.id,
                              { parentEmail: normalized },
                              userProfile?.displayName || 'Admin'
                            );
                            setStudent({ ...student, parentEmail: normalized });
                            setEditingParentEmail(false);
                            setEmailSavedMsg('Saved! Parent can now log in with this Google email.');
                            setTimeout(() => setEmailSavedMsg(''), 3000);
                          } finally {
                            setSavingEmail(false);
                          }
                        }}
                        className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg text-[11px]"
                      >
                        {savingEmail ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingParentEmail(false)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className="font-medium text-blue-800 text-xs">
                    {student.parentEmail || 'Not linked yet (Admin can link on Admission or via Edit)'}
                  </span>
                )}
                {emailSavedMsg && (
                  <p className="text-[11px] font-semibold text-emerald-700 mt-1">{emailSavedMsg}</p>
                )}
              </div>
              <div className="col-span-2">
                <span className="block text-slate-400 text-[10px] uppercase font-semibold">Permanent Address</span>
                <span className="font-medium text-slate-800 text-xs">{student.address}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Fee Ledger & Printable Receipts */}
      {activeTab === 'fees' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Permanent Fee Payment Transactions</h3>
              <p className="text-xs text-slate-500">Every payment is immutable and verifiable with unique receipt numbers</p>
            </div>
            {isAdmin && (
              <button
                onClick={() => onCollectFee(student)}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>New Fee Payment</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Receipt No</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Fee Category</th>
                  <th className="px-4 py-2.5">Method & Ref</th>
                  <th className="px-4 py-2.5 text-right">Amount Paid</th>
                  <th className="px-4 py-2.5 text-right">Receipt PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.length > 0 ? (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-blue-900">{p.receiptNo}</td>
                      <td className="px-4 py-3 text-slate-600">{p.paidDate}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{p.feeType}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="font-semibold text-slate-800">{p.paymentMethod}</span>
                        {p.referenceNo && <span className="text-[10px] text-slate-400 block font-mono">{p.referenceNo}</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        ₹ {p.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5 ml-auto">
                          <button
                            onClick={() => generateFeeReceiptPDF(p, student)}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded-md text-[11px] flex items-center gap-1 transition"
                            title="Download Receipt PDF"
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                          <button
                            onClick={() => {
                              onOpenShareModal?.({
                                title: `Fee Receipt - ${student.fullName} (${p.receiptNo})`,
                                text: `🧾 *STEPPING STONE ACADEMY - Fee Receipt*\n\nStudent: ${student.fullName} (${student.currentClass})\nAdmission No: ${student.admissionNo}\nReceipt: ${p.receiptNo}\nAmount: ₹ ${p.amount.toLocaleString('en-IN')}\nDate: ${p.paidDate}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar`,
                                category: 'receipt',
                              });
                            }}
                            className="p-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-md transition"
                            title="Share Receipt"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      No fee payments recorded yet. Click "Collect Fee" to enter the initial payment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Permanent Class Promotion History */}
      {activeTab === 'academic_history' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-700" />
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Permanent Class Promotion & Academic Records</h3>
              <p className="text-xs text-slate-500">
                Never-lost trail of previous classes attended, annual fees, and progression remarks
              </p>
            </div>
          </div>

          <div className="relative border-l-2 border-blue-500 ml-4 pl-6 space-y-6 text-xs">
            {/* Current Active Class */}
            <div className="relative">
              <span className="absolute -left-[31px] top-0.5 w-4 h-4 rounded-full bg-blue-600 border-2 border-white"></span>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-blue-950 text-sm">
                    Current Class: {student.currentClass} (Sec {student.section || 'A'})
                  </h4>
                  <span className="bg-blue-200 text-blue-900 px-2 py-0.5 rounded text-[10px] font-bold">
                    Active Session 2026-2027
                  </span>
                </div>
                <div className="mt-2 text-slate-600 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>Annual Fee: <strong>₹ {student.annualFee.toLocaleString('en-IN')}</strong></div>
                  <div>Fee Paid: <strong>₹ {paidAmount.toLocaleString('en-IN')}</strong></div>
                  <div>Balance Dues: <strong className="text-rose-600">₹ {pendingAmount.toLocaleString('en-IN')}</strong></div>
                </div>
              </div>
            </div>

            {/* Past Classes History */}
            {student.academicHistory?.map((entry, idx) => (
              <div key={idx} className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4 h-4 rounded-full bg-slate-300 border-2 border-white"></span>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-800 text-sm">
                      Previous Class: {entry.class} (Sec {entry.section || 'A'})
                    </h4>
                    <span className="text-slate-500 text-[11px] font-mono">
                      Session: {entry.sessionYear}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1 italic">
                    Remarks: "{entry.remarks || 'Promoted to next class'}"
                  </p>
                  <div className="mt-2 text-slate-500 text-[11px] flex gap-4">
                    <span>Promoted on: {entry.promotedDate}</span>
                    <span>Annual Fee: ₹ {entry.annualFee}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Attendance Record */}
      {activeTab === 'attendance' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm">Daily Attendance & Regularity Profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="text-2xl font-black text-blue-900">{attendanceStats?.totalDays || 0}</div>
              <div className="text-xs text-blue-700 font-semibold mt-1">Total School Days</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <div className="text-2xl font-black text-emerald-700">{attendanceStats?.presentDays || 0}</div>
              <div className="text-xs text-emerald-800 font-semibold mt-1">Days Present</div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4">
              <div className="text-2xl font-black text-rose-600">{attendanceStats?.absentDays || 0}</div>
              <div className="text-xs text-rose-800 font-semibold mt-1">Days Absent</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="text-2xl font-black text-amber-700">{attendanceStats?.percentage ?? 100}%</div>
              <div className="text-xs text-amber-800 font-semibold mt-1">Attendance Rate</div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Examination Report Cards */}
      {activeTab === 'results' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm">Examinations & Official CBSE Report Cards</h3>
          {results.length > 0 ? (
            <div className="space-y-4">
              {results.map((res) => {
                const exam = exams.find((e) => e.id === res.examId) || {
                  examTitle: res.examTitle,
                  academicSession: '2026-2027',
                  subjects: Object.keys(res.marks || {}).map((m) => ({ name: m, maxMarks: 100, passMarks: 33 })),
                };

                return (
                  <div key={res.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{res.examTitle}</h4>
                      <div className="text-xs text-slate-600 mt-1 flex items-center gap-3">
                        <span>Total: <strong>{res.totalObtained} / {res.maxMarks}</strong></span>
                        <span>•</span>
                        <span>Percentage: <strong className="text-blue-700">{res.percentage.toFixed(1)}%</strong></span>
                        <span>•</span>
                        <span>Grade: <strong className="text-emerald-700">{res.grade}</strong></span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => generateReportCardPDF(exam as any, res, student)}
                        className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Report Card PDF</span>
                      </button>
                      <button
                        onClick={() => {
                          onOpenShareModal?.({
                            title: `Report Card - ${student.fullName} (${res.examTitle})`,
                            text: `🎓 *STEPPING STONE ACADEMY - Report Card*\n\nStudent: ${student.fullName} (${student.currentClass})\nAdmission No: ${student.admissionNo}\nExamination: ${res.examTitle}\nTotal Marks: ${res.totalObtained} / ${res.maxMarks}\nPercentage: ${res.percentage.toFixed(1)}%\nGrade: ${res.grade}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar\nFounder: Aryan Raj (Sonu)`,
                            category: 'report_card',
                          });
                        }}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
                        title="Share Report Card on WhatsApp or Phone"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic text-center py-8">
              No examination marks entered yet for this student.
            </p>
          )}
        </div>
      )}

      {/* Tab 6: Documents */}
      {activeTab === 'docs' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900 text-sm">Uploaded Identity &amp; Verification Documents</h3>
            <span className="text-[11px] text-slate-500">PDF, JPG, PNG, WebP (up to 10 MB via Firebase Storage)</span>
          </div>

          {docMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
                docMsg.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {docMsg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              ) : (
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
              )}
              <span>{docMsg.text}</span>
            </div>
          )}

          {isAdmin && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center gap-3 text-xs">
              <input
                type="text"
                value={docTitleInput}
                onChange={(e) => setDocTitleInput(e.target.value)}
                placeholder="Document title (e.g. Birth Certificate, Aadhaar PDF)"
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <label
                className={`px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white font-bold rounded-lg text-center cursor-pointer transition shrink-0 ${
                  uploadingDoc ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <span>{uploadingDoc ? 'Uploading PDF...' : 'Upload PDF / Image'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || !student) return;
                    setDocMsg(null);
                    setUploadingDoc(true);
                    try {
                      const uploaded = await uploadStudentDocument(student.admissionNo || student.id, file);
                      const newDoc: StudentDocument = {
                        id: 'doc_' + Date.now(),
                        title: docTitleInput.trim() || file.name,
                        type: file.type,
                        url: uploaded.url,
                        storagePath: uploaded.storagePath,
                        uploadDate: new Date().toISOString().split('T')[0],
                      };
                      const nextDocs = [...(student.documents || []), newDoc];
                      await updateStudent(
                        student.id,
                        { documents: nextDocs },
                        userProfile?.displayName || 'Admin'
                      );
                      setStudent({ ...student, documents: nextDocs });
                      setDocTitleInput('');
                      setDocMsg({ type: 'success', text: `Uploaded "${newDoc.title}" securely to Firebase Storage.` });
                    } catch (err: any) {
                      setDocMsg({ type: 'error', text: formatStorageError(err) });
                    } finally {
                      setUploadingDoc(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          )}

          {student.documents?.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {student.documents.map((doc) => (
                <div key={doc.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{doc.title}</div>
                      <div className="text-[10px] text-slate-400">Uploaded: {doc.uploadDate}</div>
                    </div>
                  </div>
                  {(doc.url || doc.dataUrl) && (
                    <a
                      href={doc.url || doc.dataUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={doc.title}
                      className="text-xs text-blue-600 hover:underline font-semibold shrink-0"
                    >
                      View / Download
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic text-center py-8">
              No verification documents currently attached to this student record.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
