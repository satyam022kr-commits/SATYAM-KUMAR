import React, { useState, useEffect } from 'react';
import {
  Users,
  CreditCard,
  Award,
  Bell,
  Download,
  Share2,
} from 'lucide-react';
import { Student, Payment, ExamResult, Examination, Notice } from '../types';
import {
  getPayments,
  getStudentAttendanceSummary,
  getExamResults,
  getExaminations,
  getNotices,
} from '../services/db';
import { generateFeeReceiptPDF, generateReportCardPDF } from '../services/pdfService';
import { useAuth } from '../context/AuthContext';
import { ShareOptions } from '../services/shareService';

interface ParentPortalProps {
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const ParentPortal: React.FC<ParentPortalProps> = ({ onOpenShareModal }) => {
  const { userProfile, linkedStudents } = useAuth();
  const [children, setChildren] = useState<Student[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendance, setAttendance] = useState<any>(null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadParentData();
  }, [linkedStudents]);

  const loadParentData = async () => {
    setLoading(true);
    try {
      // Strictly display only genuinely linked children — never expose other students
      const childList = linkedStudents;
      setChildren(childList);

      if (childList.length > 0) {
        const firstId = childList[0].id;
        setSelectedChildId(firstId);
        await loadChildDetails(firstId);
      } else {
        setSelectedChildId('');
        setPayments([]);
        setAttendance(null);
        setResults([]);
      }

      const nList = await getNotices();
      setNotices(nList.filter((n) => n.targetAudience === 'all' || n.targetAudience === 'parents'));
    } catch (e) {
      console.warn('Error loading parent portal:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadChildDetails = async (childId: string) => {
    try {
      const [pList, att, rList, eList] = await Promise.all([
        getPayments(childId),
        getStudentAttendanceSummary(childId),
        getExamResults(undefined, childId),
        getExaminations(),
      ]);
      setPayments(pList);
      setAttendance(att);
      setResults(rList);
      setExams(eList);
    } catch (e) {
      console.warn('Error loading child details:', e);
    }
  };

  const handleSelectChild = async (id: string) => {
    setSelectedChildId(id);
    await loadChildDetails(id);
  };

  const selectedChild = children.find((c) => c.id === selectedChildId);

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 text-xs">
        Loading Stepping Stone Academy Parent Portal...
      </div>
    );
  }

  if (!selectedChild) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3 max-w-xl mx-auto">
        <Users className="w-12 h-12 text-blue-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-800">No Child Records Linked</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Your signed-in Google account (<strong className="text-slate-900">{userProfile?.email}</strong>) is not yet linked to a student admission profile.
        </p>
        <p className="text-xs text-slate-500">
          Please contact Stepping Stone Academy office at Hemra Chauk, Begusarai with your email address and registered mobile number to link your child&apos;s record.
        </p>
      </div>
    );
  }

  const paid = selectedChild.totalFeePaid || payments.reduce((acc, p) => acc + p.amount, 0);
  const due = Math.max(0, selectedChild.annualFee - paid);

  return (
    <div className="space-y-6">
      {/* Welcome & Child Switcher Bar */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-emerald-400 text-slate-950 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
                Parent Portal
              </span>
              <span className="text-blue-200 text-xs">Stepping Stone Academy • Begusarai</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold">
              Welcome, {userProfile?.displayName || selectedChild.fatherName}
            </h1>
            <p className="text-xs text-blue-200 mt-0.5">
              Secure parent access. You are viewing records strictly for your linked children.
            </p>
          </div>

          {/* Child Selector Tabs */}
          {children.length > 1 && (
            <div className="flex items-center gap-2 bg-white/10 p-1.5 rounded-xl border border-white/20">
              <span className="text-xs font-semibold px-2 text-blue-200">Select Child:</span>
              {children.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleSelectChild(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    selectedChildId === c.id
                      ? 'bg-amber-400 text-blue-950 shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  {c.fullName} ({c.currentClass})
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Child Profile Snapshot */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            {selectedChild.photoUrl ? (
              <img
                src={selectedChild.photoUrl}
                alt={selectedChild.fullName}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-blue-600 shadow-sm"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-blue-100 text-blue-900 font-black text-2xl flex items-center justify-center">
                {selectedChild.fullName[0]?.toUpperCase() || 'S'}
              </div>
            )}
            <div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h2 className="text-lg font-bold text-slate-900">{selectedChild.fullName}</h2>
                <span className="text-xs bg-blue-100 text-blue-900 font-bold px-2.5 py-0.5 rounded-md">
                  {selectedChild.currentClass} - {selectedChild.section || 'A'}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-mono mt-1">
                Admission No: <strong className="text-slate-800">{selectedChild.admissionNo}</strong> • Roll No: {selectedChild.rollNo || '01'}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Father: {selectedChild.fatherName} • Mother: {selectedChild.motherName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="flex-1 sm:flex-none p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
              <span className="text-[10px] text-emerald-700 font-bold uppercase">Attendance</span>
              <div className="text-xl font-black text-emerald-800 mt-0.5">{attendance?.percentage ?? 100}%</div>
            </div>
            <div className="flex-1 sm:flex-none p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-center">
              <span className="text-[10px] text-blue-700 font-bold uppercase">Fees Cleared</span>
              <div className="text-xl font-black text-blue-900 mt-0.5">₹ {paid.toLocaleString('en-IN')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Fee Statement & Examination Report Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fee Payment History */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>Fee Details &amp; Payment Receipts</span>
            </h3>
            {due > 0 ? (
              <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg">
                Due: ₹ {due.toLocaleString('en-IN')}
              </span>
            ) : (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                All Cleared
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {payments.length > 0 ? (
              payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-800">{p.feeType}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Receipt: {p.receiptNo} • {p.paidDate} ({p.paymentMethod})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-emerald-700 mr-1">₹ {p.amount.toLocaleString('en-IN')}</span>
                    <button
                      onClick={() => generateFeeReceiptPDF(p, selectedChild)}
                      className="p-1.5 text-blue-700 hover:bg-blue-100 rounded-lg transition"
                      title="Download Official PDF Receipt"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        onOpenShareModal?.({
                          title: `Fee Receipt - ${selectedChild.fullName} (${p.receiptNo})`,
                          text: `🧾 *STEPPING STONE ACADEMY - Fee Receipt*\n\nStudent: ${selectedChild.fullName} (${selectedChild.currentClass})\nAdmission No: ${selectedChild.admissionNo}\nReceipt: ${p.receiptNo}\nAmount Paid: ₹ ${p.amount.toLocaleString('en-IN')}\nMode: ${p.paymentMethod}\nDate: ${p.paidDate}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar`,
                          category: 'receipt',
                        })
                      }
                      className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded-lg transition"
                      title="Share Fee Receipt"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center italic">
                No fee payment receipts found for this session.
              </p>
            )}
          </div>
        </div>

        {/* Examination Results */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Examination Results &amp; Report Cards</span>
            </h3>
            <span className="text-xs font-semibold text-slate-500">Official CBSE Format</span>
          </div>

          <div className="space-y-2.5">
            {results.length > 0 ? (
              results.map((res) => {
                const exam = exams.find((e) => e.id === res.examId) || {
                  examTitle: res.examTitle,
                  academicSession: '2026-2027',
                  subjects: Object.keys(res.marks || {}).map((m) => ({ name: m, maxMarks: 100, passMarks: 33 })),
                };

                return (
                  <div
                    key={res.id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{res.examTitle}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Total: <strong>{res.totalObtained} / {res.maxMarks}</strong> • Percentage: <strong className="text-blue-700">{res.percentage.toFixed(1)}%</strong> • Grade: <strong className="text-emerald-700">{res.grade}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => generateReportCardPDF(exam as any, res, selectedChild)}
                        className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                      <button
                        onClick={() =>
                          onOpenShareModal?.({
                            title: `Report Card - ${selectedChild.fullName} (${res.examTitle})`,
                            text: `🎓 *STEPPING STONE ACADEMY - Report Card*\n\nStudent: ${selectedChild.fullName} (${selectedChild.currentClass})\nAdmission No: ${selectedChild.admissionNo}\nExam: ${res.examTitle}\nMarks: ${res.totalObtained} / ${res.maxMarks} (${res.percentage.toFixed(1)}%)\nGrade: ${res.grade}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar`,
                            category: 'report_card',
                          })
                        }
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 transition"
                        title="Share Report Card"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center italic">
                Examination results have not been declared yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* School Notices for Parents */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 pb-3 border-b border-slate-100">
          <Bell className="w-4 h-4 text-amber-500" />
          <span>School Circulars &amp; Announcements</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notices.map((n) => (
            <div key={n.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900">{n.title}</h4>
                <span className="text-[10px] text-slate-400 font-mono">{n.publishedDate}</span>
              </div>
              <p className="text-slate-600 leading-relaxed">{n.content}</p>
              <div className="text-[10px] text-blue-700 font-semibold pt-1">
                Issued by: {n.author}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
