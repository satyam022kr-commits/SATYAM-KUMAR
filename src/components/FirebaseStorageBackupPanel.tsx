import React, { useState, useEffect, useCallback } from 'react';
import {
  Cloud,
  Database,
  FileSpreadsheet,
  CreditCard,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  Download,
  RotateCcw,
  Trash2,
  RefreshCw,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { Student, Payment } from '../types';
import { exportAllDataAsJSON } from '../services/db';
import {
  buildStudentsExcelBlob,
  buildFeeCollectionsExcelBlob,
  buildPendingFeesExcelBlob,
} from '../services/excelService';
import {
  SSA_STORAGE_BACKUP_FOLDER,
  FirebaseBackupFile,
  StorageConflictError,
  listSchoolBackupsFromStorage,
  uploadSchoolBackupToStorage,
  downloadSchoolBackupTextFromStorage,
  deleteSchoolBackupFromStorage,
  ensureDailyAutoStorageBackup,
  formatStorageError,
  formatStorageFileSize,
} from '../services/storageService';
import { useAuth } from '../context/AuthContext';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface FirebaseStorageBackupPanelProps {
  students: Student[];
  payments: Payment[];
  onRestoreJson: (jsonString: string, sourceLabel: string) => void;
  onStatusMessage: (type: 'success' | 'error', text: string) => void;
}

export const FirebaseStorageBackupPanel: React.FC<FirebaseStorageBackupPanelProps> = ({
  students,
  payments,
  onRestoreJson,
  onStatusMessage,
}) => {
  const { isAdmin, isSuperAdmin, userProfile } = useAuth();
  const [files, setFiles] = useState<FirebaseBackupFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState<boolean>(true);

  const [pendingOverwrite, setPendingOverwrite] = useState<{
    fileName: string;
    mimeType: string;
    blob: Blob;
    existingFile: FirebaseBackupFile;
    label: string;
  } | null>(null);

  const [pendingDelete, setPendingDelete] = useState<FirebaseBackupFile | null>(null);

  const loadFiles = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorText(null);
    try {
      const list = await listSchoolBackupsFromStorage();
      setFiles(list);
      setStorageReady(true);
    } catch (err: any) {
      setStorageReady(false);
      setErrorText(formatStorageError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    (async () => {
      await ensureDailyAutoStorageBackup(
        userProfile?.displayName || 'Auto Daily Backup',
        exportAllDataAsJSON
      );
      if (active) {
        await loadFiles();
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin, userProfile?.displayName, loadFiles]);

  const queueUpload = async (
    label: string,
    fileName: string,
    mimeType: string,
    buildBlob: () => Promise<Blob> | Blob
  ) => {
    setBusyAction(label);
    setErrorText(null);
    try {
      const blob = await buildBlob();
      try {
        const saved = await uploadSchoolBackupToStorage(fileName, mimeType, blob, {
          uploadedBy: userProfile?.displayName || 'Authorized Admin',
          backupType: 'manual',
          overwriteConfirmed: false,
        });
        await loadFiles();
        onStatusMessage('success', `Saved "${saved.name}" securely to Firebase Cloud Storage!`);
      } catch (err) {
        if (err instanceof StorageConflictError) {
          setPendingOverwrite({
            fileName,
            mimeType,
            blob,
            existingFile: err.existingFile,
            label,
          });
          return;
        }
        throw err;
      }
    } catch (err: any) {
      const friendly = formatStorageError(err);
      setErrorText(friendly);
      onStatusMessage('error', friendly);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmOverwrite = async () => {
    if (!pendingOverwrite) return;
    const { label, fileName, mimeType, blob } = pendingOverwrite;
    setPendingOverwrite(null);
    setBusyAction(label);
    setErrorText(null);
    try {
      const saved = await uploadSchoolBackupToStorage(fileName, mimeType, blob, {
        uploadedBy: userProfile?.displayName || 'Authorized Admin',
        backupType: 'manual',
        overwriteConfirmed: true,
      });
      await loadFiles();
      onStatusMessage('success', `Updated "${saved.name}" in Firebase Cloud Storage!`);
    } catch (err: any) {
      setErrorText(formatStorageError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async (file: FirebaseBackupFile) => {
    setBusyAction(`restore_${file.storagePath}`);
    setErrorText(null);
    try {
      const jsonText = await downloadSchoolBackupTextFromStorage(file.storagePath);
      onRestoreJson(jsonText, `Firebase Storage: ${file.name}`);
    } catch (err: any) {
      setErrorText(formatStorageError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !isSuperAdmin) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusyAction(`delete_${target.storagePath}`);
    setErrorText(null);
    try {
      await deleteSchoolBackupFromStorage(target.storagePath);
      await loadFiles();
      onStatusMessage('success', `Deleted "${target.name}" from Firebase Cloud Storage.`);
    } catch (err: any) {
      setErrorText(formatStorageError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const lastBackup = files[0]?.updated || null;

  return (
    <div className="bg-white rounded-2xl p-6 border-2 border-emerald-200 shadow-2xs space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl shrink-0">
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Central School Cloud Backup (Firebase Storage)
              </h2>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                  storageReady
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {storageReady ? 'Zero Secrets • Ready' : 'Enable Storage Rules'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Uses <strong>Firebase Authentication + Firebase Storage</strong> automatically — no OAuth Client ID, Client Secret, or Refresh Token required. Shared safely across all 3 authorized admin accounts on PC &amp; Android.
            </p>
            <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-3">
              <span>
                Folder: <strong className="font-mono text-slate-700">{SSA_STORAGE_BACKUP_FOLDER.split('/')[1]}</strong>
              </span>
              <span>•</span>
              <span>
                Last Backup:{' '}
                <strong className="text-slate-800">
                  {lastBackup ? new Date(lastBackup).toLocaleString() : 'No backups uploaded yet'}
                </strong>
              </span>
              <span>•</span>
              <span>
                Files: <strong className="text-slate-800">{files.length}</strong>
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={loadFiles}
          disabled={loading}
          className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 self-start lg:self-auto transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Cloud Backups</span>
        </button>
      </div>

      {/* Zero-Secret Info Banner */}
      <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-950">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <span>
          <strong>Daily Auto-Backup Enabled:</strong> Whenever an authorized Admin opens the app on PC or Android, one fresh JSON backup is saved automatically into central Firebase Storage. All backups are protected so only authorized admins can access them, and only the Founder can delete old backups.
        </span>
      </div>

      {/* Error Box */}
      {errorText && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorText}</span>
          </div>
          <button
            onClick={loadFiles}
            className="shrink-0 px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg text-[11px]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Upload Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <button
          disabled={!!busyAction}
          onClick={() =>
            queueUpload(
              'fb_json',
              `Stepping_Stone_Academy_Backup_${todayStr}.json`,
              'application/json',
              async () => new Blob([await exportAllDataAsJSON()], { type: 'application/json' })
            )
          }
          className="p-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {busyAction === 'fb_json' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Database className="w-4 h-4 text-emerald-700" />
          )}
          <span>Save Full JSON Backup</span>
        </button>

        <button
          disabled={!!busyAction}
          onClick={() =>
            queueUpload(
              'fb_students',
              `SSA_Students_Report_${todayStr}.xlsx`,
              XLSX_MIME,
              () => buildStudentsExcelBlob(students)
            )
          }
          className="p-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {busyAction === 'fb_students' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileSpreadsheet className="w-4 h-4 text-blue-700" />
          )}
          <span>Save Students (.xlsx)</span>
        </button>

        <button
          disabled={!!busyAction}
          onClick={() =>
            queueUpload(
              'fb_fees',
              `SSA_Fee_Collections_${todayStr}.xlsx`,
              XLSX_MIME,
              () => buildFeeCollectionsExcelBlob(payments)
            )
          }
          className="p-3 bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {busyAction === 'fb_fees' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CreditCard className="w-4 h-4 text-teal-700" />
          )}
          <span>Save Fee Ledger (.xlsx)</span>
        </button>

        <button
          disabled={!!busyAction}
          onClick={() =>
            queueUpload(
              'fb_pending',
              `SSA_Pending_Dues_${todayStr}.xlsx`,
              XLSX_MIME,
              () => buildPendingFeesExcelBlob(students)
            )
          }
          className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 font-bold rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {busyAction === 'fb_pending' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700" />
          )}
          <span>Save Pending Dues</span>
        </button>
      </div>

      {/* Overwrite Confirmation */}
      {pendingOverwrite && (
        <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl space-y-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-slate-900 text-sm">
                Overwrite Existing Backup File?
              </h4>
              <p className="text-slate-700 mt-1">
                <strong>{pendingOverwrite.fileName}</strong> already exists in Firebase Cloud Storage
                {pendingOverwrite.existingFile.updated
                  ? ` (last saved ${new Date(pendingOverwrite.existingFile.updated).toLocaleString()})`
                  : ''}
                . Confirm to replace it with the latest data.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setPendingOverwrite(null)}
              className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmOverwrite}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg flex items-center gap-1"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Confirm Overwrite</span>
            </button>
          </div>
        </div>
      )}

      {/* Founder-Only Delete Confirmation */}
      {pendingDelete && isSuperAdmin && (
        <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-xl space-y-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Trash2 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-rose-950 text-sm">
                Delete &quot;{pendingDelete.name}&quot;?
              </h4>
              <p className="text-rose-800 mt-1">
                This removes this backup copy from Firebase Storage. Live student and fee records in Firestore remain completely safe.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setPendingDelete(null)}
              className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmDelete}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      {/* Backup File List */}
      {loading ? (
        <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          <span>Loading Firebase Cloud Storage backups...</span>
        </div>
      ) : files.length === 0 ? (
        <p className="text-center py-4 text-slate-400 text-xs italic">
          {storageReady
            ? 'No cloud backups uploaded yet. Tap "Save Full JSON Backup" above to create your first backup!'
            : 'Enable Firebase Storage and publish storage.rules once in Firebase Console to start saving backups.'}
        </p>
      ) : (
        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
          {files.map((file) => {
            const isJson = file.contentType === 'application/json' || file.name.endsWith('.json');
            return (
              <div
                key={file.storagePath}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{file.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                    <span>{file.updated ? new Date(file.updated).toLocaleString() : '—'}</span>
                    <span>•</span>
                    <span>{formatStorageFileSize(file.size)}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold uppercase">
                      {file.backupType === 'auto_daily' ? 'Auto Daily' : isJson ? 'JSON' : 'Excel'}
                    </span>
                    {file.uploadedBy && <span>• {file.uploadedBy}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={file.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={file.name}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </a>
                  {isJson && isAdmin && (
                    <button
                      disabled={!!busyAction}
                      onClick={() => handleRestore(file)}
                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold rounded-lg flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore</span>
                    </button>
                  )}
                  {isSuperAdmin && (
                    <button
                      disabled={!!busyAction}
                      onClick={() => setPendingDelete(file)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                      title="Delete Backup (Founder Only)"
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
    </div>
  );
};
