import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

// Central school Firebase project constants (public identifiers — never private secrets)
const FIREBASE_PROJECT_ID = 'rich-fortress-h01dl';
const FIRESTORE_DATABASE_ID = 'ai-studio-steppingstoneaca-6fab4f90-b0ad-4737-8f5e-efbcdaf2cd35';
const BACKUP_FOLDER_NAME = (process.env.GOOGLE_DRIVE_FOLDER_NAME || 'STEPPING STONE ACADEMY BACKUP').trim();
const BACKUP_INTERVAL_HOURS = Math.max(1, Math.min(168, Number(process.env.BACKUP_INTERVAL_HOURS || 24) || 24));

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const FOUNDER_EMAILS = new Set([
  'satyam022kr@gmail.com',
  'aryanraj.sonu@steppingstone.edu',
  'aryanraj.sonu@gmail.com',
]);

const ALLOWED_BACKUP_MIME_TYPES = new Set([
  'application/json',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/pdf',
]);

const FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,128}$/;

interface DecodedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  phoneNumber?: string;
  name?: string;
  rawToken: string;
}

interface BackupHistoryEntry {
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

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

// Strict in-memory caches (never persisted to disk or exposed to frontend)
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedDriveToken: { token: string; expiresAt: number } | null = null;
let cachedFolder: { id: string; name: string; webViewLink?: string } | null = null;
let backupHistory: BackupHistoryEntry[] = [];

// Latest snapshot JSON kept strictly in RAM for automatic scheduled backend backups
let scheduledSnapshotCache: { jsonString: string; updatedAt: string; updatedBy: string } | null = null;
let schedulerState: {
  enabled: boolean;
  intervalHours: number;
  running: boolean;
  lastRunAt: string | null;
  lastStatus: 'idle' | 'success' | 'failed' | 'skipped_no_snapshot';
  lastError: string | null;
  nextRunAt: string | null;
} = {
  enabled: false,
  intervalHours: BACKUP_INTERVAL_HOURS,
  running: false,
  lastRunAt: null,
  lastStatus: 'idle',
  lastError: null,
  nextRunAt: null,
};

function getDriveAuthMode(): 'oauth_refresh' | 'service_account' | 'unconfigured' {
  if (
    process.env.GOOGLE_OAUTH_CLIENT_ID &&
    process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
    process.env.GOOGLE_DRIVE_REFRESH_TOKEN
  ) {
    return 'oauth_refresh';
  }
  if (process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON) {
    return 'service_account';
  }
  return 'unconfigured';
}

function recordHistory(entry: Omit<BackupHistoryEntry, 'id' | 'timestamp'>): BackupHistoryEntry {
  const full: BackupHistoryEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  backupHistory = [full, ...backupHistory].slice(0, 40);
  return full;
}

function sanitizeFileName(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[/\\:*?"<>|\u0000-\u001F]/g, '_')
    .trim()
    .slice(0, 120);
  return cleaned || `SSA_Backup_${new Date().toISOString().split('T')[0]}.json`;
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function bufferToBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries transient network errors, HTTP 429, and 5xx responses with exponential backoff.
 */
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  attempts = 3
): Promise<globalThis.Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, init);
      if (res.status === 429 || res.status >= 500) {
        if (i < attempts - 1) {
          await sleep(600 * Math.pow(2, i));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) {
        await sleep(600 * Math.pow(2, i));
        continue;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network error communicating with Google APIs.');
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const res = await fetchWithRetry(FIREBASE_CERTS_URL, { method: 'GET' }, 2);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public signing certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.max(300, Number(maxAgeMatch[1])) : 3600;
  cachedCerts = { certs, expiresAt: now + ttlSec * 1000 };
  return certs;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using RS256 and Google's public x509 certs.
 * Works on any Firebase project tier without requiring Admin SDK IAM keys.
 */
async function verifyFirebaseIdToken(idToken: string): Promise<DecodedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signing algorithm.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown token signing key. Please sign in again.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(certPem, base64UrlToBuffer(signatureB64));
  if (!validSig) {
    throw new Error('Invalid authentication token signature.');
  }

  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as Record<string, unknown>;
  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch.');
  }
  if (payload.iss !== expectedIss) {
    throw new Error('Token issuer mismatch.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Session expired. Please sign in again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Invalid token issued-at timestamp.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new Error('Token missing subject claim.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.toLowerCase().trim() : undefined,
    emailVerified: payload.email_verified === true,
    phoneNumber: typeof payload.phone_number === 'string' ? payload.phone_number.trim() : undefined,
    name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
    rawToken: idToken,
  };
}

function isFounderToken(decoded: DecodedFirebaseToken): boolean {
  return Boolean(decoded.email && decoded.emailVerified && FOUNDER_EMAILS.has(decoded.email));
}

function getFirestoreStringField(docJson: any, field: string): string {
  const val = docJson?.fields?.[field];
  if (val && typeof val.stringValue === 'string') return val.stringValue.trim();
  return '';
}

/**
 * Checks whether the verified caller is an active Admin (Slot 1, 2, or 3)
 * by forwarding the caller's own verified Firebase ID token to Firestore REST API
 * so firestore.rules are strictly enforced with zero IAM elevation.
 */
async function checkAuthorizedAdmin(
  decoded: DecodedFirebaseToken
): Promise<{ isAdmin: boolean; isFounder: boolean; displayName: string }> {
  if (isFounderToken(decoded)) {
    return {
      isAdmin: true,
      isFounder: true,
      displayName: decoded.name || decoded.email || 'Founder (Aryan Raj)',
    };
  }

  const baseUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/admins`;
  const callerEmail = decoded.email || '';
  const callerPhone = decoded.phoneNumber || '';

  for (const slotDoc of ['slot_1', 'slot_2', 'slot_3']) {
    try {
      const res = await fetch(`${baseUrl}/${slotDoc}`, {
        headers: { Authorization: `Bearer ${decoded.rawToken}` },
      });
      if (!res.ok) continue;
      const docJson = await res.json();
      const status = getFirestoreStringField(docJson, 'status').toLowerCase();
      if (status === 'inactive') continue;

      const docUid = getFirestoreStringField(docJson, 'uid');
      const docEmail = getFirestoreStringField(docJson, 'email').toLowerCase();
      const docPhone = getFirestoreStringField(docJson, 'phoneE164') || getFirestoreStringField(docJson, 'phone');
      const displayName = getFirestoreStringField(docJson, 'displayName') || decoded.name || callerEmail || callerPhone || 'Authorized Admin';

      const uidMatch = Boolean(docUid && docUid === decoded.uid);
      const emailMatch = Boolean(decoded.emailVerified && callerEmail && docEmail && callerEmail === docEmail);
      const phoneMatch = Boolean(callerPhone && docPhone && callerPhone === docPhone);

      if (uidMatch || emailMatch || phoneMatch) {
        return {
          isAdmin: true,
          isFounder: slotDoc === 'slot_1',
          displayName,
        };
      }
    } catch {
      // Ignore single-slot failure and continue checking remaining slots
    }
  }

  return { isAdmin: false, isFounder: false, displayName: decoded.name || '' };
}

interface AuthedRequest extends Request {
  user?: DecodedFirebaseToken;
  isFounder?: boolean;
  adminName?: string;
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  try {
    const decoded = await verifyFirebaseIdToken(match[1]);
    const roleCheck = await checkAuthorizedAdmin(decoded);
    if (!roleCheck.isAdmin) {
      res.status(403).json({
        error: 'Access denied. Central school backups are restricted to authorized Stepping Stone Academy administrators.',
      });
      return;
    }
    req.user = decoded;
    req.isFounder = roleCheck.isFounder;
    req.adminName = roleCheck.displayName;
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid session.';
    res.status(401).json({ error: msg });
  }
}

function requireFounder(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.isFounder) {
    res.status(403).json({
      error: 'Only the Founder / Super Admin (Slot 1) can delete central school Google Drive backups.',
    });
    return;
  }
  next();
}

/**
 * Exchanges server-side OAuth refresh token OR service account JWT for a short-lived Google Drive access token.
 * Credentials are NEVER sent to the client.
 */
async function getCentralDriveAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedDriveToken && cachedDriveToken.expiresAt > now + 60_000) {
    return cachedDriveToken.token;
  }

  const mode = getDriveAuthMode();
  if (mode === 'oauth_refresh') {
    const body = new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || '',
      refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '',
      grant_type: 'refresh_token',
    });
    const res = await fetchWithRetry(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Central Google Drive OAuth refresh failed (${res.status}). ${text.slice(0, 180)}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    cachedDriveToken = {
      token: data.access_token,
      expiresAt: now + Math.max(300, (data.expires_in || 3600) - 60) * 1000,
    };
    return data.access_token;
  }

  if (mode === 'service_account') {
    let sa: ServiceAccountCreds;
    try {
      sa = JSON.parse(process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON || '{}') as ServiceAccountCreds;
    } catch {
      throw new Error('GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON is not valid JSON.');
    }
    if (!sa.client_email || !sa.private_key) {
      throw new Error('Service account JSON must contain client_email and private_key.');
    }
    const tokenUri = sa.token_uri || GOOGLE_TOKEN_URL;
    const iat = Math.floor(now / 1000);
    const exp = iat + 3600;
    const jwtHeader = bufferToBase64Url(Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
    const jwtClaim = bufferToBase64Url(
      Buffer.from(
        JSON.stringify({
          iss: sa.client_email,
          scope: 'https://www.googleapis.com/auth/drive',
          aud: tokenUri,
          exp,
          iat,
        })
      )
    );
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${jwtHeader}.${jwtClaim}`);
    signer.end();
    const signature = bufferToBase64Url(signer.sign(sa.private_key.replace(/\\n/g, '\n')));
    const assertion = `${jwtHeader}.${jwtClaim}.${signature}`;

    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    });
    const res = await fetchWithRetry(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Service account Google Drive auth failed (${res.status}). ${text.slice(0, 180)}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    cachedDriveToken = {
      token: data.access_token,
      expiresAt: now + Math.max(300, (data.expires_in || 3600) - 60) * 1000,
    };
    return data.access_token;
  }

  throw new Error('Central school Google Drive credentials are not configured on the server yet.');
}

async function ensureCentralBackupFolder(accessToken: string): Promise<{
  id: string;
  name: string;
  webViewLink?: string;
}> {
  if (cachedFolder) {
    return cachedFolder;
  }
  const escaped = BACKUP_FOLDER_NAME.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `name = '${escaped}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetchWithRetry(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=5`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!searchRes.ok) {
    throw new Error(`Could not query Google Drive backup folder (${searchRes.status}).`);
  }
  const searchData = (await searchRes.json()) as {
    files?: { id: string; name: string; webViewLink?: string }[];
  };
  if (Array.isArray(searchData.files) && searchData.files.length > 0) {
    cachedFolder = searchData.files[0];
    return cachedFolder;
  }

  const createRes = await fetchWithRetry(`${DRIVE_API_BASE}/files?fields=id,name,webViewLink`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'Central official backup storage for STEPPING STONE ACADEMY, Hemra Chauk, Begusarai.',
    }),
  });
  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Could not create "${BACKUP_FOLDER_NAME}" folder (${createRes.status}). ${errText.slice(0, 160)}`);
  }
  cachedFolder = (await createRes.json()) as { id: string; name: string; webViewLink?: string };
  return cachedFolder;
}

async function listCentralFolderFiles(accessToken: string, folderId: string) {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await fetchWithRetry(
    `${DRIVE_API_BASE}/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=50&fields=files(id,name,mimeType,size,createdTime,modifiedTime,webViewLink)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`Could not list backup files (${res.status}).`);
  }
  const data = (await res.json()) as { files?: any[] };
  return Array.isArray(data.files) ? data.files : [];
}

async function uploadMultipartToDrive(
  accessToken: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  contentBuffer: Buffer,
  existingFileId?: string
) {
  const boundary = `ssa_boundary_${crypto.randomBytes(8).toString('hex')}`;
  const metadata: Record<string, any> = { name: fileName, mimeType };
  if (!existingFileId) {
    metadata.parents = [folderId];
  }

  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    'utf8'
  );
  const ending = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  const body = Buffer.concat([preamble, contentBuffer, ending]);

  const url = existingFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,mimeType,size,createdTime,modifiedTime,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,createdTime,modifiedTime,webViewLink`;

  const res = await fetchWithRetry(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive upload failed (${res.status}). ${errText.slice(0, 180)}`);
  }
  return (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    createdTime?: string;
    modifiedTime?: string;
    webViewLink?: string;
  };
}

async function runScheduledCentralBackup(triggeredBy = 'Automatic Server Scheduler'): Promise<void> {
  const mode = getDriveAuthMode();
  if (mode === 'unconfigured') return;
  if (schedulerState.running) return;

  schedulerState.running = true;
  schedulerState.lastRunAt = new Date().toISOString();

  if (!scheduledSnapshotCache) {
    schedulerState.lastStatus = 'skipped_no_snapshot';
    schedulerState.lastError = 'Waiting for an authorized Admin session to sync the latest school snapshot.';
    schedulerState.running = false;
    schedulerState.nextRunAt = new Date(Date.now() + BACKUP_INTERVAL_HOURS * 3600_000).toISOString();
    return;
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `SSA_AutoBackup_${dateStamp}.json`;
  const buf = Buffer.from(scheduledSnapshotCache.jsonString, 'utf8');

  try {
    const accessToken = await getCentralDriveAccessToken();
    const folder = await ensureCentralBackupFolder(accessToken);
    const files = await listCentralFolderFiles(accessToken, folder.id);
    const existing = files.find((f) => f.name === fileName);
    // Scheduled backups create a timestamped copy instead of silently overwriting an existing file
    const targetName = existing
      ? `SSA_AutoBackup_${dateStamp}_${new Date().toISOString().slice(11, 16).replace(':', '')}.json`
      : fileName;
    const saved = await uploadMultipartToDrive(accessToken, folder.id, targetName, 'application/json', buf);
    recordHistory({
      fileName: saved.name,
      mimeType: 'application/json',
      sizeBytes: buf.length,
      type: 'scheduled',
      status: 'success',
      triggeredBy,
      driveFileId: saved.id,
    });
    schedulerState.lastStatus = 'success';
    schedulerState.lastError = null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Scheduled backup failed.';
    recordHistory({
      fileName,
      mimeType: 'application/json',
      sizeBytes: buf.length,
      type: 'scheduled',
      status: 'failed',
      triggeredBy,
      error: msg,
    });
    schedulerState.lastStatus = 'failed';
    schedulerState.lastError = msg;
  } finally {
    schedulerState.running = false;
    schedulerState.nextRunAt = new Date(Date.now() + BACKUP_INTERVAL_HOURS * 3600_000).toISOString();
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '15mb' }));

  // Basic security headers on API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Public health check (contains zero secrets or school data)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'stepping-stone-academy-server',
      driveConfigured: getDriveAuthMode() !== 'unconfigured',
    });
  });

  // Central Drive status (Authorized Admins only)
  app.get('/api/drive/status', requireAdmin, async (_req: AuthedRequest, res: Response) => {
    const mode = getDriveAuthMode();
    if (mode === 'unconfigured') {
      res.json({
        configured: false,
        mode,
        folderName: BACKUP_FOLDER_NAME,
        folder: null,
        filesCount: 0,
        lastBackupAt: null,
        scheduler: { ...schedulerState, enabled: false, hasCachedSnapshot: Boolean(scheduledSnapshotCache) },
        history: backupHistory.slice(0, 15),
      });
      return;
    }

    try {
      const accessToken = await getCentralDriveAccessToken();
      const folder = await ensureCentralBackupFolder(accessToken);
      const files = await listCentralFolderFiles(accessToken, folder.id);
      const lastBackupAt = files.length > 0 ? files[0].modifiedTime || files[0].createdTime || null : null;
      res.json({
        configured: true,
        mode,
        folderName: BACKUP_FOLDER_NAME,
        folder,
        filesCount: files.length,
        lastBackupAt,
        scheduler: {
          ...schedulerState,
          enabled: true,
          hasCachedSnapshot: Boolean(scheduledSnapshotCache),
          snapshotUpdatedAt: scheduledSnapshotCache?.updatedAt || null,
        },
        history: backupHistory.slice(0, 20),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach central Google Drive.';
      res.status(502).json({
        configured: true,
        mode,
        folderName: BACKUP_FOLDER_NAME,
        error: msg,
        scheduler: { ...schedulerState, enabled: true, hasCachedSnapshot: Boolean(scheduledSnapshotCache) },
        history: backupHistory.slice(0, 20),
      });
    }
  });

  // List files inside central STEPPING STONE ACADEMY BACKUP folder
  app.get('/api/drive/files', requireAdmin, async (_req: AuthedRequest, res: Response) => {
    if (getDriveAuthMode() === 'unconfigured') {
      res.status(503).json({ error: 'Central school Google Drive is not configured yet.' });
      return;
    }
    try {
      const accessToken = await getCentralDriveAccessToken();
      const folder = await ensureCentralBackupFolder(accessToken);
      const files = await listCentralFolderFiles(accessToken, folder.id);
      res.json({ folder, files });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to list backup files.';
      res.status(502).json({ error: msg });
    }
  });

  // Upload manual backup/report to central STEPPING STONE ACADEMY BACKUP folder
  // Enforces server-side 409 Conflict unless overwriteConfirmed === true
  app.post('/api/drive/backup', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (getDriveAuthMode() === 'unconfigured') {
      res.status(503).json({ error: 'Central school Google Drive is not configured yet.' });
      return;
    }
    const rawFileName = req.body?.fileName;
    const mimeType = String(req.body?.mimeType || '');
    const contentBase64 = typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';
    const overwriteConfirmed = req.body?.overwriteConfirmed === true;

    if (!ALLOWED_BACKUP_MIME_TYPES.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported backup file type.' });
      return;
    }
    if (!contentBase64) {
      res.status(400).json({ error: 'Backup payload is empty.' });
      return;
    }

    const fileName = sanitizeFileName(String(rawFileName || ''));
    const contentBuffer = Buffer.from(contentBase64, 'base64');
    if (contentBuffer.length === 0 || contentBuffer.length > 12 * 1024 * 1024) {
      res.status(400).json({ error: 'Backup payload size must be between 1 byte and 12 MB.' });
      return;
    }

    try {
      const accessToken = await getCentralDriveAccessToken();
      const folder = await ensureCentralBackupFolder(accessToken);
      const files = await listCentralFolderFiles(accessToken, folder.id);
      const existing = files.find((f) => f.name === fileName);

      if (existing && !overwriteConfirmed) {
        res.status(409).json({
          code: 'FILE_EXISTS',
          error: `A file named "${fileName}" already exists in ${BACKUP_FOLDER_NAME}. Please confirm overwrite.`,
          existingFile: existing,
        });
        return;
      }

      const saved = await uploadMultipartToDrive(
        accessToken,
        folder.id,
        fileName,
        mimeType,
        contentBuffer,
        existing?.id
      );

      // Keep latest JSON backup cached in RAM for automatic scheduled runs
      if (mimeType === 'application/json') {
        scheduledSnapshotCache = {
          jsonString: contentBuffer.toString('utf8'),
          updatedAt: new Date().toISOString(),
          updatedBy: req.adminName || 'Authorized Admin',
        };
      }

      recordHistory({
        fileName: saved.name,
        mimeType,
        sizeBytes: contentBuffer.length,
        type: existing ? 'overwrite' : 'manual',
        status: 'success',
        triggeredBy: req.adminName || 'Authorized Admin',
        driveFileId: saved.id,
      });

      res.json({ ok: true, file: saved, overwritten: Boolean(existing) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Central Drive upload failed.';
      recordHistory({
        fileName,
        mimeType,
        sizeBytes: contentBuffer.length,
        type: 'manual',
        status: 'failed',
        triggeredBy: req.adminName || 'Authorized Admin',
        error: msg,
      });
      res.status(502).json({ error: msg });
    }
  });

  // Download backup JSON text from central Drive for safe merge restore
  app.get('/api/drive/files/:fileId/download', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (getDriveAuthMode() === 'unconfigured') {
      res.status(503).json({ error: 'Central school Google Drive is not configured yet.' });
      return;
    }
    const fileId = String(req.params.fileId || '');
    if (!FILE_ID_PATTERN.test(fileId)) {
      res.status(400).json({ error: 'Invalid Google Drive file identifier.' });
      return;
    }
    try {
      const accessToken = await getCentralDriveAccessToken();
      const driveRes = await fetchWithRetry(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!driveRes.ok) {
        throw new Error(`Could not download backup file (${driveRes.status}).`);
      }
      const text = await driveRes.text();
      res.type('application/json').send(text);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to download backup file.';
      res.status(502).json({ error: msg });
    }
  });

  // Delete backup file (Founder / Super Admin ONLY)
  app.delete('/api/drive/files/:fileId', requireAdmin, requireFounder, async (req: AuthedRequest, res: Response) => {
    if (getDriveAuthMode() === 'unconfigured') {
      res.status(503).json({ error: 'Central school Google Drive is not configured yet.' });
      return;
    }
    const fileId = String(req.params.fileId || '');
    if (!FILE_ID_PATTERN.test(fileId)) {
      res.status(400).json({ error: 'Invalid Google Drive file identifier.' });
      return;
    }
    try {
      const accessToken = await getCentralDriveAccessToken();
      const driveRes = await fetchWithRetry(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!driveRes.ok && driveRes.status !== 204) {
        throw new Error(`Could not delete file from Google Drive (${driveRes.status}).`);
      }
      recordHistory({
        fileName: `File ID: ${fileId}`,
        mimeType: 'application/octet-stream',
        sizeBytes: 0,
        type: 'delete',
        status: 'success',
        triggeredBy: req.adminName || 'Founder',
        driveFileId: fileId,
      });
      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete backup file.';
      res.status(502).json({ error: msg });
    }
  });

  // Admin clients push the latest JSON snapshot in memory so the server scheduler can back it up automatically
  app.post('/api/drive/snapshot-cache', requireAdmin, (req: AuthedRequest, res: Response) => {
    const jsonString = typeof req.body?.jsonString === 'string' ? req.body.jsonString : '';
    if (!jsonString || jsonString.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Invalid snapshot payload.' });
      return;
    }
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed?.school !== 'STEPPING STONE ACADEMY' || !parsed?.data) {
        res.status(400).json({ error: 'Snapshot must be a valid STEPPING STONE ACADEMY backup.' });
        return;
      }
      scheduledSnapshotCache = {
        jsonString,
        updatedAt: new Date().toISOString(),
        updatedBy: req.adminName || 'Authorized Admin',
      };
      res.json({ ok: true, updatedAt: scheduledSnapshotCache.updatedAt });
    } catch {
      res.status(400).json({ error: 'Snapshot JSON could not be parsed.' });
    }
  });

  // Manually trigger or retry the scheduled central backup job (Admin only)
  app.post('/api/drive/schedule/trigger', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (getDriveAuthMode() === 'unconfigured') {
      res.status(503).json({ error: 'Central school Google Drive is not configured yet.' });
      return;
    }
    await runScheduledCentralBackup(req.adminName || 'Manual Scheduler Run');
    res.json({ ok: schedulerState.lastStatus === 'success', scheduler: schedulerState });
  });

  // Block unknown /api routes cleanly
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Configure automatic scheduled central backup timer when server credentials exist
  if (getDriveAuthMode() !== 'unconfigured') {
    schedulerState.enabled = true;
    schedulerState.nextRunAt = new Date(Date.now() + BACKUP_INTERVAL_HOURS * 3600_000).toISOString();
    setInterval(() => {
      runScheduledCentralBackup('Automatic Server Scheduler').catch(() => {});
    }, BACKUP_INTERVAL_HOURS * 3600_000).unref();
  }

  // Mount Vite middleware in development, or serve built dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8 still emits transport.connect(...) inside /@vite/client even when ws: false.
    // Intercept /@vite/client so CSS updateStyle/removeStyle helpers keep working without
    // opening a failing WebSocket connection in AI Studio / reverse-proxy environments.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    // Prevent stale browser caches or dev SW scripts from calling import.meta.hot.send()
    app.get('/@vite-plugin-pwa/pwa-entry-point-loaded', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send('export default function registerDevSW() {}\n');
    });

    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(
      `Stepping Stone Academy server listening on http://${HOST}:${PORT} (${isProd ? 'production' : 'development'}, drive=${getDriveAuthMode()})`
    );
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
