import React, { useState, useEffect, useRef } from 'react';
import {
  FileSpreadsheet,
  Download,
  Database,
  Upload,
  Shield,
  Clock,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  Users,
  CreditCard,
  Cloud,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { Student, Payment, AuditLog, CloudBackupRecord } from '../types';
import {
  getStudents,
  getPayments,
  getAuditLogs,
  exportAllDataAsJSON,
  createCloudBackupSnapshot,
  getCloudBackups,
  ensureDailyAutoBackup,
  restoreFromBackupJSON,
} from '../services/db';
import {
  exportStudentsToExcel,
  exportFeeCollectionsToExcel,
  exportPendingFeesToExcel,
} from '../services/excelService';
import { useAuth } from '../context/AuthContext';

export const ReportsAndBackup: React.FC = () => {
  const { userProfile, isAdmin } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [lastBackupTs, setLastBackupTs] = useState<string | null>(() =>
    localStorage.getItem('ssa_last_backup_ts')
  );

  // Pending JSON restore confirmation (either from uploaded file or cloud snapshot)
  const [pendingRestore, setPendingRestore] = useState<{
    sourceLabel: string;
    jsonString: string;
    counts: {
      students: number;
      teachers: number;
      exams: number;
      results: number;
      notices: number;
    };
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadAll();
  }, []);

  const showBanner = (type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 5000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        await ensureDailyAutoBackup(userProfile?.displayName || 'System Auto Backup');
      }
      const [sList, pList, logs, backups] = await Promise.all([
        getStudents(),
        getPayments(),
        getAuditLogs(),
        getCloudBackups(),
      ]);
      setStudents(sList);
      setPayments(pList);
      setAuditLogs(logs);
      setCloudBackups(backups);
      if (backups.length > 0) {
        setLastBackupTs(backups[0].createdAt);
      } else {
        setLastBackupTs(localStorage.getItem('ssa_last_backup_ts'));
      }
    } catch (e) {
      console.warn('Error loading reports:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadJsonBackup = async () => {
    try {
      const jsonStr = await exportAllDataAsJSON();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `Stepping_Stone_Academy_Backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showBanner('success', 'Complete database backup JSON downloaded successfully! Keep this file in secure offline storage.');
    } catch (e: any) {
      showBanner('error', 'Backup generation failed: ' + (e?.message || 'Permission or network error.'));
    }
  };

  const handleCreateCloudSnapshot = async () => {
    if (!isAdmin) return;
    setCreatingSnapshot(true);
    try {
      const created = await createCloudBackupSnapshot(
        userProfile?.displayName || 'Admin Snapshot',
        'manual'
      );
      setLastBackupTs(created.createdAt);
      showBanner(
        'success',
        `Cloud snapshot saved! (${created.summary.studentsCount} students, ${created.summary.paymentsCount} receipts archived securely in Firestore.)`
      );
      await loadAll();
    } catch (e: any) {
      showBanner('error', 'Could not save cloud snapshot: ' + (e?.message || 'Permission or size limit error.'));
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const handleDownloadSnapshotJSON = (snap: CloudBackupRecord) => {
    try {
      const blob = new Blob([snap.payloadJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = snap.createdAt.split('T')[0];
      a.href = url;
      a.download = `SSA_CloudSnapshot_${dateStr}_${snap.id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showBanner('success', `Downloaded cloud snapshot from ${new Date(snap.createdAt).toLocaleString()}.`);
    } catch (e: any) {
      showBanner('error', 'Failed to download snapshot JSON.');
    }
  };

  const prepareRestoreConfirmation = (jsonString: string, sourceLabel: string) => {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || parsed.school !== 'STEPPING STONE ACADEMY' || !parsed.data) {
        showBanner('error', 'Invalid backup file format. Please choose a valid STEPPING STONE ACADEMY JSON archive.');
        return;
      }
      setPendingRestore({
        sourceLabel,
        jsonString,
        counts: {
          students: Array.isArray(parsed.data.students) ? parsed.data.students.length : 0,
          teachers: Array.isArray(parsed.data.teachers) ? parsed.data.teachers.length : 0,
          exams: Array.isArray(parsed.data.examinations) ? parsed.data.examinations.length : 0,
          results: Array.isArray(parsed.data.results) ? parsed.data.results.length : 0,
          notices: Array.isArray(parsed.data.notices) ? parsed.data.notices.length : 0,
        },
      });
    } catch {
      showBanner('error', 'Could not parse backup JSON. Please ensure the file is not corrupted.');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      prepareRestoreConfirmation(text, `Uploaded file: ${file.name}`);
    } catch {
      showBanner('error', 'Unable to read selected backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || !isAdmin) return;
    setRestoring(true);
    try {
      const stats = await restoreFromBackupJSON(
        pendingRestore.jsonString,
        userProfile?.displayName || 'Admin Restore'
      );
      setPendingRestore(null);
      showBanner(
        'success',
        `Restore complete: merged ${stats.studentsRestored} students, ${stats.teachersRestored} teachers, ${stats.examsRestored} exams, ${stats.resultsRestored} results, and ${stats.noticesRestored} notices without deleting existing fee receipts.`
      );
      await loadAll();
    } catch (e: any) {
      showBanner('error', 'Restore failed: ' + (e?.message || 'Permission or data error.'));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-teal-600" />
            <span>Reports, Data Exports &amp; Cloud Backup Recovery</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Stepping Stone Academy • Excel spreadsheets, daily automatic Firestore cloud snapshots, JSON recovery &amp; audit trails
          </p>
        </div>

        <button
          onClick={loadAll}
          disabled={loading}
          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 self-start sm:self-auto transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Inline Status Banner */}
      {statusBanner && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-2.5 font-semibold ${
            statusBanner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {statusBanner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Excel Export Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Student Directory Excel */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4">
          <div>
            <div className="p-3 bg-blue-50 text-blue-700 rounded-xl w-fit mb-3">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Student Directory Report</h3>
            <p className="text-xs text-slate-500 mt-1">
              Complete student census with admission numbers, parent mobile contacts, DOB, address, and current fees.
            </p>
          </div>
          <button
            onClick={() => exportStudentsToExcel(students)}
            className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Download Students Excel (.xlsx)</span>
          </button>
        </div>

        {/* Fee Collections Excel */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4">
          <div>
            <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl w-fit mb-3">
              <CreditCard className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Fee Collection Ledger</h3>
            <p className="text-xs text-slate-500 mt-1">
              Itemized record of every transaction receipt, payment mode (Cash/UPI/Bank/Cheque), dates, and amounts.
            </p>
          </div>
          <button
            onClick={() => exportFeeCollectionsToExcel(payments)}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Download Collections Excel (.xlsx)</span>
          </button>
        </div>

        {/* Pending Dues Excel */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4">
          <div>
            <div className="p-3 bg-rose-50 text-rose-700 rounded-xl w-fit mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Pending Fees Report</h3>
            <p className="text-xs text-slate-500 mt-1">
              Targeted list of students with remaining fee dues, sorted by highest balance with parent mobile numbers.
            </p>
          </div>
          <button
            onClick={() => exportPendingFeesToExcel(students)}
            className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Download Pending Dues (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Cloud Backup & Disaster Recovery Facility */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-2xl p-6 sm:p-8 shadow-lg space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-white/10 rounded-xl shrink-0">
              <Database className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">Automatic Cloud Backup &amp; JSON Recovery</h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  Daily Auto-Sync Active
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Saves permanent snapshots of students, fee records, teachers, exams, and results in Firestore, plus portable offline JSON downloads.
              </p>
              <div className="text-[11px] text-amber-200/90 mt-2 flex flex-wrap items-center gap-3">
                <span>
                  Last Backup:{' '}
                  <strong>
                    {lastBackupTs ? new Date(lastBackupTs).toLocaleString() : 'Running initial sync...'}
                  </strong>
                </span>
                <span>•</span>
                <span>Cloud Snapshots Stored: <strong>{cloudBackups.length}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isAdmin && (
              <button
                onClick={handleCreateCloudSnapshot}
                disabled={creatingSnapshot}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition disabled:opacity-50"
              >
                <Cloud className="w-4 h-4" />
                <span>{creatingSnapshot ? 'Saving Snapshot...' : 'Save Cloud Snapshot Now'}</span>
              </button>
            )}

            <button
              onClick={handleDownloadJsonBackup}
              className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" />
              <span>Download Full JSON</span>
            </button>

            {isAdmin && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl border border-white/20 flex items-center gap-2 transition"
                >
                  <Upload className="w-4 h-4" />
                  <span>Restore from JSON</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Pending Restore Confirmation Box */}
        {pendingRestore && (
          <div className="p-4 bg-white text-slate-900 rounded-xl border-2 border-amber-400 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <RotateCcw className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">
                    Confirm Non-Destructive Database Restore
                  </h4>
                  <p className="text-slate-600 mt-0.5">
                    Source: <strong>{pendingRestore.sourceLabel}</strong>
                  </p>
                  <p className="text-slate-600 mt-1">
                    Ready to merge <strong>{pendingRestore.counts.students}</strong> students,{' '}
                    <strong>{pendingRestore.counts.teachers}</strong> faculty records,{' '}
                    <strong>{pendingRestore.counts.exams}</strong> exams,{' '}
                    <strong>{pendingRestore.counts.results}</strong> marksheets, and{' '}
                    <strong>{pendingRestore.counts.notices}</strong> notices into Firestore. Existing fee payment ledger entries are never overwritten or deleted.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={restoring}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={restoring}
                className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg flex items-center gap-1.5"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>{restoring ? 'Restoring Records...' : 'Confirm & Merge Restore'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Saved Cloud Backup Snapshots History */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-700" />
              <span>Cloud Backup Snapshots &amp; Recovery History</span>
            </h3>
            <p className="text-xs text-slate-500">
              Recent automatic daily and manual backups stored safely inside your school Firebase Firestore database
            </p>
          </div>
        </div>

        {cloudBackups.length > 0 ? (
          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {cloudBackups.map((snap) => (
              <div
                key={snap.id}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {new Date(snap.createdAt).toLocaleString()}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                        snap.type === 'auto'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {snap.type === 'auto' ? 'Auto Daily' : 'Manual'}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1">
                    {snap.summary.studentsCount} Students • {snap.summary.paymentsCount} Fee Receipts •{' '}
                    {snap.summary.teachersCount} Faculty • {snap.summary.resultsCount} Exam Records
                  </p>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Created by: <strong className="text-slate-600">{snap.createdBy}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleDownloadSnapshotJSON(snap)}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold rounded-lg flex items-center gap-1 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() =>
                        prepareRestoreConfirmation(
                          snap.payloadJson,
                          `Cloud Snapshot (${new Date(snap.createdAt).toLocaleString()})`
                        )
                      }
                      className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold rounded-lg flex items-center gap-1 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-6 text-slate-400 text-xs italic">
            No cloud snapshots recorded yet. Click "Save Cloud Snapshot Now" above to create the first restore point.
          </p>
        )}
      </div>

      {/* Audit Trail Log Stream */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-700" />
              <span>Permanent Administrative Audit Trail</span>
            </h3>
            <p className="text-xs text-slate-500">
              Immutable activity log tracking student admissions, fee collections, promotions, and security events
            </p>
          </div>
          <span className="text-xs text-slate-400 font-mono">Live Stream</span>
        </div>

        <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-2">
          {auditLogs.length > 0 ? (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{log.action}</span>
                    <span className="text-[10px] bg-blue-100 text-blue-900 px-2 py-0.2 rounded font-semibold uppercase">
                      {log.category}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1">{log.details}</p>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Recorded By: <strong className="text-slate-700">{log.performedBy}</strong>
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 whitespace-nowrap font-mono shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))
          ) : (
            <p className="text-center py-8 text-slate-400 text-xs italic">
              No audit logs recorded yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
