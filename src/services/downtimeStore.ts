import {
  collection,
  doc,
  onSnapshot,
} from 'firebase/firestore';
import {
  auth,
  canAccessFirestorePath,
  clearFirestorePathBlockedByRules,
  db,
  deepSanitizeForFirestore,
  ensureFirebaseAuth,
  getActiveSessionUser,
  getCollectionDocsServerFirst,
  getDocServerFirst,
  getSafeMonotonicUpd,
  isPermissionDeniedError,
  markFirestorePathBlockedByRules,
  notifyCloudSyncBus,
  notifyFirestoreServerAlive,
  reconnectFirestoreNetwork,
  safeLocalStorageSetItem,
  setDocOnlineWithAutoHeal,
  setDocWithTimeout,
  subscribeCloudSyncBus,
} from '../firebase';
import {
  DEFAULT_MACHINES,
  DEFAULT_REPORTERS,
  DowntimeEntry,
  normalizeMachineName,
} from '../types';
import { getActiveReporters } from './catalogConfigStore';
import {
  coerceSafeDateTime,
  coerceSafeNumber,
  coerceSafeString,
  dtl,
  toTimestamp,
  ymd,
} from './downtimeCalc';

const LOG_KEY = 'dtlog';
const MACH_KEY = 'dtmach';
const GONE_KEY = 'dtgone';
const USER_KEY = 'dtuser';

// Primary Default Admin email from user prompt / system identity
export const DEFAULT_ADMIN_EMAILS = [
  'h250862h@hit.ac.zw',
  'farooq@lg.com',
];

export function getAdminEmails(): string[] {
  return DEFAULT_ADMIN_EMAILS;
}

export function isUserAdmin(email?: string | null): boolean {
  const effectiveEmail = email || auth.currentUser?.email || getActiveSessionUser()?.email;
  if (!effectiveEmail) {
    return false;
  }
  const norm = effectiveEmail.trim().toLowerCase();
  if (DEFAULT_ADMIN_EMAILS.some((a) => a.toLowerCase() === norm)) {
    return true;
  }
  try {
    const raw = localStorage.getItem('dt_plant_users');
    if (raw) {
      const users = JSON.parse(raw);
      if (Array.isArray(users)) {
        const matched = users.find(
          (u) =>
            u &&
            typeof u === 'object' &&
            typeof u.email === 'string' &&
            u.email.trim().toLowerCase() === norm
        );
        if (
          matched &&
          matched.status !== 'suspended' &&
          !matched.revoked &&
          (matched.role === 'Plant Administrator' || matched.role === 'Production HOD')
        ) {
          return true;
        }
      }
    }
  } catch {}
  return false;
}

export function grantAdminPrivilege(_email: string) {
  // Admin privileges are controlled exclusively by Firebase Auth / Firestore plant_users roles.
}

// Helpers for localStorage machines
export function getStoredCustomMachines(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(MACH_KEY) || '[]');
    return Array.isArray(parsed)
      ? parsed.map((m) => coerceSafeString(m, '').trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function setStoredCustomMachines(arr: string[]) {
  try {
    localStorage.setItem(MACH_KEY, JSON.stringify(arr));
  } catch {}
}

export function getStoredGoneMachines(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(GONE_KEY) || '[]');
    return Array.isArray(parsed)
      ? parsed.map((m) => coerceSafeString(m, '').trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function setStoredGoneMachines(arr: string[]) {
  try {
    localStorage.setItem(GONE_KEY, JSON.stringify(arr));
  } catch {}
}

const OBSOLETE_MACHINES = [
  'extrusion machine 5',
  'extrusion machine 7',
  'extrusion machine 8',
  'extrusion machine 9',
  'line one',
  'line 1',
  'line two',
  'line 2',
  'line six',
  'line 6',
  'polypipe',
  'poly pipe',
];

export function getActiveMachines(): string[] {
  const gone = getStoredGoneMachines().map((x) => normalizeMachineName(x).toLowerCase());
  const custom = getStoredCustomMachines().map((m) => normalizeMachineName(m));
  const list: string[] = [...DEFAULT_MACHINES];

  custom.forEach((m) => {
    if (
      m &&
      !list.some((existing) => existing.toLowerCase() === m.toLowerCase()) &&
      !OBSOLETE_MACHINES.includes(m.toLowerCase())
    ) {
      list.push(m);
    }
  });

  return list.filter(
    (m) => !gone.includes(m.toLowerCase()) && !OBSOLETE_MACHINES.includes(m.toLowerCase())
  );
}

/**
 * Admin: Add Machine
 * Checks that caller is Admin. Adds to custom list and syncs to Firestore.
 */
export async function addCustomMachine(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can add new machinery.',
    };
  }

  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) return { ok: false, message: 'Please enter a valid machine name.' };

  const current = getActiveMachines();
  if (current.some((m) => m.toLowerCase() === cleaned.toLowerCase())) {
    return { ok: false, message: `"${cleaned}" already exists in the machine list.` };
  }

  // If it was previously hidden/gone, remove from gone list
  const gone = getStoredGoneMachines().filter((x) => x.toLowerCase() !== cleaned.toLowerCase());
  setStoredGoneMachines(gone);

  // If not in default base list, add to custom
  const custom = getStoredCustomMachines();
  if (!DEFAULT_MACHINES.some((b) => b.toLowerCase() === cleaned.toLowerCase())) {
    if (!custom.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      custom.push(cleaned);
      setStoredCustomMachines(custom);
    }
  }

  // Push update to Firestore for all connected operators
  await syncMachineryConfigToFirebase();

  return { ok: true, message: `Machine "${cleaned}" added successfully by Admin.` };
}

/**
 * Admin: Remove Machine (Archive / Hide)
 * Hides machine from forms and active boards while preserving history
 */
export async function removeMachine(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can remove machines.',
    };
  }

  const gone = getStoredGoneMachines();
  if (!gone.some((x) => x.toLowerCase() === name.toLowerCase())) {
    gone.push(name);
    setStoredGoneMachines(gone);
  }

  await syncMachineryConfigToFirebase();

  return { ok: true, message: `Machine "${name}" archived from active view.` };
}

/**
 * Admin: Permanent Delete Machine
 * Permanently removes machine from custom machines list
 */
export async function deleteMachinePermanent(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can permanently delete machines.',
    };
  }

  // Remove from custom list
  const custom = getStoredCustomMachines().filter((m) => m.toLowerCase() !== name.toLowerCase());
  setStoredCustomMachines(custom);

  // Also add to gone if it was a default base machine
  const gone = getStoredGoneMachines();
  if (!gone.some((x) => x.toLowerCase() === name.toLowerCase())) {
    gone.push(name);
    setStoredGoneMachines(gone);
  }

  await syncMachineryConfigToFirebase();

  return { ok: true, message: `Machine "${name}" permanently deleted by Admin.` };
}

/**
 * Admin: Restore an archived / removed machine
 */
export async function restoreMachine(
  name: string,
  userEmail?: string | null
): Promise<{ ok: boolean; message: string }> {
  const email = userEmail || auth.currentUser?.email;
  if (!isUserAdmin(email)) {
    return {
      ok: false,
      message: 'Access Denied: Only designated Plant Admins can restore machines.',
    };
  }

  const gone = getStoredGoneMachines().filter((x) => x.toLowerCase() !== name.toLowerCase());
  setStoredGoneMachines(gone);

  await syncMachineryConfigToFirebase();

  return { ok: true, message: `Machine "${name}" restored to active plant list.` };
}

/**
 * Sync custom and gone machines to Firestore doc 'app_config/machinery'
 */
export async function syncMachineryConfigToFirebase() {
  try {
    const configDoc = doc(db, 'app_config', 'machinery');
    await setDocWithTimeout(
      configDoc,
      {
        customMachines: getStoredCustomMachines(),
        goneMachines: getStoredGoneMachines(),
        updatedAt: Date.now(),
        updatedBy: auth.currentUser?.email || 'admin',
      },
      { merge: true }
    );
  } catch {}
}

export async function pollMachineryConfig(): Promise<string[]> {
  try {
    await ensureFirebaseAuth().catch(() => false);
    const configDoc = doc(db, 'app_config', 'machinery');
    const snapshot = await getDocServerFirst(configDoc);
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (Array.isArray(data.customMachines)) {
        setStoredCustomMachines(data.customMachines);
      }
      if (Array.isArray(data.goneMachines)) {
        setStoredGoneMachines(data.goneMachines);
      }
    }
  } catch {}
  return getActiveMachines();
}

/**
 * Listen for real-time machinery config updates from Firestore
 */
export function subscribeMachineryConfig(onUpdate: (machines: string[]) => void) {
  onUpdate(getActiveMachines());
  let unsub: (() => void) | null = null;
  let listenerActive = false;
  let starting = false;
  let cancelled = false;

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth().catch(() => false);
      if (cancelled || listenerActive) return;
      listenerActive = true;
      const configDoc = doc(db, 'app_config', 'machinery');
      unsub = onSnapshot(
        configDoc,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            if (Array.isArray(data.customMachines)) {
              setStoredCustomMachines(data.customMachines);
            }
            if (Array.isArray(data.goneMachines)) {
              setStoredGoneMachines(data.goneMachines);
            }
            onUpdate(getActiveMachines());
          }
        },
        () => {
          listenerActive = false;
          unsub = null;
        }
      );
    } catch {
      listenerActive = false;
    } finally {
      starting = false;
    }
  };

  start();

  const handleOnline = () => {
    if (cancelled) return;
    if (!listenerActive) {
      start();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  return () => {
    cancelled = true;
    listenerActive = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (unsub) unsub();
  };
}

// User / Device identity
export function getCurrentReporterName(): string {
  const reporters = getActiveReporters();
  const fallback = reporters[0] || DEFAULT_REPORTERS[0];
  try {
    return (
      localStorage.getItem(USER_KEY) ||
      auth.currentUser?.displayName ||
      auth.currentUser?.email?.split('@')[0].toUpperCase() ||
      fallback
    );
  } catch {
    return fallback;
  }
}

export function setCurrentReporterName(name: string) {
  try {
    localStorage.setItem(USER_KEY, name);
  } catch {}
}

export function safeNormalizeDowntimeEntry(
  raw: unknown,
  fallbackId?: string
): DowntimeEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const id = coerceSafeString(r.id || fallbackId, '').trim();
  if (!id) return null;
  const startStr = coerceSafeDateTime(r.start, '');
  const startTs = toTimestamp(startStr);
  const endStr = r.end ? coerceSafeDateTime(r.end, '') : '';
  return {
    ...(r as DowntimeEntry),
    id,
    m: normalizeMachineName(coerceSafeString(r.m, '')),
    cat: (coerceSafeString(r.cat, 'Other') || 'Other') as DowntimeEntry['cat'],
    start: startStr,
    end: endStr,
    reason: coerceSafeString(r.reason, ''),
    rep: coerceSafeString(r.rep, ''),
    upd: coerceSafeNumber(r.upd, Number.isFinite(startTs) ? startTs : Date.now()),
  };
}

export function normalizeDowntimeEntry(e: DowntimeEntry): DowntimeEntry {
  const safe = safeNormalizeDowntimeEntry(e, e?.id || `DT-${Date.now()}`);
  if (safe) return safe;
  return {
    id: `DT-${Date.now()}`,
    m: '',
    cat: 'Other',
    start: '',
    end: '',
    reason: '',
    rep: '',
    upd: Date.now(),
  };
}

// Local entries management
export function getStoredEntries(): DowntimeEntry[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) {
      return getInitialDemoEntries();
    }
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return getInitialDemoEntries();
    return arr
      .map((e) => safeNormalizeDowntimeEntry(e))
      .filter((e): e is DowntimeEntry => Boolean(e));
  } catch {
    return getInitialDemoEntries();
  }
}

export function saveStoredEntries(entries: DowntimeEntry[]) {
  const clean = (Array.isArray(entries) ? entries : [])
    .map((e) => safeNormalizeDowntimeEntry(e))
    .filter((e): e is DowntimeEntry => Boolean(e));
  safeLocalStorageSetItem(LOG_KEY, JSON.stringify(clean));
}

export function getInitialDemoEntries(): DowntimeEntry[] {
  const now = new Date();
  const todayStr = ymd(now);
  const hour = now.getHours();
  const SEED_TS = 1700000000000;

  return [
    {
      id: 'SEED-001',
      m: 'Extrusion Machine 3',
      cat: 'Breakdown',
      start: `${todayStr}T${hour >= 4 ? String(hour - 3).padStart(2, '0') : '06'}:30`,
      end: `${todayStr}T${hour >= 2 ? String(hour - 1).padStart(2, '0') : '08'}:15`,
      reason: 'Barrel heater zone 2 thermocouple open circuit. Replaced thermocouple sensor.',
      rep: 'ERIC NYAMAPANDA',
      jcn: 'JC-1042',
      jcp: 'Finished',
      by: 'eric@plant.co.zw',
      operator: 'TRIED CHAKUBVA',
      generalHand: 'MUNYARADZI MUHOMBA',
      mtncePerson: 'MASIMBA MUKUKU',
      outputPerHour: '160 m/hr',
      runningWeight: '540 kg',
      shift: 'Day (07:30 - 19:30)',
      loggedBy: 'ERIC NYAMAPANDA',
      loggedByEmail: 'eric@plant.co.zw',
      upd: SEED_TS,
      sy: SEED_TS,
      signature:
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="220" height="60"><path d="M10 40 Q40 10 70 35 T130 30 T190 20" stroke="%2310b981" fill="none" stroke-width="3"/></svg>',
      signedAt: new Date(SEED_TS).toISOString(),
    },
    {
      id: 'SEED-002',
      m: 'Mixer Machine 1',
      cat: 'Changeover (job card)',
      start: `${todayStr}T${hour >= 2 ? String(hour - 2).padStart(2, '0') : '07'}:00`,
      end: `${todayStr}T${hour >= 1 ? String(hour - 1).padStart(2, '0') : '08'}:00`,
      reason: 'Colour formulation changeover from Black Masterbatch to Grey Resin 40.',
      rep: 'INNOCENT MAVIYANI',
      jcn: 'JC-1055',
      jcp: 'Finished',
      by: 'innocent@plant.co.zw',
      operator: 'TCHAONA MAKADHO',
      generalHand: 'TAFARA SHAVAYEMOMBE',
      mtncePerson: 'MOREBLESSING MUTAURWA',
      outputPerHour: '300 kg/hr',
      runningWeight: '1,200 kg',
      shift: 'Day (07:30 - 19:30)',
      loggedBy: 'INNOCENT MAVIYANI',
      loggedByEmail: 'innocent@plant.co.zw',
      upd: SEED_TS,
      sy: SEED_TS,
      signature:
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="220" height="60"><path d="M15 35 Q50 5 90 40 T170 25" stroke="%233b82f6" fill="none" stroke-width="3"/></svg>',
      signedAt: new Date(SEED_TS).toISOString(),
    },
    {
      id: 'SEED-003',
      m: 'IM 2',
      cat: 'Breakdown',
      start: `${todayStr}T${String(Math.max(0, hour - 1)).padStart(2, '0')}:15`,
      end: '',
      reason: 'Hydraulic ejector pin safety interlock trip. Solenoid valve S2 under maintenance.',
      rep: 'TRUST GWEME',
      jcn: 'JC-1060',
      jcp: 'In progress',
      by: 'trust@plant.co.zw',
      operator: 'OWEN GAMBO',
      generalHand: 'THINKWELL MARUMANI',
      mtncePerson: 'MASIMBA MUKUKU',
      outputPerHour: '120 units/hr',
      runningWeight: '380 kg',
      shift: 'Day (07:30 - 19:30)',
      loggedBy: 'TRUST GWEME',
      loggedByEmail: 'trust@plant.co.zw',
      upd: SEED_TS,
      sy: SEED_TS,
      signature:
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="220" height="60"><path d="M20 40 Q60 55 100 25 T180 35" stroke="%23f59e0b" fill="none" stroke-width="3"/></svg>',
      signedAt: new Date(SEED_TS).toISOString(),
    },
    {
      id: 'SEED-004',
      m: 'Chiller',
      cat: 'Running update',
      start: `${todayStr}T07:30`,
      end: '',
      reason: 'Cooling loop circulating within spec.',
      rep: 'BRIGHTON MUDAMBURI',
      jcn: 'UT-CH-01',
      jcp: 'On Target',
      by: 'brighton@plant.co.zw',
      operator: 'BRIGHTON MUDAMBURI',
      generalHand: 'TINOMUTENDA',
      mtncePerson: 'BRIGHTON MUDAMBURI',
      outputPerHour: '100% flow',
      runningWeight: '-',
      shift: 'Day (07:30 - 19:30)',
      chillerTemp: 13.5,
      chillerPressure: 4.2,
      chillerFreq: 50.0,
      loggedBy: 'BRIGHTON MUDAMBURI',
      loggedByEmail: 'brighton@plant.co.zw',
      upd: SEED_TS,
      sy: SEED_TS,
    },
    {
      id: 'SEED-005',
      m: 'Generator',
      cat: 'Running update',
      start: `${todayStr}T08:00`,
      end: '',
      reason: 'Standby generator operational check.',
      rep: 'MASIMBA MUKUKU',
      jcn: 'UT-GEN-01',
      jcp: 'On Target',
      by: 'masimba@plant.co.zw',
      operator: 'MASIMBA MUKUKU',
      generalHand: 'KEFAS',
      mtncePerson: 'MASIMBA MUKUKU',
      outputPerHour: 'STANDBY',
      runningWeight: 'Used 33 L',
      shift: 'Day (07:30 - 19:30)',
      genStartTime: '08:00',
      genStartFuel: 185,
      genOffTime: '12:00',
      genOffFuel: 152,
      genFuelUnit: 'L',
      loggedBy: 'MASIMBA MUKUKU',
      loggedByEmail: 'masimba@plant.co.zw',
      upd: SEED_TS,
      sy: SEED_TS,
    },
  ];
}

const PENDING_QUEUE_KEY = 'dt_pending_sync_queue';
let lastSyncError: string | null = null;

export function getLastSyncError(): string | null {
  return lastSyncError;
}

export function sanitizeForFirestore<T extends Record<string, any>>(obj: T): Record<string, any> {
  return deepSanitizeForFirestore(obj);
}

export function getPendingSyncQueue(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_KEY);
    if (!raw) return [];
    const list: string[] = JSON.parse(raw);
    const filtered = list.filter((id) => typeof id === 'string' && !id.startsWith('SEED-'));
      if (filtered.length !== list.length) {
      safeLocalStorageSetItem(PENDING_QUEUE_KEY, JSON.stringify(filtered));
    }
    return filtered;
  } catch {
    return [];
  }
}

export function addToPendingSyncQueue(id: string) {
  if (!id || id.startsWith('SEED-')) return;
  try {
    const queue = getPendingSyncQueue();
    if (!queue.includes(id)) {
      queue.push(id);
      safeLocalStorageSetItem(PENDING_QUEUE_KEY, JSON.stringify(queue));
    }
  } catch {}
}

export function removeFromPendingSyncQueue(id: string) {
  try {
    const queue = getPendingSyncQueue().filter((x) => x !== id);
    safeLocalStorageSetItem(PENDING_QUEUE_KEY, JSON.stringify(queue));
  } catch {}
}

export function repairPendingSyncQueue(): number {
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_KEY);
    if (!raw) return 0;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue)) {
      localStorage.removeItem(PENDING_QUEUE_KEY);
      return 0;
    }
    const entries = getStoredEntries();
    const byId = new Map(entries.map((e) => [e.id, e]));
    const cleaned: string[] = [];
    const seen = new Set<string>();
    for (const id of queue) {
      if (typeof id !== 'string' || !id || id.startsWith('SEED-') || seen.has(id)) continue;
      const found = byId.get(id);
      if (!found || found.del === 1) continue;
      if (found.sy && (!found.upd || found.sy >= found.upd)) continue;
      seen.add(id);
      cleaned.push(id);
    }
    if (cleaned.length !== queue.length) {
      localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(cleaned));
    }
    return cleaned.length;
  } catch {
    return 0;
  }
}

function markEntrySyncedLocally(entryId: string, syncTimestamp: number) {
  try {
    const current = getStoredEntries();
    let changed = false;
    const updated = current.map((e) => {
      if (e.id === entryId) {
        changed = true;
        return { ...e, sy: syncTimestamp };
      }
      return e;
    });
    if (changed) {
      saveStoredEntries(updated);
    }
  } catch {}
}

export async function flushPendingSyncQueue(): Promise<number> {
  await ensureFirebaseAuth().catch(() => false);
  repairPendingSyncQueue();
  if (!(await canAccessFirestorePath('downtime_entries', false))) return 0;

  const queue = getPendingSyncQueue();
  const allEntries = getStoredEntries();
  const toSyncMap = new Map<string, DowntimeEntry>();

  queue.forEach((id) => {
    if (id.startsWith('SEED-')) {
      removeFromPendingSyncQueue(id);
      return;
    }
    const found = allEntries.find((e) => e.id === id);
    if (found && found.del !== 1) {
      toSyncMap.set(id, found);
    } else {
      removeFromPendingSyncQueue(id);
    }
  });

  allEntries.forEach((e) => {
    if (e.id.startsWith('SEED-') || e.del === 1) return;
    if (!e.sy || (e.upd && e.upd > e.sy)) {
      toSyncMap.set(e.id, e);
    }
  });

  if (toSyncMap.size === 0) return 0;

  let syncedCount = 0;
  let updatedLocalMetadata = false;
  for (const entry of Array.from(toSyncMap.values())) {
    try {
      const syncTs = Math.max(Date.now(), entry.upd || 0);
      const payload = sanitizeForFirestore({ ...entry, sy: syncTs });
      await setDocOnlineWithAutoHeal('downtime_entries', entry.id, payload);
      clearFirestorePathBlockedByRules('downtime_entries');
      entry.sy = syncTs;
      updatedLocalMetadata = true;
      removeFromPendingSyncQueue(entry.id);
      syncedCount++;
      lastSyncError = null;
    } catch (err: any) {
      const msg = err?.message || String(err);
      const code = String(err?.code || '').toLowerCase();
      if (isPermissionDeniedError(err)) {
        markFirestorePathBlockedByRules('downtime_entries');
      }
      if (code.includes('invalid-argument')) {
        // Malformed payload rejected by schema validator — prevent infinite queue spin
        removeFromPendingSyncQueue(entry.id);
        entry.sy = entry.upd || Date.now();
        updatedLocalMetadata = true;
      } else {
        // Never mark sy = upd on permission/network errors; keep entry queued so it uploads once auth/rules allow
        entry.sy = 0;
        updatedLocalMetadata = true;
        addToPendingSyncQueue(entry.id);
        lastSyncError = msg;
      }
      if (isPermissionDeniedError(err)) break;
    }
  }

  if (syncedCount > 0 || updatedLocalMetadata) {
    saveStoredEntries(allEntries);
  }
  return syncedCount;
}

export async function pollFirebaseEntries(
  onUpdate?: (entries: DowntimeEntry[]) => void
): Promise<DowntimeEntry[]> {
  try {
    await ensureFirebaseAuth().catch(() => false);

    const colRef = collection(db, 'downtime_entries');
    const snapshot = await getCollectionDocsServerFirst(colRef);
    lastSyncError = null;
    const remoteMap: Record<string, DowntimeEntry> = {};
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, any>;
      const norm = safeNormalizeDowntimeEntry(
        {
          ...data,
          id: docSnap.id,
          sy: data?.sy || data?.upd || 1,
        },
        docSnap.id
      );
      if (norm) remoteMap[docSnap.id] = norm;
    });

    const currentLocal = getStoredEntries();
    const mergedMap: Record<string, DowntimeEntry> = { ...remoteMap };

    currentLocal.forEach((e) => {
      if (e.id.startsWith('SEED-')) {
        if (Object.keys(remoteMap).length === 0 || mergedMap[e.id]) {
          mergedMap[e.id] = mergedMap[e.id] || e;
        }
        return;
      }
      if (e.del === 1) {
        removeFromPendingSyncQueue(e.id);
        return;
      }
      if (!mergedMap[e.id]) {
        // Local non-seed entry missing on server -> reset sy = 0 so it uploads cleanly
        mergedMap[e.id] = { ...e, sy: 0 };
        addToPendingSyncQueue(e.id);
      } else if ((e.upd || 0) > (mergedMap[e.id].upd || 0)) {
        mergedMap[e.id] = { ...e, sy: 0 };
        addToPendingSyncQueue(e.id);
      } else {
        removeFromPendingSyncQueue(e.id);
      }
    });

    const mergedList = Object.values(mergedMap).sort((a, b) => (b.upd || 0) - (a.upd || 0));
    saveStoredEntries(mergedList);
    if (onUpdate) onUpdate(mergedList);
    return mergedList;
  } catch (err: any) {
    lastSyncError = err?.message || String(err);
  }
  return getStoredEntries();
}

export function subscribeFirebaseEntries(
  onUpdate: (entries: DowntimeEntry[]) => void,
  onSyncStatus: (status: 'synced' | 'syncing' | 'offline' | 'error', msg?: string) => void
) {
  const local = getStoredEntries();
  onUpdate(local);

  let unsubscribe: (() => void) | null = null;
  let listenerActive = false;
  let cancelled = false;
  const colRef = collection(db, 'downtime_entries');

  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel('dt_live_sync_channel');
    bc.onmessage = (event) => {
      if (event.data?.type === 'ENTRY_UPDATED') {
        const updated = getStoredEntries();
        onUpdate(updated);
      }
    };
  } catch {}

  const startLiveSync = async () => {
    if (cancelled || listenerActive) return;
    listenerActive = true;
    onSyncStatus('syncing', 'Connecting to Firebase Firestore server...');
    try {
      await ensureFirebaseAuth().catch(() => false);
      if (cancelled) {
        listenerActive = false;
        return;
      }

      flushPendingSyncQueue().catch(() => {});

      unsubscribe = onSnapshot(
        colRef,
        { includeMetadataChanges: true },
        (snapshot) => {
          lastSyncError = null;
          const remoteMap: Record<string, DowntimeEntry> = {};
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as Record<string, any>;
            const norm = safeNormalizeDowntimeEntry(
              {
                ...data,
                id: docSnap.id,
                sy: data?.sy || data?.upd || 1,
              },
              docSnap.id
            );
            if (norm) remoteMap[docSnap.id] = norm;
          });

          const currentLocal = getStoredEntries();
          const mergedMap: Record<string, DowntimeEntry> = {};

          Object.keys(remoteMap).forEach((id) => {
            mergedMap[id] = remoteMap[id];
          });

          currentLocal.forEach((e) => {
            if (e.id.startsWith('SEED-')) {
              if (!mergedMap[e.id] && Object.keys(remoteMap).length === 0) {
                mergedMap[e.id] = e;
              }
              return;
            }
            if (e.del === 1) {
              removeFromPendingSyncQueue(e.id);
              return;
            }
            if (!mergedMap[e.id]) {
              mergedMap[e.id] = !snapshot.metadata.fromCache ? { ...e, sy: 0 } : e;
              addToPendingSyncQueue(e.id);
            } else if ((e.upd || 0) > (mergedMap[e.id].upd || 0)) {
              mergedMap[e.id] = !snapshot.metadata.fromCache ? { ...e, sy: 0 } : e;
              addToPendingSyncQueue(e.id);
            } else {
              removeFromPendingSyncQueue(e.id);
            }
          });

          const mergedList = Object.values(mergedMap).sort((a, b) => (b.upd || 0) - (a.upd || 0));
          saveStoredEntries(mergedList);
          onUpdate(mergedList);
          if (snapshot.metadata.fromCache) {
            onSyncStatus('syncing', `Loaded local cache (${snapshot.size}); reaching Firestore server...`);
          } else {
            clearFirestorePathBlockedByRules('downtime_entries');
            notifyFirestoreServerAlive();
            onSyncStatus('synced', `Live synced with Firestore server (${snapshot.size} records)`);
            flushPendingSyncQueue().catch(() => {});
          }
        },
        (error) => {
          listenerActive = false;
          unsubscribe = null;
          lastSyncError = error.message;
          if (isPermissionDeniedError(error)) {
            markFirestorePathBlockedByRules('downtime_entries');
            onSyncStatus('syncing', 'Auto-reconnecting live stream...');
          } else {
            onSyncStatus('syncing', 'Re-establishing live Firestore stream...');
            setTimeout(() => {
              if (!cancelled && !listenerActive) {
                startLiveSync();
              }
            }, 3500);
          }
        }
      );
    } catch (err: any) {
      listenerActive = false;
      unsubscribe = null;
      lastSyncError = err?.message || String(err);
      onSyncStatus('syncing', 'Auto-connecting to live Firestore server...');
      setTimeout(() => {
        if (!cancelled && !listenerActive) {
          startLiveSync();
        }
      }, 3500);
    }
  };

  const unsubBus = subscribeCloudSyncBus((topic) => {
    if (!cancelled && (topic === 'downtime' || topic === 'all')) {
      onUpdate(getStoredEntries());
    }
  });

  startLiveSync();

  const flushInterval = setInterval(() => {
    if (getPendingSyncQueue().length === 0) return;
    flushPendingSyncQueue().catch(() => {});
  }, 20000);

  const handleOnline = () => {
    if (cancelled) return;
    onSyncStatus('syncing', 'Network reconnected. Reconnecting to Firestore server...');
    reconnectFirestoreNetwork().catch(() => {});
    flushPendingSyncQueue().catch(() => {});
    if (!listenerActive) {
      startLiveSync();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  return () => {
    cancelled = true;
    listenerActive = false;
    unsubBus();
    if (unsubscribe) unsubscribe();
    if (bc) bc.close();
    clearInterval(flushInterval);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
  };
}

export async function syncEntryToFirebase(
  entry: DowntimeEntry
): Promise<{ ok: boolean; error?: string }> {
  entry.m = normalizeMachineName(entry.m);
  const now = getSafeMonotonicUpd(entry.upd);
  entry.upd = now;
  entry.sy = 0;
  addToPendingSyncQueue(entry.id);
  notifyCloudSyncBus('downtime');

  try {
    const syncTs = Math.max(Date.now(), entry.upd);
    const payload = sanitizeForFirestore({ ...entry, sy: syncTs });

    await setDocOnlineWithAutoHeal('downtime_entries', entry.id, payload);

    entry.sy = syncTs;
    lastSyncError = null;
    removeFromPendingSyncQueue(entry.id);
    markEntrySyncedLocally(entry.id, syncTs);

    try {
      const bc = new BroadcastChannel('dt_live_sync_channel');
      bc.postMessage({ type: 'ENTRY_UPDATED', entryId: entry.id });
      bc.close();
    } catch {}
    notifyCloudSyncBus('downtime');

    return { ok: true };
  } catch (err: any) {
    const msg = err?.message || 'Network or permission error while uploading';
    lastSyncError = msg;
    return { ok: false, error: msg };
  }
}

export async function syncAllLocalToFirebase(entries: DowntimeEntry[]): Promise<number> {
  let count = 0;
  await ensureFirebaseAuth().catch(() => false);

  for (const entry of entries) {
    if (entry.id.startsWith('SEED-')) continue;
    try {
      const syncTs = Math.max(Date.now(), entry.upd || 0);
      const payload = sanitizeForFirestore({ ...entry, sy: syncTs });
      await setDocOnlineWithAutoHeal('downtime_entries', entry.id, payload);
      entry.sy = syncTs;
      removeFromPendingSyncQueue(entry.id);
      count++;
      lastSyncError = null;
    } catch (err: any) {
      lastSyncError = err?.message || String(err);
    }
  }
  saveStoredEntries(entries);
  notifyCloudSyncBus('downtime');
  return count;
}
