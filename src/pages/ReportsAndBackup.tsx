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
  HardDrive,
  FolderOpen,
  Trash2,
  ExternalLink,
  Loader2,
  Lock,
  CalendarClock,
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
  buildStudentsExcelBlob,
  buildFeeCollectionsExcelBlob,
  buildPendingFeesExcelBlob,
} from '../services/excelService';
import {
  DriveBackupFile,
  CentralDriveStatusResponse,
  SSA_BACKUP_FOLDER_NAME,
  DriveConflictError,
  fetchCentralDriveStatus,
  listCentralDriveFiles,
  uploadCentralDriveBackup,
  downloadCentralDriveFileText,
  deleteCentralDriveFile,
  cacheSnapshotForCentralScheduler,
  triggerCentralScheduledBackup,
  findOrCreateBackupFolder,
  listDriveBackups,
  uploadFileToDrive,
  downloadDriveFileText,
  deleteDriveFile,
  formatDriveFileSize,
  isUnauthorizedDriveError,
} from '../services/googleDriveService';
import { useAuth } from '../context/AuthContext';
import { FirebaseStorageBackupPanel } from '../components/FirebaseStorageBackupPanel';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const ReportsAndBackup: React.FC = () => {
  const {
    userProfile,
    isAdmin,
    isSuperAdmin,
    driveAccessToken,
    connectGoogleDrive,
    clearDriveAccessToken,
  } = useAuth();

  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Central school backend Google Drive state (PRIMARY)
  const [centralStatus, setCentralStatus] = useState<CentralDriveStatusResponse | null>(null);
  const [centralLoading, setCentralLoading] = useState(false);
  const [runningSchedule, setRunningSchedule] = useState(false);

  // Shared Drive UI state (central backend when configured, else Founder-only direct fallback)
  const [driveFolder, setDriveFolder] = useState<{ id: string; name: string; webViewLink?: string } | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveBusyAction, setDriveBusyAction] = useState<string | null>(null);
  const [driveLastBackupTs, setDriveLastBackupTs] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  const isCentralActive = Boolean(centralStatus?.configured);

  // Explicit confirmation dialogs for Drive overwrite & delete (NEVER window.confirm!)
  const [pendingDriveOverwrite, setPendingDriveOverwrite] = useState<{
    fileName: string;
    mimeType: string;
    blob: Blob;
    existingFile: DriveBackupFile;
    label: string;
    useCentral: boolean;
  } | null>(null);

  const [pendingDriveDelete, setPendingDriveDelete] = useState<DriveBackupFile | null>(null);

  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [lastBackupTs, setLastBackupTs] = useState<string | null>(() =>
    localStorage.getItem('ssa_last_backup_ts')
  );

  // Pending JSON restore confirmation (either from uploaded file, cloud snapshot, or Google Drive)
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

  useEffect(() => {
    if (!isAdmin) return;
    loadCentralDrive();
  }, [isAdmin]);

  // Founder-only direct fallback workspace load when central server is not yet configured
  useEffect(() => {
    if (isCentralActive) return;
    if (isSuperAdmin && driveAccessToken) {
      refreshFounderDirectWorkspace(driveAccessToken);
    } else if (!driveAccessToken) {
      setDriveFolder(null);
      setDriveFiles([]);
      setDriveLastBackupTs(null);
    }
  }, [isCentralActive, isSuperAdmin, driveAccessToken]);

  const showBanner = (type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 6000);
  };

  const loadCentralDrive = async () => {
    setCentralLoading(true);
    setDriveError(null);
    try {
      const status = await fetchCentralDriveStatus();
      setCentralStatus(status);
      if (status.configured) {
        if (status.folder) setDriveFolder(status.folder);
        if (status.lastBackupAt) setDriveLastBackupTs(status.lastBackupAt);
        if (status.error) {
          setDriveError(status.error);
        } else {
          const listing = await listCentralDriveFiles();
          setDriveFolder(listing.folder);
          setDriveFiles(listing.files);
          setDriveLastBackupTs(
            listing.files.length > 0 ? listing.files[0].modifiedTime || listing.files[0].createdTime || null : null
          );
        }
        // Keep central server scheduler primed with latest snapshot JSON in RAM
        if (!status.scheduler?.hasCachedSnapshot) {
          exportAllDataAsJSON()
            .then((json) => cacheSnapshotForCentralScheduler(json))
            .catch(() => {});
        }
      }
    } catch (err: any) {
      setCentralStatus(null);
      setDriveError(err?.message || 'Unable to reach central school backup service.');
    } finally {
      setCentralLoading(false);
    }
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

  const refreshFounderDirectWorkspace = async (tokenOverride?: string) => {
    const token = tokenOverride || driveAccessToken;
    if (!token || !isSuperAdmin) return;
    setDriveLoading(true);
    setDriveError(null);
    try {
      const folder = await findOrCreateBackupFolder(token);
      setDriveFolder(folder);
      const files = await listDriveBackups(token, folder.id);
      setDriveFiles(files);
      setDriveLastBackupTs(files.length > 0 && files[0].modifiedTime ? files[0].modifiedTime : null);
    } catch (err: any) {
      if (isUnauthorizedDriveError(err)) {
        clearDriveAccessToken();
      }
      setDriveError(err?.message || 'Could not load Google Drive backup folder.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleFounderConnectDrive = async () => {
    if (!isSuperAdmin) return;
    setDriveError(null);
    setDriveLoading(true);
    try {
      const token = await connectGoogleDrive();
      if (token) {
        await refreshFounderDirectWorkspace(token);
        showBanner('success', `Connected to Google Drive! Folder "${SSA_BACKUP_FOLDER_NAME}" is ready.`);
      }
    } catch (err: any) {
      setDriveError(err?.message || 'Google Drive connection cancelled or denied.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleRunScheduledBackupNow = async () => {
    if (!isCentralActive) return;
    setRunningSchedule(true);
    setDriveError(null);
    try {
      const latestJson = await exportAllDataAsJSON();
      await cacheSnapshotForCentralScheduler(latestJson);
      const res = await triggerCentralScheduledBackup();
      await loadCentralDrive();
      if (res.ok) {
        showBanner('success', `Scheduled backup uploaded successfully to "${SSA_BACKUP_FOLDER_NAME}".`);
      } else {
        setDriveError(res.scheduler.lastError || 'Scheduled backup did not complete. Please retry.');
      }
    } catch (err: any) {
      setDriveError(err?.message || 'Failed to trigger scheduled backup.');
    } finally {
      setRunningSchedule(false);
    }
  };

  const ensureFounderDriveReady = async (): Promise<{ token: string; folderId: string; files: DriveBackupFile[] } | null> => {
    if (!isSuperAdmin) return null;
    let token = driveAccessToken;
    if (!token) {
      token = await connectGoogleDrive();
      if (!token) return null;
    }
    const folder = driveFolder || (await findOrCreateBackupFolder(token));
    setDriveFolder(folder);
    const files = await listDriveBackups(token, folder.id);
    setDriveFiles(files);
    return { token, folderId: folder.id, files };
  };

  const queueDriveUpload = async (
    label: string,
    fileName: string,
    mimeType: string,
    buildBlob: () => Promise<Blob> | Blob
  ) => {
    setDriveBusyAction(label);
    setDriveError(null);
    try {
      const blob = await buildBlob();

      // PRIMARY: Central school backend Google Drive (works for ALL authorized Admins without personal Drive auth)
      if (isCentralActive) {
        try {
          const result = await uploadCentralDriveBackup(fileName, mimeType, blob, false);
          await loadCentralDrive();
          showBanner('success', `Saved "${result.file.name}" to central school Drive (${SSA_BACKUP_FOLDER_NAME}).`);
        } catch (err) {
          if (err instanceof DriveConflictError) {
            setPendingDriveOverwrite({
              fileName,
              mimeType,
              blob,
              existingFile: err.existingFile,
              label,
              useCentral: true,
            });
            return;
          }
          throw err;
        }
        return;
      }

      // FALLBACK: Founder-only direct Drive upload while central server secrets are not configured
      if (!isSuperAdmin) {
        setDriveError('Central school Google Drive is not configured yet. Please contact Founder Aryan Raj (Sonu).');
        return;
      }
      const ready = await ensureFounderDriveReady();
      if (!ready) return;
      const existing = ready.files.find((f) => f.name === fileName);
      if (existing) {
        setPendingDriveOverwrite({
          fileName,
          mimeType,
          blob,
          existingFile: existing,
          label,
          useCentral: false,
        });
        return;
      }
      await uploadFileToDrive(ready.token, ready.folderId, fileName, mimeType, blob);
      await refreshFounderDirectWorkspace(ready.token);
      showBanner('success', `Saved "${fileName}" to Google Drive folder "${SSA_BACKUP_FOLDER_NAME}".`);
    } catch (err: any) {
      if (!isCentralActive && isUnauthorizedDriveError(err)) {
        clearDriveAccessToken();
      }
      setDriveError(err?.message || 'Google Drive backup failed. Please check internet connection and retry.');
    } finally {
      setDriveBusyAction(null);
    }
  };

  const handleConfirmDriveOverwrite = async () => {
    if (!pendingDriveOverwrite) return;
    const { label, fileName, mimeType, blob, existingFile, useCentral } = pendingDriveOverwrite;
    setPendingDriveOverwrite(null);
    setDriveBusyAction(label);
    setDriveError(null);
    try {
      if (useCentral) {
        const res = await uploadCentralDriveBackup(fileName, mimeType, blob, true);
        await loadCentralDrive();
        showBanner('success', `Updated "${res.file.name}" inside central school Drive (${SSA_BACKUP_FOLDER_NAME}).`);
      } else {
        const ready = await ensureFounderDriveReady();
        if (!ready) return;
        const saved = await uploadFileToDrive(ready.token, ready.folderId, fileName, mimeType, blob, existingFile.id);
        await refreshFounderDirectWorkspace(ready.token);
        showBanner('success', `Updated "${saved.name}" inside Google Drive (${SSA_BACKUP_FOLDER_NAME}).`);
      }
    } catch (err: any) {
      if (!useCentral && isUnauthorizedDriveError(err)) {
        clearDriveAccessToken();
      }
      setDriveError(err?.message || 'Could not overwrite existing Drive backup.');
    } finally {
      setDriveBusyAction(null);
    }
  };

  const handleConfirmDriveDelete = async () => {
    if (!pendingDriveDelete || !isSuperAdmin) return;
    const target = pendingDriveDelete;
    setPendingDriveDelete(null);
    setDriveBusyAction(`delete_${target.id}`);
    setDriveError(null);
    try {
      if (isCentralActive) {
        await deleteCentralDriveFile(target.id);
        await loadCentralDrive();
      } else if (driveAccessToken) {
        await deleteDriveFile(driveAccessToken, target.id);
        await refreshFounderDirectWorkspace(driveAccessToken);
      }
      showBanner('success', `Deleted "${target.name}" from Google Drive.`);
    } catch (err: any) {
      if (!isCentralActive && isUnauthorizedDriveError(err)) {
        clearDriveAccessToken();
      }
      setDriveError(err?.message || 'Could not delete Google Drive file.');
    } finally {
      setDriveBusyAction(null);
    }
  };

  const handleRestoreFromDrive = async (file: DriveBackupFile) => {
    setDriveBusyAction(`restore_${file.id}`);
    setDriveError(null);
    try {
      const jsonText = isCentralActive
        ? await downloadCentralDriveFileText(file.id)
        : driveAccessToken
          ? await downloadDriveFileText(driveAccessToken, file.id)
          : '';
      if (!jsonText) {
        throw new Error('Could not read backup file contents.');
      }
      prepareRestoreConfirmation(jsonText, `Google Drive: ${file.name}`);
    } catch (err: any) {
      if (!isCentralActive && isUnauthorizedDriveError(err)) {
        clearDriveAccessToken();
      }
      setDriveError(err?.message || 'Could not download backup file from Google Drive.');
    } finally {
      setDriveBusyAction(null);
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
      if (isCentralActive) {
        cacheSnapshotForCentralScheduler(created.payloadJson).catch(() => {});
      }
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
    } catch {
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

  const todayStr = new Date().toISOString().split('T')[0];
  const driveConnected = isCentralActive || (isSuperAdmin && Boolean(driveAccessToken));
  const driveActionsDisabled = !!driveBusyAction || (!isCentralActive && !isSuperAdmin);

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
            Stepping Stone Academy • Excel spreadsheets, Firestore snapshots, central Google Drive backup &amp; audit trails
          </p>
        </div>

        <button
          onClick={() => {
            loadAll();
            if (isAdmin) loadCentralDrive();
          }}
          disabled={loading || centralLoading}
          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 self-start sm:self-auto transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading || centralLoading ? 'animate-spin' : ''}`} />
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

      {/* PRIMARY: Zero-Secret Central School Cloud Backup (Firebase Auth + Firebase Storage) */}
      {isAdmin && (
        <FirebaseStorageBackupPanel
          students={students}
          payments={payments}
          onRestoreJson={prepareRestoreConfirmation}
          onStatusMessage={showBanner}
        />
      )}

      {/* OPTIONAL SECONDARY: Google Drive Backup Panel */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl shrink-0">
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Optional Extra Copy: Google Drive Backup
                </h2>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                    isCentralActive
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : driveConnected
                        ? 'bg-blue-50 text-blue-800 border-blue-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {isCentralActive
                    ? 'Central School Drive Active'
                    : driveConnected
                      ? 'Founder Direct Mode'
                      : 'Setup Required'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                One central backup folder: <strong>{SSA_BACKUP_FOLDER_NAME}</strong>. Cloud Firestore remains the primary live database; normal users are never asked to connect their personal Google Drive.
              </p>
              {driveConnected && (
                <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                  <span>
                    Last Drive Backup:{' '}
                    <strong className="text-slate-800">
                      {driveLastBackupTs ? new Date(driveLastBackupTs).toLocaleString() : 'No backups uploaded yet'}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Files in Folder: <strong className="text-slate-800">{driveFiles.length}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {driveFolder?.webViewLink && (
              <a
                href={driveFolder.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
                <span>Open Folder</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            )}
            {isCentralActive ? (
              <button
                onClick={handleRunScheduledBackupNow}
                disabled={runningSchedule}
                className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-2 transition"
              >
                {runningSchedule ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CalendarClock className="w-3.5 h-3.5" />
                )}
                <span>Run Scheduled Backup</span>
              </button>
            ) : isSuperAdmin ? (
              <button
                onClick={handleFounderConnectDrive}
                disabled={driveLoading}
                className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-2 transition"
              >
                {driveLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <HardDrive className="w-3.5 h-3.5" />
                )}
                <span>{driveAccessToken ? 'Reconnect Founder Drive' : 'Founder Direct Drive Backup'}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Central Scheduler Status Strip */}
        {isCentralActive && centralStatus?.scheduler && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              <CalendarClock className="w-4 h-4 text-indigo-700 shrink-0" />
              <span className="font-semibold">
                Auto-Backup every {centralStatus.scheduler.intervalHours}h:
              </span>
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                  centralStatus.scheduler.lastStatus === 'success'
                    ? 'bg-emerald-100 text-emerald-800'
                    : centralStatus.scheduler.lastStatus === 'failed'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-slate-200 text-slate-700'
                }`}
              >
                {centralStatus.scheduler.lastStatus.replace(/_/g, ' ')}
              </span>
              {centralStatus.scheduler.nextRunAt && (
                <span className="text-[11px] text-slate-500">
                  Next: {new Date(centralStatus.scheduler.nextRunAt).toLocaleString()}
                </span>
              )}
            </div>
            {centralStatus.scheduler.lastError && (
              <span className="text-[11px] text-rose-700 font-medium">
                {centralStatus.scheduler.lastError}
              </span>
            )}
          </div>
        )}

        {/* Non-Founder Notice when central server secrets are not configured yet */}
        {!isCentralActive && !isSuperAdmin && !centralLoading && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-3 text-xs text-slate-700">
            <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900">
                Central school Google Drive is managed by Founder Aryan Raj (Sonu)
              </p>
              <p className="mt-0.5 text-slate-600">
                You do not need to connect your personal Google Drive. Once the Founder completes the one-time central server connection, all authorized admins can run central backups from PC or Android here automatically.
              </p>
            </div>
          </div>
        )}

        {/* Founder-only optional note when backend Drive secrets are not set */}
        {!isCentralActive && isSuperAdmin && !centralLoading && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
            <p className="font-bold flex items-center gap-1.5 text-slate-900">
              <Shield className="w-4 h-4 text-emerald-700" />
              <span>No Secrets Needed for Main Backup!</span>
            </p>
            <p>
              The <strong>Firebase Storage Backup</strong> panel above already works automatically without any Client ID, Client Secret, or Refresh Token. You can also click <strong>Founder Direct Drive Backup</strong> on the right anytime to save an extra copy to Google Drive directly—no manual secret entry required.
            </p>
          </div>
        )}

        {driveError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{driveError}</span>
            </div>
            <button
              onClick={() => (isCentralActive ? loadCentralDrive() : handleFounderConnectDrive())}
              className="shrink-0 px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg text-[11px]"
            >
              Retry
            </button>
          </div>
        )}

        {/* Drive Upload Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <button
            disabled={driveActionsDisabled}
            onClick={() =>
              queueDriveUpload(
                'json',
                `Stepping_Stone_Academy_Backup_${todayStr}.json`,
                'application/json',
                async () => new Blob([await exportAllDataAsJSON()], { type: 'application/json' })
              )
            }
            className="p-3 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {driveBusyAction === 'json' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4 text-indigo-700" />
            )}
            <span>Backup Full JSON</span>
          </button>

          <button
            disabled={driveActionsDisabled}
            onClick={() =>
              queueDriveUpload(
                'students_xlsx',
                `SSA_Students_Report_${todayStr}.xlsx`,
                XLSX_MIME,
                () => buildStudentsExcelBlob(students)
              )
            }
            className="p-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {driveBusyAction === 'students_xlsx' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 text-blue-700" />
            )}
            <span>Export Students (.xlsx)</span>
          </button>

          <button
            disabled={driveActionsDisabled}
            onClick={() =>
              queueDriveUpload(
                'fees_xlsx',
                `SSA_Fee_Collections_${todayStr}.xlsx`,
                XLSX_MIME,
                () => buildFeeCollectionsExcelBlob(payments)
              )
            }
            className="p-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {driveBusyAction === 'fees_xlsx' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CreditCard className="w-4 h-4 text-emerald-700" />
            )}
            <span>Export Fees (.xlsx)</span>
          </button>

          <button
            disabled={driveActionsDisabled}
            onClick={() =>
              queueDriveUpload(
                'pending_xlsx',
                `SSA_Pending_Dues_${todayStr}.xlsx`,
                XLSX_MIME,
                () => buildPendingFeesExcelBlob(students)
              )
            }
            className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {driveBusyAction === 'pending_xlsx' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-700" />
            )}
            <span>Export Pending Dues</span>
          </button>
        </div>

        {/* Explicit Overwrite Confirmation Dialog */}
        {pendingDriveOverwrite && (
          <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Overwrite Existing Google Drive Backup?
                </h4>
                <p className="text-slate-700 mt-1">
                  A file named <strong>{pendingDriveOverwrite.fileName}</strong> already exists in{' '}
                  <strong>{SSA_BACKUP_FOLDER_NAME}</strong> (last modified:{' '}
                  {pendingDriveOverwrite.existingFile.modifiedTime
                    ? new Date(pendingDriveOverwrite.existingFile.modifiedTime).toLocaleString()
                    : 'unknown'}
                  ). Replacing it will update its contents in Google Drive.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setPendingDriveOverwrite(null)}
                className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDriveOverwrite}
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg"
              >
                Confirm Overwrite
              </button>
            </div>
          </div>
        )}

        {/* Explicit Delete Confirmation Dialog (Founder Only) */}
        {pendingDriveDelete && isSuperAdmin && (
          <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-xl space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <Trash2 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-rose-950 text-sm">
                  Delete &quot;{pendingDriveDelete.name}&quot; from Google Drive?
                </h4>
                <p className="text-rose-800 mt-1">
                  This permanently deletes this file from your Google Drive backup folder. Your live Firestore school records will not be affected.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setPendingDriveDelete(null)}
                className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDriveDelete}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}

        {/* Drive Files Listing */}
        {centralLoading || driveLoading ? (
          <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Loading {SSA_BACKUP_FOLDER_NAME}...</span>
          </div>
        ) : !driveConnected ? (
          <p className="text-center py-4 text-slate-400 text-xs">
            {isSuperAdmin
              ? 'Configure server secrets above for automatic central Drive, or click "Founder Direct Drive Backup" for immediate upload.'
              : 'Waiting for Founder to complete the one-time central school Google Drive setup.'}
          </p>
        ) : driveFiles.length === 0 ? (
          <p className="text-center py-5 text-slate-400 text-xs italic">
            No backups saved in {SSA_BACKUP_FOLDER_NAME} yet. Choose an export or backup option above to upload your first file.
          </p>
        ) : (
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {driveFiles.map((file) => {
              const isJson = file.mimeType === 'application/json' || file.name.endsWith('.json');
              return (
                <div
                  key={file.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{file.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : '—'}</span>
                      <span>•</span>
                      <span>{formatDriveFileSize(file.size)}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold uppercase">
                        {isJson ? 'JSON Backup' : 'Excel'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open</span>
                      </a>
                    )}
                    {isJson && isAdmin && (
                      <button
                        disabled={!!driveBusyAction}
                        onClick={() => handleRestoreFromDrive(file)}
                        className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold rounded-lg flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    )}
                    {isSuperAdmin && (
                      <button
                        disabled={!!driveBusyAction}
                        onClick={() => setPendingDriveDelete(file)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Delete from Google Drive (Founder Only)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recent Central Backup Operation History */}
        {isCentralActive && centralStatus?.history && centralStatus.history.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Recent Central Backup Activity
            </h4>
            <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
              {centralStatus.history.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 truncate">{item.fileName}</span>{' '}
                    <span className="text-slate-500">({item.type} • {item.triggeredBy})</span>
                    {item.error && <div className="text-rose-600">{item.error}</div>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold uppercase text-[10px] ${
                        item.status === 'success'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="text-slate-400 font-mono">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Cloud Backup & Disaster Recovery Facility (Firestore) */}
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
            No cloud snapshots recorded yet. Click &quot;Save Cloud Snapshot Now&quot; above to create the first restore point.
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
