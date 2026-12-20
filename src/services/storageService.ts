import {
  ref,
  uploadBytes,
  uploadString,
  getDownloadURL,
  deleteObject,
  listAll,
  getMetadata,
} from 'firebase/storage';
import { storage } from '../firebase';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_BACKUP_BYTES = 25 * 1024 * 1024; // 25 MB

export const SSA_STORAGE_BACKUP_FOLDER = 'school_backups/STEPPING_STONE_ACADEMY_BACKUP';

const ALLOWED_DOC_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

const ALLOWED_BACKUP_TYPES = [
  'application/json',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/pdf',
];

function sanitizePathSegment(input: string): string {
  return (input || 'unknown')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 100);
}

export interface StorageUploadResult {
  url: string;
  storagePath: string;
}

export interface FirebaseBackupFile {
  name: string;
  storagePath: string;
  contentType: string;
  size: number;
  updated: string;
  downloadUrl: string;
  uploadedBy?: string;
  backupType?: string;
}

export class StorageConflictError extends Error {
  existingFile: FirebaseBackupFile;
  constructor(message: string, existingFile: FirebaseBackupFile) {
    super(message);
    this.name = 'StorageConflictError';
    this.existingFile = existingFile;
  }
}

export function formatStorageError(err: any): string {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  switch (code) {
    case 'storage/unauthorized':
      return 'Firebase Storage permission denied. Please publish storage.rules in Firebase Console → Storage → Rules and sign in with an authorized Admin account.';
    case 'storage/bucket-not-found':
      return 'Firebase Storage is not enabled yet. Open Firebase Console → Build → Storage → Click "Get started" to enable it.';
    case 'storage/canceled':
      return 'Upload was cancelled. Please try again.';
    case 'storage/retry-limit-exceeded':
      return 'Network timeout during upload. Please check your internet connection and retry.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota reached. Contact the school administrator or delete old backups.';
    default:
      if (msg.toLowerCase().includes('network')) {
        return 'Internet connection interrupted. Please reconnect and retry.';
      }
      return msg || 'Firebase Storage error occurred. Please try again.';
  }
}

export function formatStorageFileSize(bytes?: number): string {
  const size = Number(bytes || 0);
  if (!size || isNaN(size)) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Uploads a student profile photo (File or base64 data URL) to Firebase Storage.
 * Reuses the single initialized Firebase app via src/firebase.ts.
 */
export async function uploadStudentPhoto(
  studentKey: string,
  fileOrDataUrl: File | string
): Promise<StorageUploadResult> {
  const safeKey = sanitizePathSegment(studentKey);
  const path = `students/${safeKey}/photo_${Date.now()}.jpg`;
  const storageRef = ref(storage, path);

  if (typeof fileOrDataUrl === 'string') {
    await uploadString(storageRef, fileOrDataUrl, 'data_url', {
      contentType: 'image/jpeg',
    });
  } else {
    if (!fileOrDataUrl.type.startsWith('image/')) {
      throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
    }
    if (fileOrDataUrl.size > MAX_PHOTO_BYTES) {
      throw new Error('Student photo must be smaller than 5 MB.');
    }
    await uploadBytes(storageRef, fileOrDataUrl, {
      contentType: fileOrDataUrl.type || 'image/jpeg',
    });
  }

  const url = await getDownloadURL(storageRef);
  return { url, storagePath: path };
}

/**
 * Uploads a student verification document (PDF/image) to Firebase Storage.
 */
export async function uploadStudentDocument(
  studentKey: string,
  file: File
): Promise<StorageUploadResult> {
  if (!ALLOWED_DOC_TYPES.includes(file.type)) {
    throw new Error('Only PDF, JPG, PNG, or WebP verification documents are allowed.');
  }
  if (file.size > MAX_DOC_BYTES) {
    throw new Error(`"${file.name}" exceeds the 10 MB Firebase Storage limit.`);
  }

  const safeKey = sanitizePathSegment(studentKey);
  const safeName = sanitizePathSegment(file.name);
  const path = `students/${safeKey}/documents/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);

  await uploadBytes(storageRef, file, {
    contentType: file.type,
    customMetadata: {
      originalName: file.name,
      uploadedAt: new Date().toISOString(),
    },
  });

  const url = await getDownloadURL(storageRef);
  return { url, storagePath: path };
}

export async function deleteStoredFile(storagePath: string): Promise<void> {
  if (!storagePath) return;
  const storageRef = ref(storage, storagePath);
  await deleteObject(storageRef);
}

/* -------------------------------------------------------------------------- */
/*       ZERO-SECRET CENTRAL SCHOOL BACKUP (FIREBASE AUTH + STORAGE)          */
/* -------------------------------------------------------------------------- */

/**
 * Lists all central school backups & Excel/PDF reports stored in Firebase Storage.
 */
export async function listSchoolBackupsFromStorage(): Promise<FirebaseBackupFile[]> {
  const folderRef = ref(storage, SSA_STORAGE_BACKUP_FOLDER);
  const listing = await listAll(folderRef);

  const items = await Promise.all(
    listing.items.map(async (itemRef) => {
      try {
        const [meta, downloadUrl] = await Promise.all([
          getMetadata(itemRef),
          getDownloadURL(itemRef),
        ]);
        return {
          name: itemRef.name,
          storagePath: itemRef.fullPath,
          contentType: meta.contentType || 'application/octet-stream',
          size: Number(meta.size || 0),
          updated: meta.updated || meta.timeCreated || '',
          downloadUrl,
          uploadedBy: meta.customMetadata?.uploadedBy,
          backupType: meta.customMetadata?.backupType || 'manual',
        } as FirebaseBackupFile;
      } catch {
        return null;
      }
    })
  );

  return items
    .filter((x): x is FirebaseBackupFile => x !== null)
    .sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
}

/**
 * Uploads a central school backup/report file to Firebase Storage.
 * No OAuth Client ID, Client Secret, or Refresh Token required!
 * Throws StorageConflictError if the same filename exists and overwriteConfirmed is false.
 */
export async function uploadSchoolBackupToStorage(
  fileName: string,
  mimeType: string,
  blob: Blob,
  options: {
    uploadedBy?: string;
    backupType?: 'manual' | 'auto_daily';
    overwriteConfirmed?: boolean;
  } = {}
): Promise<FirebaseBackupFile> {
  if (!ALLOWED_BACKUP_TYPES.includes(mimeType)) {
    throw new Error('Only JSON, Excel (.xlsx), or PDF backup files are supported.');
  }
  if (blob.size <= 0 || blob.size > MAX_BACKUP_BYTES) {
    throw new Error('Backup file must be between 1 byte and 25 MB.');
  }

  const safeName = sanitizePathSegment(fileName);
  const fullPath = `${SSA_STORAGE_BACKUP_FOLDER}/${safeName}`;
  const storageRef = ref(storage, fullPath);

  if (!options.overwriteConfirmed) {
    try {
      const existingMeta = await getMetadata(storageRef);
      const existingUrl = await getDownloadURL(storageRef).catch(() => '');
      throw new StorageConflictError(
        `A backup named "${safeName}" already exists in Firebase Cloud Storage.`,
        {
          name: safeName,
          storagePath: fullPath,
          contentType: existingMeta.contentType || mimeType,
          size: Number(existingMeta.size || 0),
          updated: existingMeta.updated || existingMeta.timeCreated || '',
          downloadUrl: existingUrl,
          uploadedBy: existingMeta.customMetadata?.uploadedBy,
          backupType: existingMeta.customMetadata?.backupType,
        }
      );
    } catch (err: any) {
      if (err instanceof StorageConflictError) throw err;
      // Only ignore object-not-found; propagate real permission/network errors
      if (err?.code && err.code !== 'storage/object-not-found') {
        throw err;
      }
    }
  }

  const snapshot = await uploadBytes(storageRef, blob, {
    contentType: mimeType,
    customMetadata: {
      uploadedBy: (options.uploadedBy || 'Authorized Admin').slice(0, 80),
      backupType: options.backupType || 'manual',
      savedAt: new Date().toISOString(),
    },
  });

  const [meta, downloadUrl] = await Promise.all([
    getMetadata(snapshot.ref),
    getDownloadURL(snapshot.ref),
  ]);

  return {
    name: snapshot.ref.name,
    storagePath: snapshot.ref.fullPath,
    contentType: meta.contentType || mimeType,
    size: Number(meta.size || blob.size),
    updated: meta.updated || meta.timeCreated || new Date().toISOString(),
    downloadUrl,
    uploadedBy: meta.customMetadata?.uploadedBy,
    backupType: meta.customMetadata?.backupType,
  };
}

/**
 * Downloads backup JSON contents directly from Firebase Storage for safe merge restore.
 */
export async function downloadSchoolBackupTextFromStorage(storagePath: string): Promise<string> {
  const storageRef = ref(storage, storagePath);
  const url = await getDownloadURL(storageRef);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not download backup file (${res.status}).`);
  }
  return res.text();
}

/**
 * Deletes a central school backup file from Firebase Storage (Founder ONLY per storage.rules).
 */
export async function deleteSchoolBackupFromStorage(storagePath: string): Promise<void> {
  const storageRef = ref(storage, storagePath);
  await deleteObject(storageRef);
}

/**
 * Automatically uploads one daily backup JSON to Firebase Storage when an Admin opens the app.
 * Never throws or blocks the UI if Storage isn't enabled yet or device is offline.
 */
export async function ensureDailyAutoStorageBackup(
  uploadedBy: string,
  buildJson: () => Promise<string>
): Promise<boolean> {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const markerKey = 'ssa_last_fb_storage_backup_date';
    if (localStorage.getItem(markerKey) === todayStr) {
      return false;
    }
    const fileName = `SSA_AutoBackup_${todayStr}.json`;
    const fullPath = `${SSA_STORAGE_BACKUP_FOLDER}/${fileName}`;
    try {
      await getMetadata(ref(storage, fullPath));
      localStorage.setItem(markerKey, todayStr);
      return false;
    } catch (err: any) {
      if (err?.code && err.code !== 'storage/object-not-found') {
        return false;
      }
    }
    const jsonStr = await buildJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    await uploadSchoolBackupToStorage(fileName, 'application/json', blob, {
      uploadedBy,
      backupType: 'auto_daily',
      overwriteConfirmed: true,
    });
    localStorage.setItem(markerKey, todayStr);
    return true;
  } catch {
    return false;
  }
}
