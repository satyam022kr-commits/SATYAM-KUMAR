import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Search,
  Download,
  AlertCircle,
  CheckCircle,
  FileText,
  Calendar,
  Filter,
  Receipt,
  Printer,
  X,
  Phone,
  Send,
  Sliders,
  Share2,
} from 'lucide-react';
import { Student, Payment, PaymentMethod, SchoolClass, SCHOOL_CLASSES, SystemConfig } from '../types';
import { getStudents, getPayments, recordPayment, getSystemConfig, updateSystemConfig } from '../services/db';
import { generateFeeReceiptPDF } from '../services/pdfService';
import { exportFeeCollectionsToExcel, exportPendingFeesToExcel } from '../services/excelService';
import { useAuth } from '../context/AuthContext';
import { ShareOptions } from '../services/shareService';

interface FeeManagementProps {
  preselectedStudent?: Student | null;
  onClearPreselected?: () => void;
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const FeeManagement: React.FC<FeeManagementProps> = ({
  preselectedStudent,
  onClearPreselected,
  onOpenShareModal,
}) => {
  const { userProfile, isAdmin } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig | null>(null);
  const [loading, setLoading] = useState(true);

  // Active view: 'transactions' | 'pending' | 'structure'
  const [activeTab, setActiveTab] = useState<'transactions' | 'pending' | 'structure'>('transactions');

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');

  // Record Payment Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [amount, setAmount] = useState<number>(2000);
  const [feeType, setFeeType] = useState<Payment['feeType']>('Monthly Tuition');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [referenceNo, setReferenceNo] = useState('');
  const [paidDate, setPaidDate] = useState(new Date().toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalSuccessMsg, setModalSuccessMsg] = useState('');
  const [modalErrorMsg, setModalErrorMsg] = useState('');
  const [toastBanner, setToastBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Class Fee Structure Editor State
  const [editingClass, setEditingClass] = useState<SchoolClass>('Class 1');
  const [admissionFeeInput, setAdmissionFeeInput] = useState<number>(3000);
  const [monthlyTuitionInput, setMonthlyTuitionInput] = useState<number>(1100);
  const [annualChargesInput, setAnnualChargesInput] = useState<number>(2000);
  const [structureSaved, setStructureSaved] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (preselectedStudent) {
      setSelectedStudentId(preselectedStudent.id);
      setIsModalOpen(true);
    }
  }, [preselectedStudent]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sList, pList, cfg] = await Promise.all([
        getStudents(),
        getPayments(),
        getSystemConfig(),
      ]);
      setStudents(sList);
      setPayments(pList);
      setSystemConfig(cfg);
    } catch (e) {
      console.warn('Error loading fee data:', e);
    } finally {
      setLoading(false);
    }
  };

  const showFeeToast = (type: 'success' | 'error', text: string) => {
    setToastBanner({ type, text });
    setTimeout(() => setToastBanner(null), 4000);
  };

  const handleOpenPaymentModal = (student?: Student) => {
    if (student) {
      setSelectedStudentId(student.id);
      const balance = Math.max(0, student.annualFee - (student.totalFeePaid || 0));
      setAmount(balance > 0 ? Math.min(balance, 3000) : 1000);
    } else if (students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
    setModalSuccessMsg('');
    setModalErrorMsg('');
    setIsModalOpen(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent double submit race condition

    setModalErrorMsg('');
    const student = students.find((s) => s.id === selectedStudentId);
    if (!student) {
      setModalErrorMsg('Please select a student before recording payment.');
      return;
    }
    if (amount <= 0) {
      setModalErrorMsg('Payment amount must be greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      const paymentPayload = {
        studentId: student.id,
        studentName: student.fullName,
        admissionNo: student.admissionNo,
        class: student.currentClass,
        parentEmail: student.parentEmail || '',
        parentPhoneE164: student.parentPhoneE164 || (student.parentPhone ? `+91${student.parentPhone.replace(/\D/g, '').slice(-10)}` : ''),
        amount: Number(amount),
        feeType,
        paymentMethod,
        referenceNo: referenceNo.trim() || undefined,
        paidDate,
        collectedBy: userProfile?.displayName || 'Aryan Raj (Sonu)',
        remarks: remarks.trim() || undefined,
      };

      const recorded = await recordPayment(
        paymentPayload,
        userProfile?.displayName || 'Admin Accounts'
      );

      // Auto-trigger PDF Receipt download
      generateFeeReceiptPDF(recorded, student);

      setModalSuccessMsg(`Fee Receipt ${recorded.receiptNo} recorded! PDF receipt downloaded.`);
      showFeeToast('success', `Receipt ${recorded.receiptNo} recorded for ${student.fullName}.`);
      setTimeout(() => {
        setIsModalOpen(false);
        setModalSuccessMsg('');
        setModalErrorMsg('');
        if (onClearPreselected) onClearPreselected();
      }, 1800);

      await loadData();
    } catch (err: any) {
      setModalErrorMsg('Payment recording failed: ' + (err?.message || 'Permission or network error.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveClassFeeStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!systemConfig) return;

    const updated = {
      ...systemConfig.feeStructure,
      [editingClass]: {
        admissionFee: Number(admissionFeeInput),
        monthlyTuition: Number(monthlyTuitionInput),
        annualCharges: Number(annualChargesInput),
        examFee: 700,
      },
    };

    try {
      await updateSystemConfig({ feeStructure: updated });
      setSystemConfig({ ...systemConfig, feeStructure: updated });
      setStructureSaved(true);
      showFeeToast('success', `Saved fee structure for ${editingClass}.`);
      setTimeout(() => setStructureSaved(false), 2000);
    } catch (e: any) {
      showFeeToast('error', 'Error updating fee structure: ' + (e?.message || 'Permission error.'));
    }
  };

  // Calculations
  const totalCollections = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalAnnualFees = students.reduce((acc, s) => acc + (s.annualFee || 0), 0);
  const totalPendingDues = Math.max(0, totalAnnualFees - totalCollections);

  // Filtered lists
  const filteredPayments = payments.filter((p) => {
    const matchesSearch =
      p.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.receiptNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.admissionNo.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesClass = classFilter === 'all' || p.class === classFilter;
    return matchesSearch && matchesClass;
  });

  const pendingStudents = students
    .filter((s) => {
      const paid = s.totalFeePaid || 0;
      const pending = Math.max(0, s.annualFee - paid);
      const matchesSearch =
        s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.parentPhone.includes(searchQuery);
      const matchesClass = classFilter === 'all' || s.currentClass === classFilter;
      return pending > 0 && matchesSearch && matchesClass;
    })
    .sort((a, b) => {
      const pendingA = a.annualFee - (a.totalFeePaid || 0);
      const pendingB = b.annualFee - (b.totalFeePaid || 0);
      return pendingB - pendingA;
    });

  const selectedStudentForPayment = students.find((s) => s.id === selectedStudentId);

  return (
    <div className="space-y-6">
      {toastBanner && (
        <div
          className={`fixed top-20 right-6 z-50 px-4 py-2.5 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 ${
            toastBanner.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-blue-950 text-white border-blue-800'
          }`}
        >
          {toastBanner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastBanner.text}</span>
        </div>
      )}

      {/* Top Banner & KPI Summary */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <span>School Fee Management & Ledger</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Stepping Stone Academy • Permanent transaction receipts, pending dues, and class fee setup
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => exportFeeCollectionsToExcel(payments)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Collections</span>
            </button>
            {isAdmin && (
              <button
                onClick={() => handleOpenPaymentModal()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Record Fee Payment</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100">
          <div className="bg-emerald-50/70 border border-emerald-200/60 rounded-xl p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Total Fees Collected
            </span>
            <div className="text-2xl font-black text-emerald-700 mt-1">
              ₹ {totalCollections.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-emerald-600 mt-0.5">
              Across {payments.length} verified transactions
            </div>
          </div>

          <div className="bg-rose-50/70 border border-rose-200/60 rounded-xl p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
              Total Pending Dues
            </span>
            <div className="text-2xl font-black text-rose-600 mt-1">
              ₹ {totalPendingDues.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-rose-600 mt-0.5">
              {pendingStudents.length} students with balance
            </div>
          </div>

          <div className="bg-blue-50/70 border border-blue-200/60 rounded-xl p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800">
              Academic Session 2026-2027
            </span>
            <div className="text-2xl font-black text-blue-900 mt-1">
              ₹ {totalAnnualFees.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-blue-600 mt-0.5">
              Total expected annual budget
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 pt-6 mt-6 border-t border-slate-100 text-xs">
          <button
            onClick={() => setActiveTab('transactions')}
            className={`px-4 py-2 rounded-xl font-bold transition flex items-center gap-2 ${
              activeTab === 'transactions'
                ? 'bg-blue-700 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Transaction Ledger ({payments.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 rounded-xl font-bold transition flex items-center gap-2 ${
              activeTab === 'pending'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <AlertCircle className="w-4 h-4" />
            <span>Pending Fees ({pendingStudents.length})</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => setActiveTab('structure')}
              className={`px-4 py-2 rounded-xl font-bold transition flex items-center gap-2 ${
                activeTab === 'structure'
                  ? 'bg-blue-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Class-wise Fee Structure</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Transaction Ledger */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {/* Filters */}
          <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name, receipt number, or admission no..."
                className="w-full pl-9 pr-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium outline-none"
            >
              <option value="all">All Classes</option>
              {SCHOOL_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="px-4 py-3">Receipt No</th>
                  <th className="px-4 py-3">Paid Date</th>
                  <th className="px-4 py-3">Student Name & Adm No</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Fee Type</th>
                  <th className="px-4 py-3">Method & Ref</th>
                  <th className="px-4 py-3 text-right">Amount (INR)</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.length > 0 ? (
                  filteredPayments.map((p) => {
                    const st = students.find((s) => s.id === p.studentId);
                    return (
                      <tr key={p.id} className="hover:bg-blue-50/30 transition">
                        <td className="px-4 py-3 font-mono font-bold text-blue-900">
                          {p.receiptNo}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{p.paidDate}</td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{p.studentName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{p.admissionNo}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                            {p.class}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-medium">{p.feeType}</td>
                        <td className="px-4 py-3 text-slate-600">
                          <span className="font-semibold text-slate-900">{p.paymentMethod}</span>
                          {p.referenceNo && (
                            <span className="block text-[10px] font-mono text-slate-400">
                              {p.referenceNo}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-emerald-700 text-sm">
                          ₹ {p.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5 ml-auto">
                            <button
                              onClick={() => generateFeeReceiptPDF(p, st)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-md font-semibold text-[11px] flex items-center gap-1 transition"
                              title="Download Official Receipt PDF"
                            >
                              <Download className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                            <button
                              onClick={() => {
                                onOpenShareModal?.({
                                  title: `Fee Receipt - ${p.studentName} (${p.receiptNo})`,
                                  text: `🧾 *STEPPING STONE ACADEMY - Fee Payment Receipt*\n\nStudent: ${p.studentName} (${p.class})\nAdmission No: ${p.admissionNo}\nReceipt No: ${p.receiptNo}\nAmount Paid: ₹ ${p.amount.toLocaleString('en-IN')}\nPayment Mode: ${p.paymentMethod}\nDate: ${p.paidDate}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar\nFounder: Aryan Raj (Sonu)`,
                                  category: 'receipt',
                                });
                              }}
                              className="p-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-md transition"
                              title="Share Receipt via WhatsApp or Phone"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400">
                      No fee payment records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Pending Fees */}
      {activeTab === 'pending' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pending fee students..."
                className="w-full pl-9 pr-3.5 py-2 border border-slate-300 rounded-xl outline-none"
              />
            </div>
            <button
              onClick={() => exportPendingFeesToExcel(students)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Pending List to Excel</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="px-4 py-3">Student Name & Adm No</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Parent & Phone</th>
                  <th className="px-4 py-3 text-right">Annual Fee</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Pending Due</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingStudents.length > 0 ? (
                  pendingStudents.map((st) => {
                    const paid = st.totalFeePaid || 0;
                    const due = Math.max(0, st.annualFee - paid);
                    return (
                      <tr key={st.id} className="hover:bg-rose-50/30 transition">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{st.fullName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{st.admissionNo}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                            {st.currentClass}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">{st.fatherName}</div>
                          <div className="text-[10px] text-slate-500">{st.parentPhone}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-700">
                          ₹ {st.annualFee.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          ₹ {paid.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-rose-600 text-sm">
                          ₹ {due.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <a
                              href={`https://wa.me/91${st.parentPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                                `Dear Parent, This is a gentle reminder from STEPPING STONE ACADEMY, Begusarai. The pending fee balance for ${st.fullName} (${st.currentClass}) is Rs. ${due}. Please clear the dues at your earliest convenience. Founder: Aryan Raj (Sonu)`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-md text-[11px] flex items-center gap-1 transition"
                              title="Send WhatsApp Reminder"
                            >
                              <Send className="w-3 h-3" />
                              <span>Reminder</span>
                            </a>
                            <button
                              onClick={() => handleOpenPaymentModal(st)}
                              className="px-3 py-1 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-md text-[11px] transition"
                            >
                              Collect Fee
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-400">
                      No pending fee dues. All students are currently up to date!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Class Fee Structure Editor */}
      {activeTab === 'structure' && systemConfig && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Class-wise Default Fee Structure Setup
              </h3>
              <p className="text-xs text-slate-500">
                Configure admission fees and monthly tuition for Play Group through Class 8
              </p>
            </div>
            {structureSaved && (
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                Updated Fee Structure Saved!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveClassFeeStructure} className="space-y-4 text-xs max-w-xl">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Select Class to Configure</label>
              <select
                value={editingClass}
                onChange={(e) => {
                  const cls = e.target.value as SchoolClass;
                  setEditingClass(cls);
                  const f = systemConfig.feeStructure[cls];
                  if (f) {
                    setAdmissionFeeInput(f.admissionFee);
                    setMonthlyTuitionInput(f.monthlyTuition);
                    setAnnualChargesInput(f.annualCharges);
                  }
                }}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-bold text-blue-900 text-xs"
              >
                {SCHOOL_CLASSES.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Admission Fee (INR)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={admissionFeeInput}
                  onChange={(e) => setAdmissionFeeInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Monthly Tuition (INR)</label>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={monthlyTuitionInput}
                  onChange={(e) => setMonthlyTuitionInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Annual Charges (INR)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={annualChargesInput}
                  onChange={(e) => setAnnualChargesInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl text-xs shadow-2xs"
              >
                Save {editingClass} Fee Structure
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Fee Payment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-amber-300" />
                <h3 className="font-bold text-sm">Record Fee Payment (Auto Receipt)</h3>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4 text-xs">
              {modalErrorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{modalErrorMsg}</span>
                </div>
              )}
              {modalSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{modalSuccessMsg}</span>
                </div>
              )}

              {/* Select Student */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Select Student <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-semibold text-slate-900 outline-none"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.currentClass} - Adm: {st.admissionNo})
                    </option>
                  ))}
                </select>
              </div>

              {/* Student Ledger Quick Box */}
              {selectedStudentForPayment && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-slate-600">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Annual Fee</span>
                    <strong className="text-slate-900">₹ {selectedStudentForPayment.annualFee}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Already Paid</span>
                    <strong className="text-emerald-700">₹ {selectedStudentForPayment.totalFeePaid || 0}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Remaining Due</span>
                    <strong className="text-rose-600">
                      ₹ {Math.max(0, selectedStudentForPayment.annualFee - (selectedStudentForPayment.totalFeePaid || 0))}
                    </strong>
                  </div>
                </div>
              )}

              {/* Payment Fields */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Amount to Pay (INR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="50"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Fee Category</label>
                  <select
                    value={feeType}
                    onChange={(e) => setFeeType(e.target.value as any)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-medium outline-none"
                  >
                    <option value="Monthly Tuition">Monthly Tuition</option>
                    <option value="Admission Fee">Admission Fee</option>
                    <option value="Quarterly Fee">Quarterly Fee</option>
                    <option value="Annual Fee">Annual Fee</option>
                    <option value="Examination Fee">Examination Fee</option>
                    <option value="Transport">Transport</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-medium outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT / IMPS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Payment Date</label>
                  <input
                    type="date"
                    required
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-medium outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Reference / Transaction No. / Cheque No.
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="e.g. UPI Ref / UTR / Cheque # 104829"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Remarks / Note</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Received by Sonu Sir at school counter"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-2xs flex items-center gap-2"
                >
                  <Receipt className="w-4 h-4" />
                  <span>{isSubmitting ? 'Recording...' : 'Generate & Download Receipt'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
