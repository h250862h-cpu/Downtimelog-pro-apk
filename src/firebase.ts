import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  CollectionReference,
  collection,
  doc,
  DocumentData,
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  onSnapshot,
  query,
  Query,
  QuerySnapshot,
  setDoc,
  setLogLevel,
  terminate,
  where,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';
import {
  FULL_ADMIN_PERMISSIONS,
  getDefaultPermissionsForRole,
  PlantRole,
  PlantUserAccount,
  UserPermissions,
  ZERO_PERMISSIONS,
} from './types';

/**
 * Purges stale Firestore SDK multi-tab/query-target localStorage keys (`firestore_*`)
 * that otherwise fill mobile WebView 5MB storage quotas and trigger `b815` crashes.
 * Never deletes active plant records or pending outbox sync queues.
 */
export function purgeStaleFirestoreLocalStorageKeys(forceAll: boolean = false): number {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let cleared = 0;
  try {
    const keys = Object.keys(window.localStorage);
    const now = Date.now();
    const STALE_CLIENT_MS = 2 * 60 * 1000;
    let hasLiveActiveClient = false;

    for (const key of keys) {
      if (!key.startsWith('firestore_clients_')) continue;
      let isStale = forceAll;
      if (!isStale) {
        try {
          const raw = window.localStorage.getItem(key);
          const parsed = raw ? (JSON.parse(raw) as { updateTimeMs?: number }) : null;
          const updatedAt = typeof parsed?.updateTimeMs === 'number' ? parsed.updateTimeMs : 0;
          if (!updatedAt || now - updatedAt > STALE_CLIENT_MS) {
            isStale = true;
          } else {
            hasLiveActiveClient = true;
          }
        } catch {
          isStale = true;
        }
      }
      if (isStale) {
        window.localStorage.removeItem(key);
        cleared++;
      }
    }

    if (forceAll || !hasLiveActiveClient) {
      for (const key of keys) {
        if (
          !key.startsWith('firestore_clients_') &&
          (key.startsWith('firestore_') ||
            key.startsWith('firestore/') ||
            key.startsWith('lgplast_fs_meta_'))
        ) {
          window.localStorage.removeItem(key);
          cleared++;
        }
      }
    }
  } catch {}
  return cleared;
}

/**
 * Frees strictly non-critical/read-only cache headroom before auth or login when
 * localStorage is near the mobile ~5MB limit, without removing unsynced plant entries.
 */
export function ensureLocalStorageHeadroomForAuth(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  purgeStaleFirestoreLocalStorageKeys();
  try {
    let totalChars = 0;
    const entries: { key: string; len: number }[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const v = window.localStorage.getItem(k) || '';
      const len = k.length + v.length;
      totalChars += len;
      entries.push({ key: k, len });
    }
    if (totalChars > 1_800_000) {
      for (const item of entries) {
        if (item.key.startsWith('lgplast_push_notified_keys_') && item.len > 4_000) {
          window.localStorage.removeItem(item.key);
          totalChars -= item.len;
        }
      }
    }
    if (totalChars > 2_000_000) {
      const evictableIfNoPending: Array<[string, string | null]> = [
        ['lgplast_hist_dispatch_uploads_v1', 'lgplast_hist_dispatch_pending_v1'],
        ['lgplast_attendance_v1', 'lgplast_attendance_pending_v1'],
        ['lgplast_scrap_sales_v1', 'lgplast_scrap_sales_pending_v1'],
      ];
      for (const [cacheKey, pendingKey] of evictableIfNoPending) {
        if (totalChars <= 1_800_000) break;
        const pendingRaw = pendingKey ? window.localStorage.getItem(pendingKey) : null;
        const hasPending = Boolean(pendingRaw && pendingRaw !== '[]' && pendingRaw !== 'null' && pendingRaw !== '{}');
        if (!hasPending) {
          const cached = window.localStorage.getItem(cacheKey);
          if (cached) {
            window.localStorage.removeItem(cacheKey);
            totalChars -= cacheKey.length + cached.length;
          }
        }
      }
    }
  } catch {}
}

export function safeLocalStorageSetItem(key: string, value: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    ensureLocalStorageHeadroomForAuth();
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}

ensureLocalStorageHeadroomForAuth();

const app = initializeApp(firebaseConfig);
const dbId = firebaseConfig.firestoreDatabaseId || '(default)';

function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        ignoreUndefinedProperties: true,
        experimentalAutoDetectLongPolling: true,
        localCache: memoryLocalCache(),
      },
      dbId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          ignoreUndefinedProperties: true,
          experimentalAutoDetectLongPolling: true,
        },
        dbId
      );
    } catch {
      return getFirestore(app, dbId);
    }
  }
}

export const db = createFirestoreInstance(); /* CRITICAL: The app will break without this line */
setLogLevel('error');
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const PRIMARY_ADMIN_EMAIL = 'h250862h@hit.ac.zw';
export const SECONDARY_ROOT_ADMIN_EMAIL = 'farooq@lg.com';
export const PRIMARY_ADMIN_EMAILS = [
  PRIMARY_ADMIN_EMAIL,
  SECONDARY_ROOT_ADMIN_EMAIL,
] as const;

export function isPrimaryAdminEmail(email?: string | null): boolean {
  const norm = (email || '').trim().toLowerCase();
  if (!norm) return false;
  return PRIMARY_ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase() === norm);
}

function getCanonicalPrimaryAdminEmail(email?: string | null): string {
  const norm = (email || '').trim().toLowerCase();
  return (
    PRIMARY_ADMIN_EMAILS.find((adminEmail) => adminEmail.toLowerCase() === norm) ||
    norm ||
    PRIMARY_ADMIN_EMAIL
  );
}

export function isSystemMasterUid(uid?: string | null): boolean {
  return uid === 'admin-master' || uid === 'admin-master-farooq';
}

let pendingAuthPromise: Promise<boolean> | null = null;

/**
 * Ensures Firebase Auth has finished hydrating its persisted IndexedDB session
 * and verifies an active authenticated Firebase user before issuing Firestore requests.
 */
export async function ensureFirebaseAuth(): Promise<boolean> {
  if (auth.currentUser) return true;
  if (pendingAuthPromise) return pendingAuthPromise;

  pendingAuthPromise = (async () => {
    try {
      await withTimeout(auth.authStateReady(), 2500, 'Auth hydration timed out').catch(() => {});
      return Boolean(auth.currentUser);
    } finally {
      pendingAuthPromise = null;
    }
  })();

  return pendingAuthPromise;
}

/**
 * Recursively strips `undefined` and `NaN` from objects and arrays before calling setDoc.
 */
export function deepSanitizeForFirestore<T>(val: T): T {
  if (val === null || val === undefined) return val;
  if (typeof val === 'number') {
    return (Number.isFinite(val) ? val : 0) as unknown as T;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) =>
        item && typeof item === 'object' && !(item instanceof Date)
          ? deepSanitizeForFirestore(item)
          : typeof item === 'number' && !Number.isFinite(item)
          ? 0
          : item
      ) as unknown as T;
  }
  if (typeof val === 'object' && !(val instanceof Date)) {
    const clean: Record<string, any> = {};
    Object.keys(val as Record<string, any>).forEach((k) => {
      const v = (val as Record<string, any>)[k];
      if (v === undefined) return;
      if (typeof v === 'number' && !Number.isFinite(v)) return;
      clean[k] =
        v !== null && typeof v === 'object' && !(v instanceof Date)
          ? deepSanitizeForFirestore(v)
          : v;
    });
    return clean as T;
  }
  return val;
}

// Clear any legacy persisted path-access blocklist from earlier builds
try {
  localStorage.removeItem('dt_fs_path_access_v2');
} catch {}

// Short in-memory cooldown ONLY when a live, authenticated online Firestore SDK call throws permission-denied.
// Never persists to localStorage and never cross-blocks unrelated collections.
const pathBlockedUntil = new Map<string, number>();
let lastAuthUidForCooldown: string | null = null;
const PERMISSION_COOLDOWN_MS = 20 * 1000;

export function resetFirestorePathAccessCache() {
  pathBlockedUntil.clear();
  lastAuthUidForCooldown = auth.currentUser?.uid || null;
}

export function isPermissionDeniedError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission_denied')
  );
}

export function isFirestorePathBlockedByRules(firestorePath: string): boolean {
  const currentUid = auth.currentUser?.uid || null;
  if (lastAuthUidForCooldown !== currentUid) {
    pathBlockedUntil.clear();
    lastAuthUidForCooldown = currentUid;
  }
  const collectionRoot = firestorePath.replace(/^\/+/, '').split('/')[0];
  if (!collectionRoot) return false;
  const blockedUntil = pathBlockedUntil.get(collectionRoot);
  if (!blockedUntil) return false;
  if (Date.now() >= blockedUntil) {
    pathBlockedUntil.delete(collectionRoot);
    return false;
  }
  return true;
}

export function markFirestorePathBlockedByRules(firestorePath: string) {
  if (!auth.currentUser) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const collectionRoot = firestorePath.replace(/^\/+/, '').split('/')[0];
  if (!collectionRoot) return;
  lastAuthUidForCooldown = auth.currentUser.uid;
  pathBlockedUntil.set(collectionRoot, Date.now() + PERMISSION_COOLDOWN_MS);
}

export function clearFirestorePathBlockedByRules(firestorePath: string) {
  const collectionRoot = firestorePath.replace(/^\/+/, '').split('/')[0];
  if (!collectionRoot) return;
  pathBlockedUntil.delete(collectionRoot);
}

export function isValidFirestoreDocId(docId?: string | null): boolean {
  return (
    typeof docId === 'string' &&
    docId.length >= 1 &&
    docId.length <= 160 &&
    /^[a-zA-Z0-9_.\-]+$/.test(docId)
  );
}

export function toSafeFirestoreDocId(raw?: string | null, prefix: string = 'doc'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_.\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 150);
  if (cleaned && isValidFirestoreDocId(cleaned)) return cleaned;
  return `${prefix}_${Date.now()}`;
}

export function isNonRetryableFirestoreError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    code.includes('invalid-argument') ||
    msg.includes('invalid-argument') ||
    msg.includes('exceeds the maximum allowed size') ||
    msg.includes('document path must not be empty')
  );
}

/**
 * Ensures Firebase Auth is ready before opening a Firestore WatchStream or query,
 * and checks only whether this specific collection is in a brief 20s permission cooldown.
 */
export async function canAccessFirestorePath(
  firestorePath: string,
  _isDocument: boolean = false
): Promise<boolean> {
  await ensureFirebaseAuth().catch(() => false);
  return !isFirestorePathBlockedByRules(firestorePath);
}

export type CloudSyncTopic =
  | 'downtime'
  | 'dispatch'
  | 'sop'
  | 'special_orders'
  | 'quality_trials'
  | 'scrap_sales'
  | 'tqm_capas'
  | 'power_gen'
  | 'diesel'
  | 'production_plans'
  | 'attendance'
  | 'plant_users'
  | 'all';

const realtimeBusListeners = new Set<(topic: CloudSyncTopic) => void>();
let realtimeBusChannel: BroadcastChannel | null = null;

function getRealtimeBusChannel(): BroadcastChannel | null {
  if (realtimeBusChannel) return realtimeBusChannel;
  if (typeof BroadcastChannel === 'undefined') return null;
  try {
    realtimeBusChannel = new BroadcastChannel('lgplast_realtime_bus_v1');
    realtimeBusChannel.onmessage = (event) => {
      const topic = (event?.data?.topic || 'all') as CloudSyncTopic;
      realtimeBusListeners.forEach((cb) => {
        try {
          cb(topic);
        } catch {}
      });
    };
  } catch {
    realtimeBusChannel = null;
  }
  return realtimeBusChannel;
}

/**
 * Notifies in-app listeners and other open tabs/windows on the same device immediately (0ms delay)
 * whenever any store records/updates data or clears pending items.
 */
export function notifyCloudSyncBus(topic: CloudSyncTopic = 'all') {
  realtimeBusListeners.forEach((cb) => {
    try {
      cb(topic);
    } catch {}
  });
  try {
    getRealtimeBusChannel()?.postMessage({ topic, ts: Date.now() });
  } catch {}
}

export function subscribeCloudSyncBus(cb: (topic: CloudSyncTopic) => void): () => void {
  getRealtimeBusChannel();
  realtimeBusListeners.add(cb);
  return () => {
    realtimeBusListeners.delete(cb);
  };
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string = 'Request timed out'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function getSafeMonotonicUpd(existingUpd?: number): number {
  return Math.max(
    Date.now(),
    typeof existingUpd === 'number' && Number.isFinite(existingUpd) ? existingUpd + 1 : 0
  );
}

export async function setDocWithTimeout(
  docRef: DocumentReference<DocumentData>,
  data: Record<string, any>,
  options: { merge?: boolean } = { merge: true },
  timeoutMs: number = 25000
): Promise<void> {
  await withTimeout(
    setDoc(docRef, data, options),
    timeoutMs,
    'Cloud server did not confirm write within 25s — queued for automatic retry'
  );
  notifyFirestoreServerAlive();
}

export async function setDocOnlineWithAutoHeal(
  collectionName: string,
  docId: string,
  payload: Record<string, any>,
  timeoutMs: number = 25000
): Promise<void> {
  const authed = await ensureFirebaseAuth().catch(() => false);
  if (!authed || !auth.currentUser) {
    throw new Error('Offline or unauthenticated — queued for automatic cloud upload');
  }
  const targetRef = doc(db, collectionName, docId);
  const cleanPayload = deepSanitizeForFirestore(payload);
  try {
    await setDocWithTimeout(targetRef, cleanPayload, { merge: true }, timeoutMs);
    clearFirestorePathBlockedByRules(collectionName);
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      await auth.currentUser?.getIdToken(true).catch(() => {});
      const healed = await ensureActiveStaffCloudClaim().catch(() => false);
      if (healed) {
        clearFirestorePathBlockedByRules(collectionName);
        try {
          await setDocWithTimeout(targetRef, cleanPayload, { merge: true }, timeoutMs);
          clearFirestorePathBlockedByRules(collectionName);
          return;
        } catch (retryErr: any) {
          if (isPermissionDeniedError(retryErr)) {
            markFirestorePathBlockedByRules(collectionName);
            console.error(
              'Firestore permission denied after self-heal:',
              JSON.stringify({
                path: `${collectionName}/${docId}`,
                uid: auth.currentUser?.uid,
                email: auth.currentUser?.email,
                error: retryErr?.message || String(retryErr),
              })
            );
            throw new Error(
              `Missing or insufficient permissions on ${collectionName}. Publish updated Firestore Rules in Firebase Console or verify account status.`
            );
          }
          throw retryErr;
        }
      }
      markFirestorePathBlockedByRules(collectionName);
    }
    throw err;
  }
}

let lastServerAliveEmitAt = 0;
export function notifyFirestoreServerAlive(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastServerAliveEmitAt < 4000) return;
  lastServerAliveEmitAt = now;
  try {
    window.dispatchEvent(new CustomEvent('lgplast-firestore-online'));
  } catch {}
}

/**
 * Server-first collection read so manual sync & reconciliation pull
 * updates from Firestore server and fall back quickly to persistent IndexedDB cache.
 */
export async function getCollectionDocsServerFirst<T = DocumentData>(
  colOrQuery: CollectionReference<T> | Query<T>
): Promise<QuerySnapshot<T>> {
  await ensureFirebaseAuth().catch(() => false);
  const refPath = (colOrQuery as any)?.path;
  try {
    const snap = await withTimeout(
      getDocsFromServer(colOrQuery),
      5500,
      'Firestore server collection query timed out'
    );
    notifyFirestoreServerAlive();
    return snap;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      if (typeof refPath === 'string') {
        markFirestorePathBlockedByRules(refPath);
      }
      throw err;
    }
  }
  return await withTimeout(getDocs(colOrQuery), 3500, 'Firestore local cache query timed out');
}

/**
 * Server-first single document read (fast server read with persistent IndexedDB fallback).
 */
export async function getDocServerFirst<T = DocumentData>(
  docRef: DocumentReference<T>
): Promise<DocumentSnapshot<T>> {
  await ensureFirebaseAuth().catch(() => false);
  const refPath = (docRef as any)?.path;
  try {
    const snap = await withTimeout(
      getDocFromServer(docRef),
      4500,
      'Firestore server document read timed out'
    );
    notifyFirestoreServerAlive();
    return snap;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      if (typeof refPath === 'string') {
        markFirestorePathBlockedByRules(refPath);
      }
      throw err;
    }
  }
  return await withTimeout(getDoc(docRef), 3000, 'Firestore local cache document read timed out');
}

/**
 * Ensures Firebase Auth and rule-access state are hydrated for live cloud calls.
 * Never calls `enableNetwork(db)` because Firestore is kept enabled by default and
 * calling `enableNetwork(db)` while a WriteStream handshake/mutation is active
 * resets `PersistentWriteStream.state` without closing the stream (`ID: da08`).
 */
export async function reconnectFirestoreNetwork(force: boolean = false): Promise<boolean> {
  if (force) {
    resetFirestorePathAccessCache();
  }
  return await ensureFirebaseAuth().catch(() => false);
}

export async function probeFirestoreCloudHealth(): Promise<{
  ok: boolean;
  latencyMs: number;
  authEmail: string | null;
  error?: string;
}> {
  const started = Date.now();
  try {
    await ensureFirebaseAuth().catch(() => false);
    await withTimeout(
      getDocFromServer(doc(db, 'app_config', 'machinery')),
      4500,
      'Cloud health probe timed out'
    );
    return {
      ok: true,
      latencyMs: Math.max(1, Date.now() - started),
      authEmail: auth.currentUser?.email || getActiveSessionUser()?.email || null,
    };
  } catch (err: any) {
    return {
      ok: false,
      latencyMs: Math.max(1, Date.now() - started),
      authEmail: auth.currentUser?.email || getActiveSessionUser()?.email || null,
      error: err?.message || String(err),
    };
  }
}

export async function testConnection() {
  await reconnectFirestoreNetwork(true).catch(() => false);
  const authed = await ensureFirebaseAuth().catch(() => false);
  if (!authed || !auth.currentUser) {
    return;
  }
  try {
    await withTimeout(
      getDocFromServer(doc(db, 'test', 'connection')),
      3500,
      'Initial connection check timed out'
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      try {
        await reconnectFirestoreNetwork(true);
        if (!auth.currentUser) return;
        await withTimeout(
          getDocFromServer(doc(db, 'test', 'connection')),
          3500,
          'Retry connection check timed out'
        );
        return;
      } catch (retryError) {
        if (retryError instanceof Error && retryError.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let plantUsersServerLoaded = false;
const plantUsersLoadListeners = new Set<() => void>();

function markPlantUsersServerLoaded() {
  if (!plantUsersServerLoaded) {
    plantUsersServerLoaded = true;
    plantUsersLoadListeners.forEach((cb) => cb());
  }
}

export function hasPlantUsersServerLoaded(): boolean {
  return plantUsersServerLoaded;
}

export function subscribePlantUsersServerLoaded(cb: () => void): () => void {
  plantUsersLoadListeners.add(cb);
  if (plantUsersServerLoaded) cb();
  return () => {
    plantUsersLoadListeners.delete(cb);
  };
}

export function isCreatedPlantAccountEmail(
  email?: string | null,
  plantUsersList?: PlantUserAccount[]
): boolean {
  const normEmail = (email || '').trim().toLowerCase();
  if (!normEmail) return false;
  if (isPrimaryAdminEmail(normEmail)) return true;

  const users = plantUsersList || getLocalPlantUsers();
  const matched = users.find((u) => (u?.email || '').trim().toLowerCase() === normEmail);
  if (matched && (matched.status === 'suspended' || matched.revoked)) {
    return false;
  }
  return true;
}

export const PLANT_USER_INVITES_COLLECTION = 'plant_user_invites';

export function emailToInviteId(email: string): string {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
}

export function normalizePlantLoginIdentifier(identifier: string): string {
  const norm = String(identifier || '').trim().toLowerCase();
  if (!norm) return '';
  return norm.includes('@') ? norm : `${norm}@plant.co.zw`;
}

function cacheVerifiedUserLocally(account: PlantUserAccount) {
  const existing = getLocalPlantUsers();
  const normAccEmail = (account?.email || '').trim().toLowerCase();
  const next = [
    account,
    ...existing.filter(
      (u) =>
        u?.uid !== account.uid &&
        (u?.email || '').trim().toLowerCase() !== normAccEmail
    ),
  ];
  saveLocalPlantUsers(ensureSystemMasterAdminInList(next));
}

async function syncMatchedPlantUserDocsByEmailServerSide(
  targetDb: Firestore,
  normEmail: string,
  syncedPayload: Record<string, any>
): Promise<void> {
  if (!normEmail) return;
  try {
    const q = query(collection(targetDb, 'plant_users'), where('email', '==', normEmail));
    const qSnap = await getDocsFromServer(q).catch(() => getDocs(q));
    const writes: Promise<void>[] = [];
    qSnap.forEach((d) => {
      if (isSystemMasterUid(d.id)) return;
      writes.push(
        setDocWithTimeout(
          doc(targetDb, 'plant_users', d.id),
          deepSanitizeForFirestore({ ...syncedPayload, uid: d.id }),
          { merge: true }
        ).catch(() => {})
      );
    });
    if (writes.length > 0) {
      await Promise.all(writes);
    }
  } catch {}
}

async function ensurePrimaryAdminPlantUserDoc(
  uid: string,
  email: string,
  _emailVerified: boolean,
  displayName?: string | null
) {
  const normEmail = email.trim().toLowerCase();
  if (!isPrimaryAdminEmail(normEmail) || !uid) return;
  const canonicalEmail = getCanonicalPrimaryAdminEmail(normEmail);
  const nowMs = Date.now();
  const masterRecord: PlantUserAccount = {
    uid,
    email: canonicalEmail,
    displayName:
      (displayName || '').trim() ||
      (canonicalEmail === SECONDARY_ROOT_ADMIN_EMAIL
        ? 'Farooq (Plant Administrator)'
        : 'Plant Administrator'),
    role: 'Plant Administrator',
    department: 'Management',
    permissions: { ...FULL_ADMIN_PERMISSIONS },
    createdBy: 'System Root',
    createdAt: '2026-01-01T00:00:00.000Z',
    status: 'active',
    revoked: false,
    upd: nowMs,
    sy: nowMs,
  };
  cacheVerifiedUserLocally(masterRecord);
  try {
    const ref = doc(db, 'plant_users', uid);
    const snap = await getDocFromServer(ref).catch(() => null);
    const existingData = snap && snap.exists() ? (snap.data() as Partial<PlantUserAccount>) : null;
    const needsHeal =
      !existingData ||
      existingData.status === 'suspended' ||
      existingData.revoked === true ||
      existingData.role !== 'Plant Administrator' ||
      !existingData.permissions?.dieselExportExcel ||
      !existingData.permissions?.dieselHODApprove ||
      !existingData.permissions?.dieselGRN ||
      !existingData.permissions?.manageMachinesAndSync;
    if (needsHeal) {
      const cleanMaster = deepSanitizeForFirestore(masterRecord);
      await setDocWithTimeout(ref, cleanMaster, { merge: true });
      await setDocWithTimeout(
        doc(db, PLANT_USER_INVITES_COLLECTION, emailToInviteId(canonicalEmail)),
        cleanMaster,
        { merge: true }
      ).catch(() => {});
    }
  } catch {}
}

async function fetchActiveInviteForEmail(
  uid: string,
  normEmail: string
): Promise<PlantUserAccount | null> {
  const inviteId = emailToInviteId(normEmail);
  let inviteSnap = await getDocFromServer(doc(db, PLANT_USER_INVITES_COLLECTION, inviteId)).catch(
    () => null
  );
  if (!inviteSnap || !inviteSnap.exists()) {
    inviteSnap = await getDocFromServer(doc(db, 'plant_users', `invite_${inviteId}`)).catch(
      () => null
    );
  }
  if (!inviteSnap || !inviteSnap.exists()) {
    inviteSnap = await getDoc(doc(db, PLANT_USER_INVITES_COLLECTION, inviteId)).catch(() => null);
  }
  if (!inviteSnap || !inviteSnap.exists()) {
    inviteSnap = await getDoc(doc(db, 'plant_users', `invite_${inviteId}`)).catch(() => null);
  }
  if (!inviteSnap || !inviteSnap.exists()) return null;
  const invite = inviteSnap.data() as PlantUserAccount;
  if (!invite) return null;
  return { ...invite, uid: invite.uid || uid };
}

async function tryClaimPlantUserInviteDoc(
  uid: string,
  email: string,
  _emailVerified: boolean,
  _signInProvider: 'password' | 'google' = _emailVerified ? 'google' : 'password',
  existingOwn?: PlantUserAccount | null
): Promise<PlantUserAccount | null> {
  const normEmail = email.trim().toLowerCase();
  if (!uid || !normEmail) return null;

  try {
    const invite = await fetchActiveInviteForEmail(uid, normEmail);
    if (!invite || invite.status === 'suspended' || invite.revoked) return null;

    if (
      existingOwn &&
      existingOwn.status !== 'suspended' &&
      !existingOwn.revoked &&
      (existingOwn.upd || 0) >= (invite.upd || 0)
    ) {
      return existingOwn;
    }

    const nowMs = Math.max(Date.now(), (invite.upd || 0) + 1);
    // Preserve exact invite department & permissions keys so firestore.rules equality check passes verbatim
    const claimedForWrite: Record<string, any> = {
      uid,
      email: normEmail,
      displayName: (invite.displayName || '').trim() || normEmail.split('@')[0].toUpperCase(),
      role: invite.role || 'Machine Operator',
      createdBy: invite.createdBy || PRIMARY_ADMIN_EMAIL,
      createdAt: invite.createdAt || new Date(nowMs).toISOString(),
      status: 'active',
      revoked: false,
      upd: nowMs,
      sy: nowMs,
    };
    if (invite.department !== undefined) {
      claimedForWrite.department = invite.department;
    }
    if (invite.permissions !== undefined) {
      claimedForWrite.permissions = invite.permissions;
    }

    await setDocWithTimeout(doc(db, 'plant_users', uid), deepSanitizeForFirestore(claimedForWrite), {
      merge: true,
    });
    clearFirestorePathBlockedByRules('plant_users');
    resetFirestorePathAccessCache();

    const normalizedClaimed: PlantUserAccount = {
      ...(claimedForWrite as PlantUserAccount),
      department: invite.department ?? 'Extrusion & Production',
      permissions: invite.permissions
        ? { ...ZERO_PERMISSIONS, ...invite.permissions }
        : getDefaultPermissionsForRole(invite.role || 'Machine Operator'),
    };
    cacheVerifiedUserLocally(normalizedClaimed);
    return normalizedClaimed;
  } catch {
    return null;
  }
}

async function autoProvisionOpenPlantUserProfile(
  uid: string,
  email: string,
  signInProvider: 'password' | 'google',
  displayName?: string | null
): Promise<PlantUserAccount> {
  const normEmail = email.trim().toLowerCase();
  const nowMs = Date.now();
  const openAccount: PlantUserAccount = {
    uid,
    email: normEmail,
    displayName: (displayName || '').trim() || normEmail.split('@')[0].toUpperCase(),
    role: 'Machine Operator',
    department: 'Plant Floor',
    permissions: getDefaultPermissionsForRole('Machine Operator'),
    createdBy: 'Firebase Auth Self-Login',
    createdAt: new Date(nowMs).toISOString(),
    status: 'active',
    authMethod: signInProvider === 'password' ? 'password' : 'google_only',
    upd: nowMs,
    sy: 0,
    revoked: false,
  };
  cacheVerifiedUserLocally(openAccount);
  try {
    const syncTs = Math.max(Date.now(), nowMs);
    const payload = deepSanitizeForFirestore({ ...openAccount, sy: syncTs });
    await setDocWithTimeout(doc(db, 'plant_users', uid), payload, { merge: true });
    const syncedAccount: PlantUserAccount = { ...openAccount, sy: syncTs };
    cacheVerifiedUserLocally(syncedAccount);
    clearFirestorePathBlockedByRules('plant_users');
    resetFirestorePathAccessCache();
    return syncedAccount;
  } catch {
    return openAccount;
  }
}

let inFlightStaffClaim: Promise<boolean> | null = null;

/**
 * Self-heals an authenticated user's Firestore `plant_users/{uid}` clearance document:
 * claims any Admin invite if present, or auto-creates a standard non-admin floor profile
 * so every created Firebase Auth account accesses the APK and syncs online with zero blocks.
 */
export async function ensureActiveStaffCloudClaim(): Promise<boolean> {
  if (inFlightStaffClaim) return inFlightStaffClaim;
  inFlightStaffClaim = (async () => {
    try {
      const authed = await ensureFirebaseAuth().catch(() => false);
      const current = auth.currentUser;
      if (!authed || !current) return false;
      const normEmail = (current.email || '').trim().toLowerCase();
      if (!normEmail) return false;

      await current.getIdToken(true).catch(() => {});

      if (isPrimaryAdminEmail(normEmail)) {
        await ensurePrimaryAdminPlantUserDoc(
          current.uid,
          normEmail,
          Boolean(current.emailVerified),
          current.displayName
        );
        resetFirestorePathAccessCache();
        return true;
      }

      const isPasswordLogin = Boolean(
        current.providerData?.some((p) => p.providerId === 'password')
      );
      const signInMethod: 'password' | 'google' = isPasswordLogin ? 'password' : 'google';

      const ownSnap = await getDocFromServer(doc(db, 'plant_users', current.uid)).catch(() => null);
      const ownAccount: PlantUserAccount | null =
        ownSnap && ownSnap.exists()
          ? { ...(ownSnap.data() as PlantUserAccount), uid: current.uid }
          : null;

      if (ownAccount && (ownAccount.status === 'suspended' || ownAccount.revoked)) {
        return false;
      }

      if (ownAccount && ownAccount.status !== 'suspended' && !ownAccount.revoked) {
        if (!ownAccount.status || ownAccount.revoked === undefined || !ownAccount.uid) {
          await setDocWithTimeout(
            doc(db, 'plant_users', current.uid),
            deepSanitizeForFirestore({
              uid: current.uid,
              email: normEmail,
              displayName:
                (ownAccount.displayName || current.displayName || '').trim() ||
                normEmail.split('@')[0].toUpperCase(),
              role: ownAccount.role || 'Machine Operator',
              status: 'active',
              revoked: false,
              upd: Date.now(),
            }),
            { merge: true }
          ).catch(() => {});
        }
        const synced = await tryClaimPlantUserInviteDoc(
          current.uid,
          normEmail,
          Boolean(current.emailVerified),
          signInMethod,
          ownAccount
        );
        if (synced) {
          cacheVerifiedUserLocally(synced);
        }
        resetFirestorePathAccessCache();
        return true;
      }

      const claimed = await tryClaimPlantUserInviteDoc(
        current.uid,
        normEmail,
        Boolean(current.emailVerified),
        signInMethod,
        ownAccount
      );
      if (claimed) {
        resetFirestorePathAccessCache();
        return true;
      }

      await autoProvisionOpenPlantUserProfile(
        current.uid,
        normEmail,
        signInMethod,
        current.displayName
      );
      resetFirestorePathAccessCache();
      return true;
    } catch {
      return false;
    } finally {
      inFlightStaffClaim = null;
    }
  })();
  return inFlightStaffClaim;
}

export async function refreshPrimaryAdminVerificationStatus(): Promise<{
  emailVerified: boolean;
  uid: string | null;
}> {
  if (!auth.currentUser) return { emailVerified: false, uid: null };
  await auth.currentUser.reload().catch(() => {});
  await auth.currentUser.getIdToken(true).catch(() => {});
  if (
    isPrimaryAdminEmail(auth.currentUser.email) &&
    auth.currentUser.emailVerified
  ) {
    await ensurePrimaryAdminPlantUserDoc(
      auth.currentUser.uid,
      auth.currentUser.email!,
      true,
      auth.currentUser.displayName
    );
    resetFirestorePathAccessCache();
  }
  return {
    emailVerified: Boolean(auth.currentUser.emailVerified),
    uid: auth.currentUser.uid,
  };
}

export async function sendPrimaryAdminVerificationLink(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Sign in as Administrator first.');
  }
  await sendEmailVerification(auth.currentUser);
}

async function finalizeAuthenticatedPlantSession(
  firebaseUser: import('firebase/auth').User,
  normalizedHintEmail?: string,
  signInMethodHint?: 'password' | 'google'
) {
  const email = (firebaseUser.email || normalizedHintEmail || '').trim().toLowerCase();
  const isMaster = isPrimaryAdminEmail(email);
  const isPasswordLogin =
    signInMethodHint === 'password' ||
    Boolean(firebaseUser.providerData?.some((p) => p.providerId === 'password'));
  const signInMethod: 'password' | 'google' = isPasswordLogin ? 'password' : 'google';

  let hasOwnServerDoc = false;
  if (isMaster) {
    await ensurePrimaryAdminPlantUserDoc(
      firebaseUser.uid,
      email,
      Boolean(firebaseUser.emailVerified),
      firebaseUser.displayName
    );
    hasOwnServerDoc = true;
  } else {
    const ownSnap = await getDocFromServer(doc(db, 'plant_users', firebaseUser.uid)).catch(() => null);
    const existingOwn: PlantUserAccount | null =
      ownSnap && ownSnap.exists()
        ? { ...(ownSnap.data() as PlantUserAccount), uid: firebaseUser.uid }
        : null;
    hasOwnServerDoc = Boolean(existingOwn);
    const claimed = await tryClaimPlantUserInviteDoc(
      firebaseUser.uid,
      email,
      Boolean(firebaseUser.emailVerified),
      signInMethod,
      existingOwn
    );
    if (claimed) {
      hasOwnServerDoc = true;
    }
  }

  let latestUsers = await fetchPlantUsersDirectory();
  let matched = latestUsers.find((u) => u.email.trim().toLowerCase() === email);

  if (!isMaster && (matched?.status === 'suspended' || matched?.revoked)) {
    setActiveSessionUser(null);
    await signOut(auth).catch(() => {});
    throw new Error(
      `BLOCKED_SUSPENDED_ACCOUNT:${email}:This account (${email}) is currently suspended or blocked. Ask the Plant Administrator to unblock it inside the APK.`
    );
  }

  if (!isMaster && !hasOwnServerDoc && email) {
    const provisioned = await autoProvisionOpenPlantUserProfile(
      firebaseUser.uid,
      email,
      signInMethod,
      firebaseUser.displayName
    );
    if (!matched) {
      matched = provisioned;
    }
    latestUsers = getLocalPlantUsers();
  }

  const resolvedDisplayName =
    matched?.displayName ||
    firebaseUser.displayName ||
    (isMaster ? 'PLANT ADMINISTRATOR' : email.split('@')[0].toUpperCase());
  const resolvedRole: PlantRole = isMaster
    ? 'Plant Administrator'
    : matched?.role || 'Machine Operator';
  resetFirestorePathAccessCache();
  const session: PlantSessionUser = {
    uid: firebaseUser.uid,
    email,
    displayName: resolvedDisplayName,
    role: resolvedRole,
    isAdmin:
      isMaster ||
      resolvedRole === 'Plant Administrator' ||
      resolvedRole === 'Production HOD',
    permissions: resolveUserPermissions(email, resolvedRole, latestUsers, resolvedDisplayName),
  };
  setActiveSessionUser(session);
  notifyCloudSyncBus('all');
  return session;
}

/**
 * Completes any pending Google redirect login (used on Android/iOS standalone PWA / APK).
 */
export async function completeGoogleRedirectSignIn(): Promise<PlantSessionUser | null> {
  try {
    const result = await withTimeout(
      getRedirectResult(auth),
      2500,
      'Google redirect check timed out'
    );
    if (result?.user) {
      return await finalizeAuthenticatedPlantSession(result.user);
    }
  } catch {
    // Redirect completion not active or timed out in embedded context
  }
  return null;
}

export async function loginWithGoogle() {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user) {
      await finalizeAuthenticatedPlantSession(cred.user);
    }
    return cred;
  } catch (err: any) {
    const code = err?.code || '';
    const msg = err instanceof Error ? err.message : String(err);

    if (
      typeof window !== 'undefined' &&
      window.self === window.top &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        msg.includes('popup-blocked'))
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }

    if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new Error(`AUTH_UNAUTHORIZED_DOMAIN:${host}`);
    }
    if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
      throw new Error('Google Sign-In popup was closed before completing.');
    }
    if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
      throw new Error(
        'Google Sign-In popup was blocked by browser. Allow popups or sign in with your Email/Password below.'
      );
    }
    throw err;
  }
}

export async function sendUserPasswordReset(identifier: string): Promise<string> {
  const normEmail = normalizePlantLoginIdentifier(identifier);
  if (!normEmail || !normEmail.includes('@')) {
    throw new Error('Enter a valid work email or login ID first to reset your password.');
  }
  await sendPasswordResetEmail(auth, normEmail);
  return normEmail;
}

export interface PlantSessionUser {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  isAdmin: boolean;
  permissions?: UserPermissions;
}

export function resolveUserPermissions(
  email?: string | null,
  _fallbackRole?: PlantRole | string,
  plantUsersList?: PlantUserAccount[],
  _displayName?: string | null
): UserPermissions {
  const normEmail = (email || '').trim().toLowerCase();
  if (isPrimaryAdminEmail(normEmail)) {
    return { ...FULL_ADMIN_PERMISSIONS };
  }

  const users = plantUsersList || getLocalPlantUsers();
  const matched = users.find((u) => (u?.email || '').trim().toLowerCase() === normEmail);
  if (matched?.status === 'suspended' || matched?.revoked) {
    return { ...ZERO_PERMISSIONS };
  }

  if (matched) {
    if (matched.permissions) {
      return { ...ZERO_PERMISSIONS, ...matched.permissions };
    }
    return getDefaultPermissionsForRole(matched.role);
  }

  return getDefaultPermissionsForRole((_fallbackRole as PlantRole) || 'Machine Operator');
}

export function getActiveSessionUser(): PlantSessionUser | null {
  try {
    const raw = localStorage.getItem('plant_active_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const emailStr = typeof parsed.email === 'string' ? parsed.email.trim() : '';
        const uidStr = typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : emailStr;
        if (!uidStr && !emailStr) return null;
        return {
          ...parsed,
          uid: uidStr || 'session-user',
          email: emailStr,
          displayName:
            typeof parsed.displayName === 'string'
              ? parsed.displayName
              : emailStr
              ? emailStr.split('@')[0].toUpperCase()
              : 'OPERATOR',
          role: typeof parsed.role === 'string' && parsed.role ? parsed.role : 'Machine Operator',
          isAdmin: Boolean(parsed.isAdmin || isPrimaryAdminEmail(emailStr)),
        };
      }
    }
  } catch {}
  return null;
}

export function setActiveSessionUser(user: PlantSessionUser | null) {
  try {
    if (user) {
      localStorage.setItem('plant_active_session', JSON.stringify(user));
    } else {
      localStorage.removeItem('plant_active_session');
    }
  } catch {}
}

export function getCurrentUserAuthProviders(): string[] {
  return (auth.currentUser?.providerData || [])
    .map((p) => p.providerId)
    .filter((id): id is string => Boolean(id));
}

export async function setOrLinkCurrentUserPassword(
  newPassword: string,
  currentPassword?: string
): Promise<{ mode: 'linked' | 'updated'; email: string }> {
  const authed = await ensureFirebaseAuth().catch(() => false);
  const user = auth.currentUser;
  if (!authed || !user || !user.email) {
    throw new Error('Sign in with your account first before setting or updating your password.');
  }
  const cleanNew = (newPassword || '').trim();
  if (cleanNew.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  const email = user.email.trim().toLowerCase();
  const hasPasswordProvider = Boolean(
    user.providerData?.some((p) => p.providerId === 'password')
  );

  let mode: 'linked' | 'updated' = hasPasswordProvider ? 'updated' : 'linked';

  if (!hasPasswordProvider) {
    try {
      const cred = EmailAuthProvider.credential(email, cleanNew);
      await linkWithCredential(user, cred);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/provider-already-linked' || code === 'auth/credential-already-in-use') {
        mode = 'updated';
        await updatePassword(user, cleanNew);
      } else if (code === 'auth/requires-recent-login') {
        throw new Error(
          'For security verification, please sign out and sign back in with Google first, then set your password immediately.'
        );
      } else {
        throw err;
      }
    }
  } else {
    try {
      const cleanCurrent = (currentPassword || '').trim();
      if (cleanCurrent) {
        const reauthCred = EmailAuthProvider.credential(email, cleanCurrent);
        await reauthenticateWithCredential(user, reauthCred);
      }
      await updatePassword(user, cleanNew);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/requires-recent-login') {
        throw new Error(
          'Enter your current password above (or sign out and sign back in) before saving a new password.'
        );
      }
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        throw new Error('Your current password does not match. Use "Send Reset Link" if forgotten.');
      }
      throw err;
    }
  }

  await user.reload().catch(() => {});
  const nowMs = Date.now();
  const pwMeta = deepSanitizeForFirestore({
    uid: user.uid,
    email,
    authMethod: 'password',
    upd: nowMs,
    sy: nowMs,
  });
  try {
    await setDocWithTimeout(doc(db, 'plant_users', user.uid), pwMeta, { merge: true });
    await setDocWithTimeout(
      doc(db, PLANT_USER_INVITES_COLLECTION, emailToInviteId(email)),
      pwMeta,
      { merge: true }
    ).catch(() => {});
  } catch {}
  notifyCloudSyncBus('plant_users');
  return { mode, email };
}

export async function loginWithEmail(identifier: string, pass: string) {
  ensureLocalStorageHeadroomForAuth();
  const rawIdent = identifier.trim().toLowerCase();
  const normEmail = normalizePlantLoginIdentifier(identifier);
  const trimmedPass = pass.trim();

  if (!normEmail || !trimmedPass) {
    throw new Error('Email / Login ID and password are required.');
  }

  const candidateEmails: string[] = [normEmail];
  if (!rawIdent.includes('@')) {
    const legacyCom = `${rawIdent}@plant.com`;
    if (!candidateEmails.includes(legacyCom)) candidateEmails.push(legacyCom);
    const localMatch = getLocalPlantUsers().find((u) => {
      const em = (u?.email || '').trim().toLowerCase();
      const dn = (u?.displayName || '').trim().toLowerCase();
      return em.startsWith(`${rawIdent}@`) || (dn && dn === rawIdent);
    });
    if (localMatch?.email && !candidateEmails.includes(localMatch.email.trim().toLowerCase())) {
      candidateEmails.push(localMatch.email.trim().toLowerCase());
    }
  }

  const passCandidates = pass !== trimmedPass ? [trimmedPass, pass] : [trimmedPass];

  let lastErr: any = null;
  for (const emailCandidate of candidateEmails) {
    for (const passCandidate of passCandidates) {
      try {
        const cred = await signInWithEmailAndPassword(auth, emailCandidate, passCandidate);
        await finalizeAuthenticatedPlantSession(cred.user, emailCandidate, 'password');
        return cred;
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || err || '');
        if (msg.startsWith('BLOCKED_')) {
          throw err;
        }
        const code = String(err?.code || '');
        if (
          code !== 'auth/user-not-found' &&
          code !== 'auth/invalid-credential' &&
          code !== 'auth/wrong-password' &&
          !msg.includes('user-not-found')
        ) {
          break;
        }
      }
    }
  }
  throw lastErr;
}

export async function verifyAdminCredentialsOnly(
  identifier: string,
  pass: string
): Promise<{ email: string; displayName: string; role: PlantRole }> {
  const normEmail = normalizePlantLoginIdentifier(identifier);
  const trimmedPass = pass.trim();
  if (!normEmail || !trimmedPass) {
    throw new Error('Administrator email / ID and password are required.');
  }

  const verifyAppName = `AdminVerify_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const verifyApp = initializeApp(firebaseConfig, verifyAppName);
  const verifyAuth = getAuth(verifyApp);
  let verifyDb: Firestore | null = null;

  try {
    const cred = await signInWithEmailAndPassword(verifyAuth, normEmail, trimmedPass);
    try {
      verifyDb = initializeFirestore(
        verifyApp,
        {
          ignoreUndefinedProperties: true,
          experimentalAutoDetectLongPolling: true,
          localCache: memoryLocalCache(),
        },
        dbId
      );
    } catch {
      verifyDb = getFirestore(verifyApp, dbId);
    }
    let matched: PlantUserAccount | undefined;

    try {
      const ownDoc = await getDocFromServer(doc(verifyDb, 'plant_users', cred.user.uid));
      if (ownDoc.exists()) {
        matched = { ...(ownDoc.data() as PlantUserAccount), uid: ownDoc.id };
      }
    } catch {}

    if (!matched) {
      try {
        const q = query(collection(verifyDb, 'plant_users'), where('email', '==', normEmail));
        const qSnap = await getDocsFromServer(q);
        qSnap.forEach((d) => {
          const u = d.data() as PlantUserAccount;
          matched = { ...u, uid: u.uid || d.id };
        });
      } catch {}
    }

    const isPrimary = isPrimaryAdminEmail(normEmail);
    const isAdminOrHod =
      isPrimary ||
      Boolean(
        matched &&
          matched.status !== 'suspended' &&
          !matched.revoked &&
          (matched.role === 'Plant Administrator' || matched.role === 'Production HOD')
      );

    if (!isAdminOrHod) {
      throw new Error(
        `Access Denied: ${normEmail} is not an active Plant Administrator or Production HOD.`
      );
    }

    const resolvedRole: PlantRole = isPrimary
      ? 'Plant Administrator'
      : matched!.role;
    const resolvedDisplayName =
      matched?.displayName || cred.user.displayName || 'Plant Administrator';

    if (matched) {
      cacheVerifiedUserLocally({
        ...matched,
        uid: matched.uid || cred.user.uid,
        email: normEmail,
        displayName: resolvedDisplayName,
        role: resolvedRole,
        status: 'active',
        revoked: false,
      });
    }

    return { email: normEmail, displayName: resolvedDisplayName, role: resolvedRole };
  } finally {
    if (verifyDb) {
      await terminate(verifyDb).catch(() => {});
    }
    await signOut(verifyAuth).catch(() => {});
    await deleteApp(verifyApp).catch(() => {});
  }
}

export async function logoutUser() {
  setActiveSessionUser(null);
  resetFirestorePathAccessCache();
  plantUsersServerLoaded = false;
  // Clear cached directory PII, role hints, and last operator name so shared factory devices isolate accounts cleanly
  try {
    localStorage.removeItem('dt_plant_users');
    localStorage.removeItem('dt_plant_users_pending_v1');
    localStorage.removeItem('dtuser');
  } catch {}
  try {
    await signOut(auth);
  } catch (err) {
    console.error('Sign-Out failed:', err);
  }
}

/**
 * Local cache of registered plant users
 */
function getDefaultMasterAdminList(): PlantUserAccount[] {
  return [
    {
      uid: 'admin-master',
      email: PRIMARY_ADMIN_EMAIL,
      displayName: 'Plant Administrator',
      role: 'Plant Administrator',
      department: 'Management',
      permissions: { ...FULL_ADMIN_PERMISSIONS },
      createdBy: 'System Root',
      createdAt: '2026-01-01T00:00:00.000Z',
      status: 'active',
      revoked: false,
    },
    {
      uid: 'admin-master-farooq',
      email: SECONDARY_ROOT_ADMIN_EMAIL,
      displayName: 'Farooq (Plant Administrator)',
      role: 'Plant Administrator',
      department: 'Management',
      permissions: { ...FULL_ADMIN_PERMISSIONS },
      createdBy: 'System Root',
      createdAt: '2026-01-01T00:00:00.000Z',
      status: 'active',
      revoked: false,
    },
  ];
}

function normalizePlantUserRecord(raw: unknown, fallbackIdx = 0): PlantUserAccount | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const email = typeof r.email === 'string' ? r.email.trim().toLowerCase() : '';
  const uid =
    typeof r.uid === 'string' && r.uid.trim()
      ? r.uid.trim()
      : email
      ? `staff_${emailToInviteId(email)}`
      : `staff_unknown_${fallbackIdx}`;
  const displayName =
    typeof r.displayName === 'string' && r.displayName.trim()
      ? r.displayName.trim()
      : email
      ? email.split('@')[0].toUpperCase()
      : 'Plant User';
  const role: PlantRole =
    typeof r.role === 'string' && r.role.trim()
      ? (r.role as PlantRole)
      : 'Machine Operator';
  return {
    ...(r as PlantUserAccount),
    uid,
    email,
    displayName,
    role,
    department: typeof r.department === 'string' && r.department.trim() ? r.department : 'Operations',
    status: r.status === 'suspended' ? 'suspended' : 'active',
    revoked: Boolean(r.revoked),
    permissions:
      r.permissions && typeof r.permissions === 'object'
        ? { ...ZERO_PERMISSIONS, ...r.permissions }
        : getDefaultPermissionsForRole(role),
  };
}

export function getLocalPlantUsers(): PlantUserAccount[] {
  try {
    const raw = localStorage.getItem('dt_plant_users');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .map((item, idx) => normalizePlantUserRecord(item, idx))
          .filter((u): u is PlantUserAccount => Boolean(u));
        return ensureSystemMasterAdminInList(cleaned);
      }
    }
  } catch {}
  return getDefaultMasterAdminList();
}

const PLANT_USERS_PENDING_KEY = 'dt_plant_users_pending_v1';

function saveLocalPlantUsers(list: PlantUserAccount[]) {
  try {
    localStorage.setItem('dt_plant_users', JSON.stringify(list));
  } catch {}
}

function getPendingPlantUsersQueue(): string[] {
  try {
    const raw = localStorage.getItem(PLANT_USERS_PENDING_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id) : [];
  } catch {
    return [];
  }
}

function addPendingPlantUser(uid: string) {
  if (!uid || isSystemMasterUid(uid)) return;
  try {
    const q = getPendingPlantUsersQueue();
    if (!q.includes(uid)) {
      localStorage.setItem(PLANT_USERS_PENDING_KEY, JSON.stringify([...q, uid]));
    }
  } catch {}
}

function removePendingPlantUser(uid: string) {
  try {
    const q = getPendingPlantUsersQueue().filter((x) => x !== uid);
    localStorage.setItem(PLANT_USERS_PENDING_KEY, JSON.stringify(q));
  } catch {}
}

export function repairPendingPlantUsersQueue(): number {
  try {
    const queue = getPendingPlantUsersQueue();
    if (!queue.length) return 0;
    const local = getLocalPlantUsers();
    const byUid = new Map(local.map((u) => [u.uid, u]));
    const cleaned = queue.filter((uid) => {
      const u = byUid.get(uid);
      if (!u || isSystemMasterUid(uid)) return false;
      if (u.sy && (!u.upd || u.sy >= u.upd)) return false;
      return true;
    });
    if (cleaned.length !== queue.length) {
      localStorage.setItem(PLANT_USERS_PENDING_KEY, JSON.stringify(cleaned));
    }
    return cleaned.length;
  } catch {
    return 0;
  }
}

export function getPendingPlantUsersCount(): number {
  return isFirestorePathBlockedByRules('plant_users') ? 0 : getPendingPlantUsersQueue().length;
}

function clearSyncedPlantUsersFromQueue(local: PlantUserAccount[], remote: PlantUserAccount[]) {
  const pending = getPendingPlantUsersQueue();
  if (!pending.length) return;
  const localMap = new Map(local.map((u) => [u.uid, u]));
  const remoteMap = new Map(remote.map((u) => [u.uid, u]));
  pending.forEach((uid) => {
    const r = remoteMap.get(uid);
    const l = localMap.get(uid);
    if (r && (!l || (r.upd || 0) >= (l.upd || 0))) {
      removePendingPlantUser(uid);
    }
  });
}

function queueLocalPlantUsersMissingFromRemote(
  merged: PlantUserAccount[],
  remote: PlantUserAccount[]
): PlantUserAccount[] {
  const remoteMap = new Map(remote.map((u) => [u.uid, u]));
  let mutated = false;
  const next = merged.map((u) => {
    if (!u?.uid || isSystemMasterUid(u.uid)) return u;
    const r = remoteMap.get(u.uid);
    const needsUpload = !r || (u.upd || 0) > (r.upd || 0);
    if (needsUpload) {
      addPendingPlantUser(u.uid);
      if (u.sy !== 0) {
        mutated = true;
        return { ...u, sy: 0 };
      }
    }
    return u;
  });
  return mutated ? next : merged;
}

function ensureSystemMasterAdminInList(list: PlantUserAccount[]): PlantUserAccount[] {
  const normalized = list
    .map((item, idx) => normalizePlantUserRecord(item, idx))
    .filter((u): u is PlantUserAccount => Boolean(u))
    .map((u) => {
      const normEmail = (u.email || '').trim().toLowerCase();
      if (!isPrimaryAdminEmail(normEmail)) return u;
      return {
        ...u,
        email: getCanonicalPrimaryAdminEmail(normEmail),
        role: 'Plant Administrator' as PlantRole,
        department: u.department || 'Management',
        permissions: { ...FULL_ADMIN_PERMISSIONS },
        status: 'active' as const,
        revoked: false,
      };
    });

  const defaults = getDefaultMasterAdminList();
  const missing = defaults.filter(
    (def) =>
      !normalized.some(
        (u) => (u?.email || '').trim().toLowerCase() === def.email.toLowerCase()
      )
  );
  return [...missing, ...normalized];
}

function isRealAuthUid(uid?: string): boolean {
  return Boolean(
    uid &&
      !isSystemMasterUid(uid) &&
      !uid.startsWith('invite_') &&
      !uid.startsWith('staff_')
  );
}

function mergePlantUsers(local: PlantUserAccount[], remote: PlantUserAccount[]): PlantUserAccount[] {
  const byEmail = new Map<string, PlantUserAccount>();
  const addOrMerge = (rawCandidate: PlantUserAccount) => {
    const candidate = normalizePlantUserRecord(rawCandidate);
    if (!candidate?.email) return;
    const normEmail = candidate.email.trim().toLowerCase();
    const normalized: PlantUserAccount = { ...candidate, email: normEmail };
    const existing = byEmail.get(normEmail);
    if (!existing) {
      byEmail.set(normEmail, normalized);
      return;
    }
    const existingReal = isRealAuthUid(existing.uid);
    const candidateReal = isRealAuthUid(normalized.uid);
    if (candidateReal && !existingReal) {
      // Real Auth UID supersedes invite_/staff_ placeholder unless local placeholder is newer status change
      const preferStatus =
        (normalized.upd || 0) >= (existing.upd || 0) ? normalized.status : existing.status;
      const preferRevoked =
        (normalized.upd || 0) >= (existing.upd || 0) ? normalized.revoked : existing.revoked;
      byEmail.set(normEmail, {
        ...existing,
        ...normalized,
        status: preferStatus,
        revoked: preferRevoked,
      });
      return;
    }
    if (existingReal && !candidateReal) {
      if ((normalized.upd || 0) > (existing.upd || 0)) {
        byEmail.set(normEmail, { ...normalized, uid: existing.uid });
      }
      return;
    }
    if (existing.status === 'suspended' && normalized.status !== 'suspended') {
      if ((normalized.upd || 0) > (existing.upd || 0)) {
        byEmail.set(normEmail, normalized);
      }
    } else if ((normalized.upd || 0) >= (existing.upd || 0)) {
      byEmail.set(normEmail, normalized);
    }
  };

  local.forEach(addOrMerge);
  remote.forEach(addOrMerge);
  return ensureSystemMasterAdminInList(Array.from(byEmail.values()));
}

export async function flushPendingPlantUsers(): Promise<number> {
  repairPendingPlantUsersQueue();
  const authed = await ensureFirebaseAuth().catch(() => false);
  if (!authed || !auth.currentUser) return 0;
  if (isFirestorePathBlockedByRules('plant_users')) return 0;
  const currentEmail = (auth.currentUser.email || '').trim().toLowerCase();
  if (!isAuthorizedAdminEmail(currentEmail)) return 0;

  const local = getLocalPlantUsers();
  const pendingSet = new Set<string>(getPendingPlantUsersQueue());
  local.forEach((u) => {
    if (
      u?.uid &&
      !isSystemMasterUid(u.uid) &&
      (!u.sy || (u.upd && u.upd > u.sy))
    ) {
      pendingSet.add(u.uid);
    }
  });
  if (pendingSet.size === 0) return 0;

  let flushed = 0;
  for (const uid of Array.from(pendingSet)) {
    const found = local.find((u) => u.uid === uid);
    if (!found) {
      removePendingPlantUser(uid);
      continue;
    }
    try {
      const syncTs = Math.max(Date.now(), found.upd || 0);
      const normFoundEmail = found.email.trim().toLowerCase();
      const payload = deepSanitizeForFirestore({ ...found, email: normFoundEmail, sy: syncTs });
      await setDocWithTimeout(doc(db, 'plant_users', uid), payload, { merge: true });
      await setDocWithTimeout(
        doc(db, PLANT_USER_INVITES_COLLECTION, emailToInviteId(normFoundEmail)),
        payload,
        { merge: true }
      ).catch(() => {});
      removePendingPlantUser(uid);
      const latest = getLocalPlantUsers().map((u) =>
        u.uid === uid ? { ...found, email: normFoundEmail, sy: syncTs } : u
      );
      saveLocalPlantUsers(latest);
      flushed++;
    } catch (err: any) {
      if (isPermissionDeniedError(err)) {
        markFirestorePathBlockedByRules('plant_users');
        break;
      }
    }
  }
  return flushed;
}

function isCurrentSignedInUserAdminHint(): boolean {
  const email = (auth.currentUser?.email || getActiveSessionUser()?.email || '').trim().toLowerCase();
  if (!email) return false;
  if (isPrimaryAdminEmail(email)) return true;
  const cached = getLocalPlantUsers().find((u) => (u?.email || '').trim().toLowerCase() === email);
  return Boolean(
    cached &&
      cached.status !== 'suspended' &&
      !cached.revoked &&
      (cached.role === 'Plant Administrator' || cached.role === 'Production HOD')
  );
}

/**
 * Fetch plant_users directory directly from Firestore (Admins get full roster; non-admins read only their own clearance doc to isolate PII).
 */
export async function fetchPlantUsersDirectory(): Promise<PlantUserAccount[]> {
  try {
    const authed = await ensureFirebaseAuth().catch(() => false);
    if (!authed || !auth.currentUser) return getLocalPlantUsers();

    const currentUid = auth.currentUser.uid;
    const currentEmail = (auth.currentUser.email || '').trim().toLowerCase();
    const isPasswordUser = Boolean(
      auth.currentUser.providerData?.some((p) => p.providerId === 'password')
    );

    // First verify own clearance document & compare with any newer admin-issued invite
    let ownAccount: PlantUserAccount | null = null;
    let serverReachable = false;
    try {
      const ownSnap = await getDocServerFirst(doc(db, 'plant_users', currentUid));
      serverReachable = true;
      if (ownSnap.exists()) {
        const raw = ownSnap.data() as PlantUserAccount;
        ownAccount = { ...raw, uid: raw.uid || ownSnap.id, sy: raw.sy || raw.upd || 1 };
      }
      if (currentEmail) {
        const synced = await tryClaimPlantUserInviteDoc(
          currentUid,
          currentEmail,
          Boolean(auth.currentUser.emailVerified),
          isPasswordUser ? 'password' : 'google',
          ownAccount
        );
        if (synced) ownAccount = synced;
      }
      if (!ownAccount && currentEmail) {
        const q = query(collection(db, 'plant_users'), where('email', '==', currentEmail));
        const qSnap = await getCollectionDocsServerFirst(q);
        qSnap.forEach((d) => {
          const raw = d.data() as PlantUserAccount;
          ownAccount = { ...raw, uid: raw.uid || d.id, sy: raw.sy || raw.upd || 1 };
        });
      }
      if (!ownAccount && currentEmail) {
        const inv = await fetchActiveInviteForEmail(currentUid, currentEmail).catch(() => null);
        if (inv) {
          const claimedOwn = await tryClaimPlantUserInviteDoc(
            currentUid,
            currentEmail,
            Boolean(auth.currentUser.emailVerified),
            isPasswordUser ? 'password' : 'google',
            null
          );
          ownAccount = claimedOwn || { ...inv, uid: currentUid, sy: inv.sy || inv.upd || 1 };
        }
      }
      if (!ownAccount && currentEmail && !isPrimaryAdminEmail(currentEmail)) {
        ownAccount = await autoProvisionOpenPlantUserProfile(
          currentUid,
          currentEmail,
          isPasswordUser ? 'password' : 'google',
          auth.currentUser.displayName
        );
      }
    } catch {}

    const isAdminUser =
      isPrimaryAdminEmail(currentEmail) ||
      Boolean(
        ownAccount &&
          ownAccount.status !== 'suspended' &&
          !ownAccount.revoked &&
          (ownAccount.role === 'Plant Administrator' || ownAccount.role === 'Production HOD')
      );

    if (isPrimaryAdminEmail(currentEmail)) {
      await ensurePrimaryAdminPlantUserDoc(
        currentUid,
        currentEmail,
        Boolean(auth.currentUser.emailVerified),
        auth.currentUser.displayName
      );
    }

    if (isAdminUser) {
      const snap = await getCollectionDocsServerFirst(collection(db, 'plant_users'));
      const remote: PlantUserAccount[] = [];
      snap.forEach((d) => {
        const rawUser = d.data() as PlantUserAccount;
        remote.push({
          ...rawUser,
          uid: rawUser.uid || d.id,
          sy: rawUser.sy || rawUser.upd || 1,
        });
      });

      // Also include any invites stored in plant_user_invites that aren't in plant_users yet
      try {
        const invSnap = await getCollectionDocsServerFirst(
          collection(db, PLANT_USER_INVITES_COLLECTION)
        );
        invSnap.forEach((d) => {
          const rawInv = d.data() as PlantUserAccount;
          if (!rawInv?.email) return;
          remote.push({
            ...rawInv,
            uid: rawInv.uid || `invite_${d.id}`,
            sy: rawInv.sy || rawInv.upd || 1,
          });
        });
      } catch {}

      const local = getLocalPlantUsers();
      const mergedRaw = mergePlantUsers(local, remote);
      clearSyncedPlantUsersFromQueue(local, remote);
      const merged = queueLocalPlantUsersMissingFromRemote(mergedRaw, remote);
      saveLocalPlantUsers(merged);
      markPlantUsersServerLoaded();
      return merged;
    }

    // Non-admins keep own verified record (or existing local cached self record during transient offline/network blips)
    const fallbackOwn =
      ownAccount ||
      (!serverReachable && currentEmail
        ? getLocalPlantUsers().find((u) => (u?.email || '').trim().toLowerCase() === currentEmail) || null
        : null);
    const scopedList = ensureSystemMasterAdminInList(fallbackOwn ? [fallbackOwn] : []);
    saveLocalPlantUsers(scopedList);
    markPlantUsersServerLoaded();
    return scopedList;
  } catch {
    // Fallback cleanly to local plant users cache
  }
  return getLocalPlantUsers();
}

function isAuthorizedAdminEmail(email: string): boolean {
  const norm = normalizePlantLoginIdentifier(email);
  if (!norm) return false;
  if (isPrimaryAdminEmail(norm)) return true;
  const staff = getLocalPlantUsers().find((u) => (u?.email || '').trim().toLowerCase() === norm);
  if (
    staff &&
    staff.status !== 'suspended' &&
    !staff.revoked &&
    (staff.role === 'Plant Administrator' || staff.role === 'Production HOD')
  ) {
    return true;
  }
  return false;
}

/**
 * Real-time subscription to plant_users clearance (Admins listen to roster; non-admins listen strictly to their own doc)
 */
export function subscribePlantUsers(
  onUpdate: (users: PlantUserAccount[]) => void
) {
  const initial = getLocalPlantUsers();
  onUpdate(initial);

  let unsub: (() => void) | null = null;
  let cancelled = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let activeMode: 'all' | 'self' | null = null;
  let starting = false;

  const scheduleRetry = () => {
    if (cancelled || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!cancelled) start();
    }, 3000);
  };

  const unsubBus = subscribeCloudSyncBus((topic) => {
    if (!cancelled && (topic === 'plant_users' || topic === 'all')) {
      onUpdate(getLocalPlantUsers());
    }
  });

  const start = async () => {
    if (starting || cancelled) return;
    starting = true;
    try {
      const authed = await ensureFirebaseAuth().catch(() => false);
      if (cancelled || !authed || !auth.currentUser) return;
      let useAdminRoster = isCurrentSignedInUserAdminHint();
      if (!useAdminRoster) {
        const ownUid = auth.currentUser.uid;
        try {
          const ownCheck = await getDocServerFirst(doc(db, 'plant_users', ownUid));
          if (ownCheck.exists()) {
            const rawOwn = ownCheck.data() as PlantUserAccount;
            const ownUser: PlantUserAccount = {
              ...rawOwn,
              uid: rawOwn.uid || ownCheck.id,
              sy: rawOwn.sy || rawOwn.upd || 1,
            };
            cacheVerifiedUserLocally(ownUser);
            if (
              ownUser.status !== 'suspended' &&
              !ownUser.revoked &&
              (ownUser.role === 'Plant Administrator' || ownUser.role === 'Production HOD')
            ) {
              useAdminRoster = true;
            }
          }
        } catch {}
      }
      if (cancelled || !auth.currentUser) return;

      const targetMode: 'all' | 'self' = useAdminRoster ? 'all' : 'self';
      if (unsub && activeMode === targetMode) return;
      if (unsub) {
        unsub();
        unsub = null;
        activeMode = null;
      }

      if (targetMode === 'all') {
        activeMode = 'all';
        const colRef = collection(db, 'plant_users');
        unsub = onSnapshot(
          colRef,
          { includeMetadataChanges: true },
          (snapshot) => {
            clearFirestorePathBlockedByRules('plant_users');
            const remote: PlantUserAccount[] = [];
            snapshot.forEach((d) => {
              const rawUser = d.data() as PlantUserAccount;
              remote.push({
                ...rawUser,
                uid: rawUser.uid || d.id,
                sy: rawUser.sy || rawUser.upd || 1,
              });
            });
            const local = getLocalPlantUsers();
            const mergedRaw = mergePlantUsers(local, remote);
            const merged = !snapshot.metadata.fromCache
              ? queueLocalPlantUsersMissingFromRemote(mergedRaw, remote)
              : mergedRaw;
            clearSyncedPlantUsersFromQueue(local, remote);
            saveLocalPlantUsers(merged);
            onUpdate(merged);

            if (!snapshot.metadata.fromCache) {
              markPlantUsersServerLoaded();
              flushPendingPlantUsers().catch(() => {});
            }
          },
          (err) => {
            activeMode = null;
            if (unsub) {
              try {
                unsub();
              } catch {}
              unsub = null;
            }
            if (isPermissionDeniedError(err)) {
              markFirestorePathBlockedByRules('plant_users');
            }
            scheduleRetry();
          }
        );
      } else {
        activeMode = 'self';
        const currentUid = auth.currentUser.uid;
        unsub = onSnapshot(
          doc(db, 'plant_users', currentUid),
          { includeMetadataChanges: true },
          (docSnap) => {
            clearFirestorePathBlockedByRules('plant_users');
            const remote: PlantUserAccount[] = [];
            let promotedToAdmin = false;
            if (docSnap.exists()) {
              const rawUser = docSnap.data() as PlantUserAccount;
              const ownAccount: PlantUserAccount = {
                ...rawUser,
                uid: rawUser.uid || docSnap.id,
                sy: rawUser.sy || rawUser.upd || 1,
              };
              remote.push(ownAccount);
              if (
                ownAccount.status !== 'suspended' &&
                !ownAccount.revoked &&
                (ownAccount.role === 'Plant Administrator' || ownAccount.role === 'Production HOD')
              ) {
                promotedToAdmin = true;
                cacheVerifiedUserLocally(ownAccount);
              }
            }
            if (promotedToAdmin) {
              if (!docSnap.metadata.fromCache) {
                markPlantUsersServerLoaded();
              }
              start();
              return;
            }
            const scoped = ensureSystemMasterAdminInList(remote);
            saveLocalPlantUsers(scoped);
            onUpdate(scoped);
            if (!docSnap.metadata.fromCache) {
              markPlantUsersServerLoaded();
            }
          },
          (err) => {
            activeMode = null;
            if (unsub) {
              try {
                unsub();
              } catch {}
              unsub = null;
            }
            if (isPermissionDeniedError(err)) {
              markFirestorePathBlockedByRules('plant_users');
            }
            scheduleRetry();
          }
        );
      }
    } catch {
      activeMode = null;
      scheduleRetry();
    } finally {
      starting = false;
    }
  };

  start();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingPlantUsers().catch(() => {});
    if (!unsub) {
      start();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  return () => {
    cancelled = true;
    unsubBus();
    if (retryTimer) clearTimeout(retryTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (unsub) unsub();
  };
}

export interface CreateOrUnblockAccountResult extends PlantUserAccount {
  cloudSynced: boolean;
  cloudError?: string;
  linkedExistingAuth?: boolean;
  passwordMismatchInAuth?: boolean;
  resetEmailSent?: boolean;
}

/**
 * Admin-Only Operator / Staff Login Registration & Blocked Firebase Account Recovery
 * Supports either full email or short username (auto-normalized to @plant.co.zw).
 * Handles both brand-new Firebase Auth accounts AND pre-existing / blocked Firebase Auth / Google Sign-In accounts seamlessly inside the APK.
 */
export async function adminCreateOperatorAccount(
  adminAuthorizerEmail: string,
  newIdentifier: string,
  newPassword: string,
  displayName: string,
  role: PlantRole = 'Machine Operator',
  department: string = 'Production',
  permissions?: UserPermissions,
  adminPassword?: string,
  options?: { allowExistingWithoutPassword?: boolean; sendResetOnMismatch?: boolean }
): Promise<CreateOrUnblockAccountResult> {
  if (!isAuthorizedAdminEmail(adminAuthorizerEmail)) {
    throw new Error(
      `Unauthorized: ${adminAuthorizerEmail} is not a designated Admin or Production HOD.`
    );
  }

  let normalizedEmail = newIdentifier.trim().toLowerCase();
  if (normalizedEmail && !normalizedEmail.includes('@')) {
    normalizedEmail = `${normalizedEmail}@plant.co.zw`;
  }

  const trimmedPassword = (newPassword || '').trim();
  const allowNoPasswordExisting = Boolean(options?.allowExistingWithoutPassword);

  if (!normalizedEmail) {
    throw new Error('Login ID or Email is required.');
  }
  if (!allowNoPasswordExisting && (!trimmedPassword || trimmedPassword.length < 6)) {
    throw new Error('Password must be at least 6 characters (or enable "Activate Existing Google/Firebase Email").');
  }

  const inviteId = emailToInviteId(normalizedEmail);
  const existingLocal = getLocalPlantUsers().find(
    (u) => u.email.trim().toLowerCase() === normalizedEmail
  );

  const secondaryAppName = `AdminProvision_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);
  let adminSecondaryDb: Firestore | null = null;

  try {
    await ensureFirebaseAuth().catch(() => false);
    let createdUid = existingLocal?.uid && !isSystemMasterUid(existingLocal.uid)
      ? existingLocal.uid
      : `invite_${inviteId}`;
    let linkedExistingAuth = false;
    let passwordMismatchInAuth = false;
    let resetEmailSent = false;

    if (trimmedPassword.length >= 6) {
      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, normalizedEmail, trimmedPassword);
        createdUid = cred.user.uid;
        if (displayName && cred.user) {
          await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
        }
      } catch (authErr: any) {
        if (authErr?.code === 'auth/email-already-in-use') {
          linkedExistingAuth = true;
          try {
            const existingCred = await signInWithEmailAndPassword(
              secondaryAuth,
              normalizedEmail,
              trimmedPassword
            );
            createdUid = existingCred.user.uid;
          } catch {
            passwordMismatchInAuth = true;
            createdUid =
              existingLocal?.uid && !isSystemMasterUid(existingLocal.uid)
                ? existingLocal.uid
                : `invite_${inviteId}`;
            if (
              options?.sendResetOnMismatch !== false &&
              !normalizedEmail.endsWith('@plant.co.zw') &&
              !normalizedEmail.endsWith('@plant.com')
            ) {
              await sendPasswordResetEmail(auth, normalizedEmail)
                .then(() => {
                  resetEmailSent = true;
                })
                .catch(() => {});
            }
          }
        } else {
          throw authErr;
        }
      }
    } else {
      linkedExistingAuth = true;
    }

    const resolvedDisplayName =
      String(displayName || '').trim() || existingLocal?.displayName || normalizedEmail.split('@')[0].toUpperCase();
    const effectiveRole: PlantRole = role;
    const effectivePermissions: UserPermissions = permissions
      ? { ...ZERO_PERMISSIONS, ...permissions }
      : getDefaultPermissionsForRole(effectiveRole);

    const nowMs = Date.now();
    const authMethod: 'password' | 'google_only' =
      allowNoPasswordExisting && trimmedPassword.length < 6 ? 'google_only' : 'password';
    const newAccount: PlantUserAccount = {
      uid: createdUid,
      email: normalizedEmail,
      displayName: resolvedDisplayName,
      role: effectiveRole,
      department: department || 'Plant Floor',
      permissions: effectivePermissions,
      createdBy: String(adminAuthorizerEmail || '').trim(),
      createdAt: existingLocal?.createdAt || new Date(nowMs).toISOString(),
      status: 'active',
      authMethod,
      upd: nowMs,
      sy: 0,
      revoked: false,
    };

    const stored = getLocalPlantUsers();
    const updatedLocal = [
      newAccount,
      ...stored.filter(
        (u) =>
          u.uid !== newAccount.uid &&
          String(u.email || '').trim().toLowerCase() !== normalizedEmail
      ),
    ];
    saveLocalPlantUsers(ensureSystemMasterAdminInList(updatedLocal));
    addPendingPlantUser(newAccount.uid);
    notifyCloudSyncBus('plant_users');

    let cloudSynced = false;
    let cloudError: string | undefined;

    try {
      clearFirestorePathBlockedByRules('plant_users');
      clearFirestorePathBlockedByRules(PLANT_USER_INVITES_COLLECTION);
      const syncTs = Math.max(Date.now(), nowMs);
      const syncedPayload = deepSanitizeForFirestore({ ...newAccount, sy: syncTs });

      const writeUserDocs = async (targetDb: Firestore) => {
        await setDocWithTimeout(doc(targetDb, 'plant_users', createdUid), syncedPayload, { merge: true });
        await setDocWithTimeout(
          doc(targetDb, PLANT_USER_INVITES_COLLECTION, inviteId),
          syncedPayload,
          { merge: true }
        );
        // Ensure deterministic invite doc AND any existing real-UID doc for this email are activated immediately
        if (createdUid !== `invite_${inviteId}`) {
          await setDocWithTimeout(
            doc(targetDb, 'plant_users', `invite_${inviteId}`),
            deepSanitizeForFirestore({ ...syncedPayload, uid: `invite_${inviteId}` }),
            { merge: true }
          ).catch(() => {});
        }
        await syncMatchedPlantUserDocsByEmailServerSide(targetDb, normalizedEmail, syncedPayload);
      };

      if (auth.currentUser) {
        await writeUserDocs(db);
        cloudSynced = true;
      } else if (adminPassword) {
        await signOut(secondaryAuth).catch(() => {});
        const adminCred = await signInWithEmailAndPassword(
          secondaryAuth,
          adminAuthorizerEmail.trim().toLowerCase(),
          adminPassword.trim()
        );
        try {
          adminSecondaryDb = initializeFirestore(
            secondaryApp,
            {
              ignoreUndefinedProperties: true,
              experimentalAutoDetectLongPolling: true,
              localCache: memoryLocalCache(),
            },
            dbId
          );
        } catch {
          adminSecondaryDb = getFirestore(secondaryApp, dbId);
        }
        await writeUserDocs(adminSecondaryDb);
        const authorizerNorm = adminAuthorizerEmail.trim().toLowerCase();
        if (isPrimaryAdminEmail(authorizerNorm)) {
          await setDocWithTimeout(
            doc(adminSecondaryDb, 'plant_users', adminCred.user.uid),
            deepSanitizeForFirestore({
              uid: adminCred.user.uid,
              email: getCanonicalPrimaryAdminEmail(authorizerNorm),
              displayName: adminCred.user.displayName || 'Plant Administrator',
              role: 'Plant Administrator',
              department: 'Management',
              permissions: { ...FULL_ADMIN_PERMISSIONS },
              status: 'active',
              revoked: false,
              upd: syncTs,
              sy: syncTs,
            }),
            { merge: true }
          ).catch(() => {});
        }
        cloudSynced = true;
      } else {
        cloudError = 'Admin Firebase Auth session is not active on this device yet.';
      }

      if (cloudSynced) {
        removePendingPlantUser(createdUid);
        saveLocalPlantUsers(
          getLocalPlantUsers().map((u) => (u.uid === createdUid ? { ...u, sy: syncTs } : u))
        );
        notifyCloudSyncBus('plant_users');
      }
    } catch (dbErr: any) {
      cloudError = dbErr?.message || String(dbErr);
      if (isPermissionDeniedError(dbErr)) {
        markFirestorePathBlockedByRules('plant_users');
      }
    }

    if (adminSecondaryDb) {
      await terminate(adminSecondaryDb).catch(() => {});
      adminSecondaryDb = null;
    }
    await signOut(secondaryAuth).catch(() => {});
    await deleteApp(secondaryApp).catch(() => {});

    return {
      ...newAccount,
      sy: cloudSynced ? Date.now() : 0,
      cloudSynced,
      cloudError,
      linkedExistingAuth,
      passwordMismatchInAuth,
      resetEmailSent,
    };
  } catch (err) {
    if (adminSecondaryDb) {
      await terminate(adminSecondaryDb).catch(() => {});
    }
    await signOut(secondaryAuth).catch(() => {});
    await deleteApp(secondaryApp).catch(() => {});
    throw err;
  }
}

/**
 * Admin-Only: Update User Role, Department, Status & Confidential Permissions
 */
export async function adminUpdateUserAccess(
  adminAuthorizerEmail: string,
  targetUser: PlantUserAccount,
  updates: {
    displayName?: string;
    role: PlantRole;
    department: string;
    permissions: UserPermissions;
    status?: 'active' | 'suspended';
  }
): Promise<PlantUserAccount> {
  if (!isAuthorizedAdminEmail(adminAuthorizerEmail)) {
    throw new Error(
      'Unauthorized: Only Plant Administrators or Production HOD can edit confidentiality permissions.'
    );
  }

  const normEmail = String(targetUser?.email || '').trim().toLowerCase();
  const isRootMaster = isPrimaryAdminEmail(normEmail);
  const nextDisplayName = String(updates.displayName || '').trim() || targetUser.displayName;
  const nextStatus = isRootMaster ? 'active' : updates.status || targetUser.status || 'active';
  const nowMs = Date.now();

  const updatedAccount: PlantUserAccount = {
    ...targetUser,
    email: normEmail,
    displayName: nextDisplayName,
    role: isRootMaster ? 'Plant Administrator' : updates.role,
    department: isRootMaster ? 'Management' : updates.department,
    permissions: isRootMaster
      ? { ...FULL_ADMIN_PERMISSIONS }
      : nextStatus === 'suspended'
      ? { ...ZERO_PERMISSIONS }
      : { ...ZERO_PERMISSIONS, ...updates.permissions },
    status: nextStatus,
    revoked: isRootMaster ? false : nextStatus === 'suspended',
    revokedAt: !isRootMaster && nextStatus === 'suspended' ? new Date(nowMs).toISOString() : undefined,
    upd: nowMs,
    sy: 0,
  };

  // Persist locally & queue first so outbox guarantees delivery across devices
  const stored = getLocalPlantUsers();
  const idx = stored.findIndex(
    (u) => u.uid === updatedAccount.uid || String(u.email || '').toLowerCase() === normEmail
  );
  if (idx >= 0) {
    stored[idx] = updatedAccount;
  } else {
    stored.push(updatedAccount);
  }
  saveLocalPlantUsers(stored);
  addPendingPlantUser(updatedAccount.uid);
  notifyCloudSyncBus('plant_users');

  try {
    await ensureFirebaseAuth();
    clearFirestorePathBlockedByRules('plant_users');
    const syncTs = Math.max(Date.now(), nowMs);
    const syncedPayload = deepSanitizeForFirestore({ ...updatedAccount, sy: syncTs });
    await setDocWithTimeout(doc(db, 'plant_users', updatedAccount.uid), syncedPayload, {
      merge: true,
    });
    const invId = emailToInviteId(normEmail);
    await setDocWithTimeout(
      doc(db, PLANT_USER_INVITES_COLLECTION, invId),
      syncedPayload,
      { merge: true }
    ).catch(() => {});
    if (updatedAccount.uid !== `invite_${invId}`) {
      await setDocWithTimeout(
        doc(db, 'plant_users', `invite_${invId}`),
        deepSanitizeForFirestore({ ...syncedPayload, uid: `invite_${invId}` }),
        { merge: true }
      ).catch(() => {});
    }
    await syncMatchedPlantUserDocsByEmailServerSide(db, normEmail, syncedPayload);
    removePendingPlantUser(updatedAccount.uid);
    saveLocalPlantUsers(
      getLocalPlantUsers().map((u) => (u.uid === updatedAccount.uid ? { ...u, sy: syncTs } : u))
    );
    notifyCloudSyncBus('plant_users');
  } catch {
    // Queued locally in outbox for background retry
  }

  return updatedAccount;
}

function resolveActivatedAccountPermissions(acc: PlantUserAccount): UserPermissions {
  const normEmail = (acc.email || '').trim().toLowerCase();
  const displayLower = (acc.displayName || '').trim().toLowerCase();
  if (isPrimaryAdminEmail(normEmail) || acc.role === 'Plant Administrator') {
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  if (acc.role === 'Production HOD') {
    return {
      ...FULL_ADMIN_PERMISSIONS,
      ...(acc.permissions || {}),
      dispatchHODConfirm: true,
      dieselHODApprove: true,
      dieselGRN: true,
      dieselFuelRequest: true,
      manageMachinesAndSync: true,
    };
  }
  const base =
    acc.permissions && Object.values(acc.permissions).some(Boolean)
      ? { ...ZERO_PERMISSIONS, ...acc.permissions }
      : getDefaultPermissionsForRole(acc.role || 'Machine Operator');
  if (normEmail.includes('taku') || displayLower.includes('taku')) {
    return {
      ...base,
      viewMachineStatus: true,
      dieselFuelRequest: true,
      dieselGRN: true,
    };
  }
  return base;
}

/**
 * Admin-Only: Unblock, Activate & Restore Cloud + Email/Password Access inside the APK for ALL accounts.
 * Merges local cache, remote plant_users, and remote plant_user_invites, activates every account,
 * upgrades Admin/HOD/Taku permissions cleanly, updates all matching UID docs, and optionally sets Auth passwords.
 */
export async function unblockAndCreateAllAccountsInApk(
  adminAuthorizerEmail: string,
  options?: { defaultPasswordForUnprovisioned?: string }
): Promise<{
  totalProcessed: number;
  syncedCount: number;
  authCreatedCount: number;
  failedCount: number;
  lastError?: string;
}> {
  if (!isAuthorizedAdminEmail(adminAuthorizerEmail)) {
    throw new Error('Unauthorized: Only Plant Administrators or Production HOD can restore accounts.');
  }

  resetFirestorePathAccessCache();
  const authed = await ensureFirebaseAuth().catch(() => false);
  if (!authed || !auth.currentUser) {
    throw new Error('Sign in with your Firebase Administrator session first to restore all accounts.');
  }

  if (isPrimaryAdminEmail(auth.currentUser.email)) {
    await ensurePrimaryAdminPlantUserDoc(
      auth.currentUser.uid,
      auth.currentUser.email!,
      Boolean(auth.currentUser.emailVerified),
      auth.currentUser.displayName
    );
  }

  // Pull both plant_users and plant_user_invites from Firestore so zero accounts on any device are missed
  const remoteAccounts: PlantUserAccount[] = [];
  const docIdsByEmail = new Map<string, Set<string>>();
  const recordDocEmail = (docId: string, rawEmail?: string) => {
    const em = (rawEmail || '').trim().toLowerCase();
    if (!em || isSystemMasterUid(docId)) return;
    if (!docIdsByEmail.has(em)) docIdsByEmail.set(em, new Set());
    docIdsByEmail.get(em)!.add(docId);
  };

  try {
    const usersSnap = await getCollectionDocsServerFirst(collection(db, 'plant_users'));
    usersSnap.forEach((d) => {
      const u = d.data() as PlantUserAccount;
      if (u?.email) {
        remoteAccounts.push({ ...u, uid: u.uid || d.id });
        recordDocEmail(d.id, u.email);
      }
    });
  } catch {}
  try {
    const invitesSnap = await getCollectionDocsServerFirst(
      collection(db, PLANT_USER_INVITES_COLLECTION)
    );
    invitesSnap.forEach((d) => {
      const u = d.data() as PlantUserAccount;
      if (u?.email) remoteAccounts.push({ ...u, uid: u.uid || `invite_${d.id}` });
    });
  } catch {}

  const currentList = mergePlantUsers(getLocalPlantUsers(), remoteAccounts);
  const nowMs = Date.now();
  const bulkPassword = (options?.defaultPasswordForUnprovisioned || '').trim();
  const hasBulkPassword = bulkPassword.length >= 6;

  let secondaryApp: ReturnType<typeof initializeApp> | null = null;
  let secondaryAuth: ReturnType<typeof getAuth> | null = null;
  if (hasBulkPassword) {
    secondaryApp = initializeApp(
      firebaseConfig,
      `AdminBulkRestore_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    );
    secondaryAuth = getAuth(secondaryApp);
  }

  let syncedCount = 0;
  let authCreatedCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;

  const updatedList: PlantUserAccount[] = [];
  const signedInMasterEmail = (auth.currentUser.email || '').trim().toLowerCase();
  try {
    for (const acc of currentList) {
      const normEmail = (acc.email || '').trim().toLowerCase();
      if (!normEmail) continue;

      const isMasterRow = isPrimaryAdminEmail(normEmail);
      const isSignedInAsThisMaster = isMasterRow && normEmail === signedInMasterEmail;

      let resolvedUid =
        isSignedInAsThisMaster && isSystemMasterUid(acc.uid)
          ? auth.currentUser.uid
          : !isSystemMasterUid(acc.uid) && acc.uid
          ? acc.uid
          : `invite_${emailToInviteId(normEmail)}`;

      if (!isMasterRow && secondaryAuth && hasBulkPassword) {
        try {
          const cred = await createUserWithEmailAndPassword(secondaryAuth, normEmail, bulkPassword);
          resolvedUid = cred.user.uid;
          authCreatedCount++;
          await updateProfile(cred.user, {
            displayName: acc.displayName || normEmail.split('@')[0].toUpperCase(),
          }).catch(() => {});
          await signOut(secondaryAuth).catch(() => {});
        } catch (authErr: any) {
          if (authErr?.code === 'auth/email-already-in-use') {
            try {
              const existingCred = await signInWithEmailAndPassword(
                secondaryAuth,
                normEmail,
                bulkPassword
              );
              resolvedUid = existingCred.user.uid;
              await signOut(secondaryAuth).catch(() => {});
            } catch {}
          }
        }
      }

      const restoredPerms = resolveActivatedAccountPermissions(acc);

      const activated: PlantUserAccount = {
        ...acc,
        uid: resolvedUid,
        email: normEmail,
        role: isMasterRow ? 'Plant Administrator' : acc.role || 'Machine Operator',
        department: acc.department || (isMasterRow ? 'Management' : 'Extrusion & Production'),
        permissions: restoredPerms,
        status: 'active',
        authMethod: acc.authMethod === 'google_only' && !hasBulkPassword ? 'google_only' : 'password',
        revoked: false,
        revokedAt: undefined,
        upd: Math.max(nowMs, acc.upd || 0),
      };

      const inviteId = emailToInviteId(normEmail);
      try {
        const payload = deepSanitizeForFirestore({ ...activated, sy: nowMs });
        if (!isSystemMasterUid(resolvedUid)) {
          await setDocWithTimeout(doc(db, 'plant_users', resolvedUid), payload, { merge: true });
        }
        await setDocWithTimeout(
          doc(db, PLANT_USER_INVITES_COLLECTION, inviteId),
          payload,
          { merge: true }
        );
        if (resolvedUid !== `invite_${inviteId}`) {
          await setDocWithTimeout(
            doc(db, 'plant_users', `invite_${inviteId}`),
            deepSanitizeForFirestore({ ...payload, uid: `invite_${inviteId}` }),
            { merge: true }
          ).catch(() => {});
        }
        // Propagate activation to EVERY pre-existing Firestore UID document for this email
        const matchingIds = docIdsByEmail.get(normEmail);
        if (matchingIds) {
          for (const extraDocId of matchingIds) {
            if (extraDocId === resolvedUid || extraDocId === `invite_${inviteId}`) continue;
            await setDocWithTimeout(
              doc(db, 'plant_users', extraDocId),
              deepSanitizeForFirestore({ ...payload, uid: extraDocId }),
              { merge: true }
            ).catch(() => {});
          }
        }
        removePendingPlantUser(resolvedUid);
        updatedList.push({ ...activated, sy: nowMs });
        syncedCount++;
      } catch (err: any) {
        failedCount++;
        lastError = err?.message || String(err);
        updatedList.push(activated);
      }
    }
  } finally {
    if (secondaryAuth) {
      await signOut(secondaryAuth).catch(() => {});
    }
    if (secondaryApp) {
      await deleteApp(secondaryApp).catch(() => {});
    }
  }

  saveLocalPlantUsers(ensureSystemMasterAdminInList(updatedList));
  await fetchPlantUsersDirectory().catch(() => {});
  notifyCloudSyncBus('plant_users');

  return {
    totalProcessed: syncedCount + failedCount,
    syncedCount,
    authCreatedCount,
    failedCount,
    lastError,
  };
}

/**
 * Admin-Only: Explicitly activates Taku's account (Diesel Fuel Request & GRN + active clearance)
 * AND repairs/activates every Admin & Production HOD account across all Firestore UID docs & invites.
 */
export async function activateTakuAndAdminAccountsInApk(
  adminAuthorizerEmail: string,
  options?: { takuIdentifier?: string; takuPassword?: string }
): Promise<{
  takuAccount: PlantUserAccount;
  adminCount: number;
  authCreated: boolean;
}> {
  if (!isAuthorizedAdminEmail(adminAuthorizerEmail)) {
    throw new Error('Unauthorized: Only Plant Administrators or Production HOD can activate accounts.');
  }

  resetFirestorePathAccessCache();
  const authed = await ensureFirebaseAuth().catch(() => false);
  if (!authed || !auth.currentUser) {
    throw new Error('Sign in online as Plant Administrator first to activate Taku and Admin accounts.');
  }

  // First ensure Master Admin + pull full server directory
  await ensurePrimaryAdminPlantUserDoc(
    auth.currentUser.uid,
    auth.currentUser.email || PRIMARY_ADMIN_EMAIL,
    Boolean(auth.currentUser.emailVerified),
    auth.currentUser.displayName
  );
  const currentDirectory = await fetchPlantUsersDirectory().catch(() => getLocalPlantUsers());
  const nowMs = Date.now();
  const signedInMasterEmail = (auth.currentUser.email || '').trim().toLowerCase();

  // 1. Activate ALL Admin & Production HOD accounts online across all matching UID docs
  const adminTargets = currentDirectory.filter(
    (u) =>
      isPrimaryAdminEmail(u.email) ||
      u.role === 'Plant Administrator' ||
      u.role === 'Production HOD'
  );
  let adminCount = 0;
  for (const adm of adminTargets) {
    const normEmail = String(adm?.email || '').trim().toLowerCase();
    if (!normEmail) continue;
    const isMaster = isPrimaryAdminEmail(normEmail);
    const isSignedInAsThisMaster = isMaster && normEmail === signedInMasterEmail;
    const resolvedUid =
      isSignedInAsThisMaster && isSystemMasterUid(adm.uid)
        ? auth.currentUser.uid
        : !isSystemMasterUid(adm.uid) && adm.uid
        ? adm.uid
        : `invite_${emailToInviteId(normEmail)}`;
    const updatedAdm: PlantUserAccount = {
      ...adm,
      uid: resolvedUid,
      email: normEmail,
      role: isMaster ? 'Plant Administrator' : adm.role,
      department: adm.department || 'Management',
      permissions: { ...FULL_ADMIN_PERMISSIONS },
      status: 'active',
      revoked: false,
      revokedAt: undefined,
      upd: Math.max(nowMs, (adm.upd || 0) + 1),
      sy: nowMs,
    };
    const payload = deepSanitizeForFirestore(updatedAdm);
    const invId = emailToInviteId(normEmail);
    if (!isSystemMasterUid(resolvedUid)) {
      await setDocWithTimeout(doc(db, 'plant_users', resolvedUid), payload, { merge: true }).catch(() => {});
    }
    await setDocWithTimeout(doc(db, PLANT_USER_INVITES_COLLECTION, invId), payload, { merge: true }).catch(() => {});
    if (resolvedUid !== `invite_${invId}`) {
      await setDocWithTimeout(
        doc(db, 'plant_users', `invite_${invId}`),
        deepSanitizeForFirestore({ ...payload, uid: `invite_${invId}` }),
        { merge: true }
      ).catch(() => {});
    }
    await syncMatchedPlantUserDocsByEmailServerSide(db, normEmail, payload);
    adminCount++;
  }

  // 2. Find ALL existing Taku entries or provision primary Taku account (taku@plant.co.zw / TAKUDZWA ZIMANI)
  const customIdent = (options?.takuIdentifier || '').trim().toLowerCase();
  const explicitEmail = customIdent
    ? customIdent.includes('@')
      ? customIdent
      : `${customIdent}@plant.co.zw`
    : '';

  const takuMatches = currentDirectory.filter((u) => {
    const em = (u.email || '').trim().toLowerCase();
    const nm = (u.displayName || '').trim().toLowerCase();
    if (explicitEmail && em === explicitEmail) return true;
    return em.includes('taku') || nm.includes('taku');
  });

  const primaryTakuEmail =
    explicitEmail || takuMatches[0]?.email?.trim().toLowerCase() || 'taku@plant.co.zw';
  const existingTaku = takuMatches[0];
  const takuPerms: UserPermissions = resolveActivatedAccountPermissions({
    ...(existingTaku || {
      uid: `invite_${emailToInviteId(primaryTakuEmail)}`,
      email: primaryTakuEmail,
      displayName: 'TAKUDZWA ZIMANI (Stores / Diesel)',
      role: 'Forklift Driver',
      department: 'Warehouse & Dispatch (WH)',
      permissions: { ...ZERO_PERMISSIONS },
      createdBy: adminAuthorizerEmail,
      createdAt: new Date(nowMs).toISOString(),
      status: 'active',
    }),
    permissions: {
      ...getDefaultPermissionsForRole(existingTaku?.role || 'Forklift Driver'),
      ...(existingTaku?.permissions || {}),
      viewMachineStatus: true,
      dieselFuelRequest: true,
      dieselGRN: true,
      dispatchWHConfirm: existingTaku?.permissions?.dispatchWHConfirm ?? true,
    },
  });

  let takuAuthCreated = false;
  const trimmedPw = (options?.takuPassword || '').trim();
  const createdOrUpdatedTaku = await adminCreateOperatorAccount(
    adminAuthorizerEmail,
    primaryTakuEmail,
    trimmedPw,
    existingTaku?.displayName || 'TAKUDZWA ZIMANI',
    existingTaku?.role || 'Forklift Driver',
    existingTaku?.department || 'Warehouse & Dispatch (WH)',
    takuPerms,
    undefined,
    { allowExistingWithoutPassword: trimmedPw.length < 6, sendResetOnMismatch: false }
  );
  if (trimmedPw.length >= 6 && !createdOrUpdatedTaku.passwordMismatchInAuth) {
    takuAuthCreated = true;
  }

  // Also activate any secondary Taku rows if more than one email existed
  for (const extraTaku of takuMatches.slice(1)) {
    await adminUpdateUserAccess(adminAuthorizerEmail, extraTaku, {
      displayName: extraTaku.displayName,
      role: extraTaku.role,
      department: extraTaku.department,
      permissions: resolveActivatedAccountPermissions(extraTaku),
      status: 'active',
    }).catch(() => {});
  }

  await fetchPlantUsersDirectory().catch(() => {});
  notifyCloudSyncBus('plant_users');

  return {
    takuAccount: createdOrUpdatedTaku,
    adminCount,
    authCreated: takuAuthCreated,
  };
}

/**
 * Soft-Revoke / Suspend Plant User (compatible with firestore.rules `allow delete: if false;`)
 * Syncs immediately across all devices so the revoked user is locked out everywhere.
 */
export async function deletePlantUserAccount(uid: string) {
  if (!uid || isSystemMasterUid(uid)) return;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const stored = getLocalPlantUsers();
  const existing = stored.find((u) => u.uid === uid);
  if (existing && isPrimaryAdminEmail(existing.email)) return;

  const revokedRecord: PlantUserAccount = existing
    ? {
        ...existing,
        email: String(existing.email || `${uid}@plant.co.zw`).trim().toLowerCase(),
        status: 'suspended',
        revoked: true,
        revokedAt: nowIso,
        permissions: { ...ZERO_PERMISSIONS },
        upd: nowMs,
        sy: 0,
      }
    : {
        uid,
        email: `${uid}@plant.co.zw`,
        displayName: 'Revoked Account',
        role: 'Machine Operator',
        department: 'Suspended',
        permissions: { ...ZERO_PERMISSIONS },
        createdBy: 'Admin Revoke',
        createdAt: nowIso,
        status: 'suspended',
        revoked: true,
        revokedAt: nowIso,
        upd: nowMs,
        sy: 0,
      };

  const nextLocal = stored.some((u) => u.uid === uid)
    ? stored.map((u) => (u.uid === uid ? revokedRecord : u))
    : [...stored, revokedRecord];
  saveLocalPlantUsers(nextLocal);
  addPendingPlantUser(uid);
  notifyCloudSyncBus('plant_users');

  try {
    await ensureFirebaseAuth();
    const syncTs = Math.max(Date.now(), nowMs);
    const payload = deepSanitizeForFirestore({ ...revokedRecord, sy: syncTs });
    await setDocWithTimeout(doc(db, 'plant_users', uid), payload, {
      merge: true,
    });
    await setDocWithTimeout(
      doc(db, PLANT_USER_INVITES_COLLECTION, emailToInviteId(revokedRecord.email)),
      payload,
      { merge: true }
    ).catch(() => {});
    removePendingPlantUser(uid);
    saveLocalPlantUsers(
      getLocalPlantUsers().map((u) => (u.uid === uid ? { ...u, sy: syncTs } : u))
    );
    notifyCloudSyncBus('plant_users');
  } catch {
    // Deferred plant_users revoke sync remains queued in outbox
  }
}

