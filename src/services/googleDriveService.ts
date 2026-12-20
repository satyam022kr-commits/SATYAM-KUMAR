/**
 * Google Drive backup client for STEPPING STONE ACADEMY.
 *
 * ARCHITECTURE:
 * - PRIMARY (Central School Drive): All authorized Admins call the trusted backend (/api/drive/*)
 *   authenticated with their Firebase ID token. Normal users, teachers, parents, and Slot 2/3 Admins
 *   are NEVER asked to connect their personal Google Drive.
 * - FALLBACK (Founder-only direct OAuth): Used only when server-side central credentials are not
 *   configured yet, strictly restricted to Founder/Super Admin (Slot 1) with an in-memory access token.
 * - Folder name: STEPPING STONE ACADEMY BACKUP
 */
import { Capacitor } from '@capacitor/core';
import { auth } from '../firebase';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const SSA_BACKUP_FOLDER_NAME = 'STEPPING STONE ACADEMY BACKUP';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

// Optional public origin URL for native APK calls to the hosted Express backend (never a secret!)
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function buildApiUrl(path: string): string {
  if (API_BASE_URL) {
    return `${API_BASE_URL}${path}`;
  }
  return path;
}

export function isBackendUnreachableOnNative(): boolean {
  return Capacitor.isNativePlatform() && !API_BASE_URL;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface CentralBackupHistoryItem {
  id: string;
  timestamp: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  type: 'manual' | 'scheduled' | 'overwrite' | 'delete';
  status: 'success' | 'failed';
  triggeredBy: string;
  driveFileId?: string;
  error?: string;
}

export interface CentralDriveSchedulerState {
  enabled: boolean;
  intervalHours: number;
  running: boolean;
  lastRunAt: string | null;
  lastStatus: 'idle' | 'success' | 'failed' | 'skipped_no_snapshot';
  lastError: string | null;
  nextRunAt: string | null;
  hasCachedSnapshot: boolean;
  snapshotUpdatedAt?: string | null;
}

export interface CentralDriveStatusResponse {
  configured: boolean;
  mode: 'oauth_refresh' | 'service_account' | 'unconfigured';
  folderName: string;
  folder: { id: string; name: string; webViewLink?: string } | null;
  filesCount: number;
  lastBackupAt: string | null;
  scheduler: CentralDriveSchedulerState;
  history: CentralBackupHistoryItem[];
  error?: string;
}

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

export class DriveConflictError extends Error {
  existingFile: DriveBackupFile;
  constructor(message: string, existingFile: DriveBackupFile) {
    super(message);
    this.name = 'DriveConflictError';
    this.existingFile = existingFile;
  }
}

export function isUnauthorizedDriveError(err: unknown): boolean {
  return err instanceof DriveAuthError && (err.status === 401 || err.status === 403);
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new DriveAuthError('Please sign in first to access central school backups.', 401);
  }
  const idToken = await user.getIdToken();
  return {
    Authorization: `Bearer ${idToken}`,
    'Content-Type': 'application/json',
  };
}

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/* -------------------------------------------------------------------------- */
/*                   CENTRAL SCHOOL BACKEND DRIVE API CLIENT                  */
/* -------------------------------------------------------------------------- */

export async function fetchCentralDriveStatus(): Promise<CentralDriveStatusResponse> {
  if (isBackendUnreachableOnNative()) {
    return {
      configured: false,
      mode: 'unconfigured',
      folderName: SSA_BACKUP_FOLDER_NAME,
      folder: null,
      filesCount: 0,
      lastBackupAt: null,
      scheduler: {
        enabled: false,
        intervalHours: 24,
        running: false,
        lastRunAt: null,
        lastStatus: 'idle',
        lastError: null,
        nextRunAt: null,
        hasCachedSnapshot: false,
      },
      history: [],
    };
  }
  const headers = await getAuthHeaders();
  const res = await fetch(buildApiUrl('/api/drive/status'), { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 502) {
    throw new Error(data?.error || `Could not check central backup status (${res.status}).`);
  }
  return data as CentralDriveStatusResponse;
}

export async function listCentralDriveFiles(): Promise<{
  folder: { id: string; name: string; webViewLink?: string };
  files: DriveBackupFile[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(buildApiUrl('/api/drive/files'), { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Could not list central Drive backup files (${res.status}).`);
  }
  return {
    folder: data.folder,
    files: Array.isArray(data.files) ? data.files : [],
  };
}

export async function uploadCentralDriveBackup(
  fileName: string,
  mimeType: string,
  blob: Blob,
  overwriteConfirmed = false
): Promise<{ file: DriveBackupFile; overwritten: boolean }> {
  const headers = await getAuthHeaders();
  const contentBase64 = await blobToBase64(blob);
  const res = await fetch(buildApiUrl('/api/drive/backup'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ fileName, mimeType, contentBase64, overwriteConfirmed }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data?.existingFile) {
    throw new DriveConflictError(
      data?.error || `A file named "${fileName}" already exists.`,
      data.existingFile as DriveBackupFile
    );
  }
  if (!res.ok) {
    throw new Error(data?.error || `Central Drive backup failed (${res.status}).`);
  }
  return { file: data.file as DriveBackupFile, overwritten: Boolean(data.overwritten) };
}

export async function downloadCentralDriveFileText(fileId: string): Promise<string> {
  const headers = await getAuthHeaders();
  const res = await fetch(buildApiUrl(`/api/drive/files/${encodeURIComponent(fileId)}/download`), {
    headers: { Authorization: headers.Authorization },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `Could not download backup file (${res.status}).`);
  }
  return res.text();
}

export async function deleteCentralDriveFile(fileId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(buildApiUrl(`/api/drive/files/${encodeURIComponent(fileId)}`), {
    method: 'DELETE',
    headers: { Authorization: headers.Authorization },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `Could not delete backup file (${res.status}).`);
  }
}

export async function cacheSnapshotForCentralScheduler(jsonString: string): Promise<void> {
  if (isBackendUnreachableOnNative()) return;
  const headers = await getAuthHeaders();
  const res = await fetch(buildApiUrl('/api/drive/snapshot-cache'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonString }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Could not sync snapshot to central scheduler.');
  }
}

export async function triggerCentralScheduledBackup(): Promise<{
  ok: boolean;
  scheduler: CentralDriveSchedulerState;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(buildApiUrl('/api/drive/schedule/trigger'), {
    method: 'POST',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not run scheduled backup.');
  }
  return data;
}

/* -------------------------------------------------------------------------- */
/*          FOUNDER-ONLY DIRECT DRIVE FALLBACK (WHEN SERVER UNCONFIGURED)     */
/* -------------------------------------------------------------------------- */

async function handleDriveResponse(res: Response, actionLabel: string): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthError(
      'Your Google Drive session expired. Please reconnect Google Drive.',
      401
    );
  }
  if (!res.ok) {
    let detail = '';
    try {
      const json = await res.json();
      detail = json?.error?.message || '';
    } catch {
      detail = await res.text().catch(() => '');
    }
    if (res.status === 403 && detail.toLowerCase().includes('api has not been used')) {
      throw new DriveAuthError(
        'Google Drive API is not enabled yet for this Google Cloud project (rich-fortress-h01dl). Please enable Google Drive API in Google Cloud Console.',
        403
      );
    }
    if (res.status === 403) {
      throw new DriveAuthError(
        detail || `Google Drive permission denied while trying to ${actionLabel}. Please reconnect Google Drive.`,
        403
      );
    }
    throw new Error(detail || `Google Drive error (${res.status}) while trying to ${actionLabel}.`);
  }
  return res;
}

export async function findOrCreateBackupFolder(accessToken: string): Promise<{
  id: string;
  name: string;
  webViewLink?: string;
}> {
  const escapedName = SSA_BACKUP_FOLDER_NAME.replace(/'/g, "\\'");
  const query = encodeURIComponent(
    `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name,webViewLink)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(searchRes, 'find backup folder');
  const searchData = await searchRes.json();

  if (Array.isArray(searchData.files) && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await fetch(`${DRIVE_API_BASE}/files?fields=id,name,webViewLink`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: SSA_BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'Official cloud backups & report exports for STEPPING STONE ACADEMY, Begusarai.',
    }),
  });
  await handleDriveResponse(createRes, 'create backup folder');
  return createRes.json();
}

export async function listDriveBackups(
  accessToken: string,
  folderId: string
): Promise<DriveBackupFile[]> {
  const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await fetch(
    `${DRIVE_API_BASE}/files?q=${query}&orderBy=modifiedTime%20desc&pageSize=50&fields=files(id,name,mimeType,size,createdTime,modifiedTime,webViewLink)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(res, 'list backup files');
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadFileToDrive(
  accessToken: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  contentBlob: Blob,
  existingFileId?: string
): Promise<DriveBackupFile> {
  const metadata: Record<string, any> = {
    name: fileName,
    mimeType,
  };
  if (!existingFileId) {
    metadata.parents = [folderId];
  }

  const formData = new FormData();
  formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  formData.append('file', contentBlob, fileName);

  const url = existingFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,mimeType,size,createdTime,modifiedTime,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,createdTime,modifiedTime,webViewLink`;

  const res = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });
  await handleDriveResponse(res, existingFileId ? 'overwrite backup file' : 'upload backup file');
  return res.json();
}

export async function downloadDriveFileText(accessToken: string, fileId: string): Promise<string> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res, 'download backup file');
  return res.text();
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res, 'delete backup file');
}

export function formatDriveFileSize(sizeStr?: string): string {
  const bytes = Number(sizeStr || 0);
  if (!bytes || isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
