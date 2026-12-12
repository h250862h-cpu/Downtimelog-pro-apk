import {
  collection,
  onSnapshot,
} from 'firebase/firestore';
import * as XLSX from '../utils/xlsxCompat';
import {
  canAccessFirestorePath,
  clearFirestorePathBlockedByRules,
  db,
  deepSanitizeForFirestore,
  ensureFirebaseAuth,
  getCollectionDocsServerFirst,
  getSafeMonotonicUpd,
  isPermissionDeniedError,
  markFirestorePathBlockedByRules,
  notifyCloudSyncBus,
  notifyFirestoreServerAlive,
  safeLocalStorageSetItem,
  setDocOnlineWithAutoHeal,
  subscribeCloudSyncBus,
} from '../firebase';
import { DispatchEntry, normalizeMachineName, SopProductionRecord } from '../types';
import { getActiveStaffRoster } from './catalogConfigStore';
import {
  coerceSafeDateYmd,
  coerceSafeNumber,
  coerceSafeOptionalNumber,
  coerceSafeString,
  saveFileBlob,
  ymd,
} from './downtimeCalc';
import { getLinkedScrapAndWastageForDispatch } from './sopStore';

/**
 * Matches a typed/saved name against the official Factory Staff Roster (including Admin-added staff).
 * Supports exact case-insensitive match or unambiguous prefix/full-token match (min 4 chars).
 */
export function matchFactoryRosterStaff(rawName?: string) {
  const clean = coerceSafeString(rawName, '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean || clean === '—' || clean === '-') return null;

  const roster = getActiveStaffRoster();
  const exact = roster.find(
    (s) => s.name.trim().toLowerCase().replace(/\s+/g, ' ') === clean
  );
  if (exact) return exact;

  if (clean.length >= 4) {
    const tokenMatches = roster.filter((s) => {
      const full = s.name.trim().toLowerCase().replace(/\s+/g, ' ');
      const firstWord = full.split(' ')[0];
      return full.startsWith(clean) || (firstWord.length >= 4 && firstWord === clean);
    });
    if (tokenMatches.length === 1) return tokenMatches[0];
  }
  return null;
}

/**
 * If an Operator or Assistant from the permanent factory staff list was mistakenly
 * entered as Casual Help (`isCasualAssistant` or `casualAssistantName`), returns them
 * cleanly to their proper area (Operator or Assistant) and clears the Casual tag.
 */
export function normalizeDispatchStaffAreas(entry: DispatchEntry): {
  entry: DispatchEntry;
  corrected: boolean;
} {
  const safeEntry = entry && typeof entry === 'object' ? entry : ({} as DispatchEntry);
  let operatorName = coerceSafeString(safeEntry.operatorName, '').trim();
  let assistantName = coerceSafeString(safeEntry.assistantName, '').trim();
  let isCasualAssistant = Boolean(safeEntry.isCasualAssistant);
  let casualAssistantName = coerceSafeString(safeEntry.casualAssistantName, '').trim();
  let corrected = false;

  const inspectCandidate = (rawName: string) => {
    const matched = matchFactoryRosterStaff(rawName);
    if (!matched) return null;
    const des = matched.designation.toLowerCase();
    const isOperator = des.includes('operator');
    const isAssistant = des.includes('assistant');
    return { matched, isOperator, isAssistant };
  };

  // 1. Check casualAssistantName field first
  if (casualAssistantName) {
    const res = inspectCandidate(casualAssistantName);
    if (res) {
      corrected = true;
      if (res.isOperator) {
        if (
          !operatorName ||
          operatorName.toLowerCase() === 'plant operator' ||
          operatorName.toLowerCase() === res.matched.name.toLowerCase()
        ) {
          operatorName = res.matched.name;
        } else if (!operatorName.toLowerCase().includes(res.matched.name.toLowerCase())) {
          operatorName = `${operatorName} / ${res.matched.name}`;
        }
        if (
          isCasualAssistant &&
          assistantName.toLowerCase().replace(/\s+/g, ' ') ===
            casualAssistantName.toLowerCase().replace(/\s+/g, ' ')
        ) {
          assistantName = '—';
        }
      } else {
        assistantName = res.matched.name;
      }
      casualAssistantName = '';
      isCasualAssistant = false;
    }
  }

  // 2. Check assistantName if marked as Casual or if an Operator was placed in Assistant
  if (assistantName && (isCasualAssistant || inspectCandidate(assistantName)?.isOperator)) {
    const res = inspectCandidate(assistantName);
    if (res) {
      corrected = true;
      if (res.isOperator) {
        if (
          !operatorName ||
          operatorName.toLowerCase() === 'plant operator' ||
          operatorName.toLowerCase() === res.matched.name.toLowerCase()
        ) {
          operatorName = res.matched.name;
        } else if (!operatorName.toLowerCase().includes(res.matched.name.toLowerCase())) {
          operatorName = `${operatorName} / ${res.matched.name}`;
        }
        assistantName = '—';
      } else {
        assistantName = res.matched.name;
      }
      isCasualAssistant = false;
      casualAssistantName = '';
    }
  }

  return {
    corrected,
    entry: {
      ...entry,
      operatorName,
      assistantName,
      isCasualAssistant,
      casualAssistantName: casualAssistantName || undefined,
    },
  };
}

const DISPATCH_STORAGE_KEY = 'dt_dispatch_entries_v1';
const DISPATCH_PENDING_KEY = 'dt_dispatch_pending_v1';
const DISPATCH_COLLECTION = 'dispatch_entries';

let lastDispatchSyncError: string | null = null;

export function getLastDispatchSyncError(): string | null {
  return lastDispatchSyncError;
}

export function safeNormalizeDispatchEntry(
  raw: unknown,
  fallbackId?: string
): DispatchEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const id = coerceSafeString(r.id || fallbackId, '').trim();
  if (!id) return null;

  const shiftStr = coerceSafeString(r.shift, 'Day').toLowerCase();
  const statusStr = coerceSafeString(r.status, 'PENDING_WH');
  const safeStatus: DispatchEntry['status'] =
    statusStr === 'CONFIRMED' || statusStr === 'PENDING_HOD' || statusStr === 'PENDING_WH'
      ? statusStr
      : 'PENDING_WH';

  const { entry: areaNormalized } = normalizeDispatchStaffAreas({
    ...(r as DispatchEntry),
    id,
    date: coerceSafeDateYmd(r.date ?? r.dispatchDate, ''),
    shift: shiftStr.startsWith('n') ? 'Night' : 'Day',
    machine: normalizeMachineName(coerceSafeString(r.machine, '')),
    product: coerceSafeString(r.product, ''),
    trolleyNo: coerceSafeString(r.trolleyNo, ''),
    recordedQty: coerceSafeNumber(r.recordedQty, 0),
    whReceivedQty: coerceSafeOptionalNumber(r.whReceivedQty),
    unitWeightKg: coerceSafeOptionalNumber(r.unitWeightKg),
    totalWeightKg: coerceSafeOptionalNumber(r.totalWeightKg),
    operatorName: coerceSafeString(r.operatorName, ''),
    assistantName: coerceSafeString(r.assistantName, ''),
    shiftInChargeName: coerceSafeString(r.shiftInChargeName, ''),
    shiftInChargeSignature: coerceSafeString(r.shiftInChargeSignature, ''),
    shiftSubmittedAt: coerceSafeString(r.shiftSubmittedAt ?? r.createdAt, ''),
    shiftSubmittedByEmail: coerceSafeString(r.shiftSubmittedByEmail, ''),
    status: safeStatus,
    upd: coerceSafeNumber(r.upd, 1),
  });
  return {
    ...areaNormalized,
    machine: normalizeMachineName(areaNormalized.machine),
  };
}

export function normalizeDispatchEntry(entry: DispatchEntry): DispatchEntry {
  return (
    safeNormalizeDispatchEntry(entry, entry?.id || `DSP-${Date.now()}`) || {
      id: `DSP-${Date.now()}`,
      date: '',
      shift: 'Day',
      machine: '',
      product: '',
      trolleyNo: '',
      recordedQty: 0,
      operatorName: '',
      assistantName: '',
      shiftInChargeName: '',
      shiftInChargeSignature: '',
      shiftSubmittedAt: '',
      shiftSubmittedByEmail: '',
      status: 'PENDING_WH',
      upd: 1,
    }
  );
}

function readRawStoredDispatches(): DispatchEntry[] {
  try {
    const raw = localStorage.getItem(DISPATCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((e) => safeNormalizeDispatchEntry(e)).filter((e): e is DispatchEntry => Boolean(e))
      : [];
  } catch {
    return [];
  }
}

export function getStoredDispatches(): DispatchEntry[] {
  return readRawStoredDispatches().filter((e) => !e.deleted);
}

export function saveStoredDispatches(entries: DispatchEntry[]) {
  safeLocalStorageSetItem(DISPATCH_STORAGE_KEY, JSON.stringify(entries));
}

export function getPendingDispatchQueue(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(DISPATCH_PENDING_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && Boolean(x)) : [];
  } catch {
    return [];
  }
}

function addPendingDispatchId(id: string) {
  try {
    const q = getPendingDispatchQueue();
    if (!q.includes(id)) {
      q.push(id);
      safeLocalStorageSetItem(DISPATCH_PENDING_KEY, JSON.stringify(q));
    }
  } catch {}
}

function removePendingDispatchId(id: string) {
  try {
    const q = getPendingDispatchQueue().filter((x) => x !== id);
    safeLocalStorageSetItem(DISPATCH_PENDING_KEY, JSON.stringify(q));
  } catch {}
}

export function repairPendingDispatchQueue(): number {
  try {
    const raw = localStorage.getItem(DISPATCH_PENDING_KEY);
    if (!raw) return 0;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue)) {
      localStorage.removeItem(DISPATCH_PENDING_KEY);
      return 0;
    }
    const entries = readRawStoredDispatches();
    const byId = new Map(entries.map((e) => [e.id, e]));
    const cleaned: string[] = [];
    const seen = new Set<string>();
    for (const id of queue) {
      if (typeof id !== 'string' || !id || seen.has(id)) continue;
      const found = byId.get(id);
      if (!found) continue;
      if (found.sy && (!found.upd || found.sy >= found.upd)) continue;
      seen.add(id);
      cleaned.push(id);
    }
    if (cleaned.length !== queue.length) {
      localStorage.setItem(DISPATCH_PENDING_KEY, JSON.stringify(cleaned));
    }
    return cleaned.length;
  } catch {
    return 0;
  }
}

function clearSyncedFromDispatchQueue(local: DispatchEntry[], remote: DispatchEntry[]) {
  const pending = getPendingDispatchQueue();
  const localMap = new Map(local.map((e) => [e.id, e]));
  const remoteMap = new Map(remote.map((e) => [e.id, e]));
  pending.forEach((id) => {
    const r = remoteMap.get(id);
    const l = localMap.get(id);
    if (r && (!l || (r.upd || 0) >= (l.upd || 0))) {
      removePendingDispatchId(id);
    }
  });
}

function queueLocalDispatchesMissingFromRemote(
  merged: DispatchEntry[],
  remote: DispatchEntry[]
): DispatchEntry[] {
  const remoteMap = new Map(remote.map((e) => [e.id, e]));
  let mutated = false;
  const next = merged.map((item) => {
    if (!item?.id || item.id.startsWith('SEED-')) return item;
    const r = remoteMap.get(item.id);
    const needsUpload = !r || (item.upd || 0) > (r.upd || 0);
    if (needsUpload) {
      addPendingDispatchId(item.id);
      if (item.sy !== 0) {
        mutated = true;
        return { ...item, sy: 0 };
      }
    }
    return item;
  });
  return mutated ? next : merged;
}

function sanitizeDispatchForFirestore<T extends Record<string, any>>(obj: T): T {
  return deepSanitizeForFirestore(obj);
}

function mergeDispatches(local: DispatchEntry[], remote: DispatchEntry[]): DispatchEntry[] {
  const map: Record<string, DispatchEntry> = {};
  (Array.isArray(local) ? local : []).forEach((e) => {
    const normL = safeNormalizeDispatchEntry(e);
    if (normL) map[normL.id] = normL;
  });
  (Array.isArray(remote) ? remote : []).forEach((r) => {
    const normR = safeNormalizeDispatchEntry(r);
    if (!normR) return;
    const existing = map[normR.id];
    if (!existing) {
      map[normR.id] = normR;
    } else if (existing.deleted && !normR.deleted) {
      // Preserve soft-delete tombstone once deleted unless remote timestamp is strictly newer and non-deleted
      if ((normR.upd || 0) > (existing.upd || 0)) {
        map[normR.id] = normR;
      }
    } else if (normR.deleted || (normR.upd || 0) >= (existing.upd || 0)) {
      map[normR.id] = normR;
    }
  });
  return Object.values(map).sort((a, b) => (b.upd || 0) - (a.upd || 0));
}

export async function saveDispatchEntryToFirebase(
  entry: DispatchEntry,
  options?: { preserveUpd?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const normEntry = normalizeDispatchEntry(entry);
  const local = readRawStoredDispatches();
  const prevItem = local.find((x) => x.id === normEntry.id);
  const updatedEntry: DispatchEntry = {
    ...normEntry,
    upd: options?.preserveUpd && normEntry.upd ? normEntry.upd : getSafeMonotonicUpd(prevItem?.upd),
    sy: 0,
  };

  // Persist locally immediately and queue for upload
  const idx = local.findIndex((x) => x.id === updatedEntry.id);
  const nextLocal = [...local];
  if (idx >= 0) {
    nextLocal[idx] = updatedEntry;
  } else {
    nextLocal.unshift(updatedEntry);
  }
  saveStoredDispatches(nextLocal);
  addPendingDispatchId(updatedEntry.id);
  notifyCloudSyncBus('dispatch');

  try {
    const syncTs = Math.max(Date.now(), updatedEntry.upd || 0);
    const payload = sanitizeDispatchForFirestore({
      ...updatedEntry,
      sy: syncTs,
    });
    await setDocOnlineWithAutoHeal(DISPATCH_COLLECTION, updatedEntry.id, payload, 12000);
    clearFirestorePathBlockedByRules(DISPATCH_COLLECTION);

    removePendingDispatchId(updatedEntry.id);
    lastDispatchSyncError = null;

    // Update sync timestamp in local cache
    const latest = readRawStoredDispatches().map((x) =>
      x.id === updatedEntry.id ? { ...x, sy: syncTs } : x
    );
    saveStoredDispatches(latest);
    notifyCloudSyncBus('dispatch');

    return { ok: true };
  } catch (err: any) {
    const code = String(err?.code || '').toLowerCase();
    const denied = isPermissionDeniedError(err);
    if (denied) {
      markFirestorePathBlockedByRules(DISPATCH_COLLECTION);
    }
    const msg = denied
      ? 'Cloud permission denied on dispatch_entries — verify Firestore Rules are published.'
      : err?.message || 'Failed syncing dispatch entry to cloud';
    if (code.includes('invalid-argument')) {
      removePendingDispatchId(updatedEntry.id);
      lastDispatchSyncError = msg;
    } else {
      lastDispatchSyncError = msg;
      addPendingDispatchId(updatedEntry.id);
    }
    return { ok: false, error: msg };
  }
}

export async function softDeleteDispatchEntryById(
  _id: string,
  _deletedBy: string,
  _deletedByEmail: string
): Promise<{ ok: boolean; error?: string }> {
  return {
    ok: false,
    error: 'Protected record: posted dispatch entries cannot be deleted.',
  };
}

export async function flushPendingDispatches(): Promise<number> {
  repairPendingDispatchQueue();
  await ensureFirebaseAuth().catch(() => false);
  if (!(await canAccessFirestorePath(DISPATCH_COLLECTION, false))) return 0;

  const local = readRawStoredDispatches();
  const pendingSet = new Set<string>(getPendingDispatchQueue());
  local.forEach((e) => {
    if (e?.id && !e.id.startsWith('SEED-') && (!e.sy || (e.upd && e.upd > e.sy))) {
      pendingSet.add(e.id);
    }
  });
  if (pendingSet.size === 0) return 0;

  let flushed = 0;
  for (const id of Array.from(pendingSet)) {
    const found = local.find((e) => e.id === id);
    if (found) {
      const res = await saveDispatchEntryToFirebase(found, { preserveUpd: true });
      if (res.ok) flushed++;
    } else {
      removePendingDispatchId(id);
    }
  }
  return flushed;
}

export async function pollDispatchEntries(): Promise<DispatchEntry[]> {
  try {
    await ensureFirebaseAuth();
    const snap = await getCollectionDocsServerFirst(collection(db, DISPATCH_COLLECTION));
    const remote: DispatchEntry[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, any>;
      const norm = safeNormalizeDispatchEntry({ ...data, id: data?.id || d.id, sy: data?.sy || data?.upd || 1 }, d.id);
      if (norm) remote.push(norm);
    });
    const local = readRawStoredDispatches();
    const mergedRaw = mergeDispatches(local, remote);
    clearSyncedFromDispatchQueue(local, remote);
    const merged = queueLocalDispatchesMissingFromRemote(mergedRaw, remote);
    saveStoredDispatches(merged);
    lastDispatchSyncError = null;
    return merged.filter((e) => !e.deleted);
  } catch (err: any) {
    lastDispatchSyncError = err?.message || null;
    return getStoredDispatches();
  }
}

export function subscribeDispatchEntries(
  onUpdate: (entries: DispatchEntry[]) => void,
  onSyncError?: (msg: string | null) => void
) {
  onUpdate(getStoredDispatches());

  let unsub: () => void = () => {};
  let listenerActive = false;
  let attaching = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;

  const scheduleRetry = () => {
    if (cancelled || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!cancelled) attachSnapshot().catch(() => {});
    }, 3000);
  };

  const unsubBus = subscribeCloudSyncBus((topic) => {
    if (!cancelled && (topic === 'dispatch' || topic === 'all')) {
      onUpdate(getStoredDispatches());
    }
  });

  const attachSnapshot = async () => {
    if (cancelled || listenerActive || attaching) return;
    attaching = true;
    try {
      await ensureFirebaseAuth();
      if (cancelled || listenerActive) return;
      const colRef = collection(db, DISPATCH_COLLECTION);
      listenerActive = true;
      unsub = onSnapshot(
        colRef,
        { includeMetadataChanges: true },
        (snapshot) => {
          const remote: DispatchEntry[] = [];
          snapshot.forEach((d) => {
            const data = d.data() as Record<string, any>;
            const norm = safeNormalizeDispatchEntry({ ...data, id: data?.id || d.id, sy: data?.sy || data?.upd || 1 }, d.id);
            if (norm) remote.push(norm);
          });
          const local = readRawStoredDispatches();
          const mergedRaw = mergeDispatches(local, remote);
          clearSyncedFromDispatchQueue(local, remote);
          const merged = !snapshot.metadata.fromCache
            ? queueLocalDispatchesMissingFromRemote(mergedRaw, remote)
            : mergedRaw;
          saveStoredDispatches(merged);
          lastDispatchSyncError = null;
          onSyncError?.(null);
          onUpdate(merged.filter((e) => !e.deleted));
          if (!snapshot.metadata.fromCache) {
            clearFirestorePathBlockedByRules(DISPATCH_COLLECTION);
            notifyFirestoreServerAlive();
            flushPendingDispatches().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          unsub = () => {};
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(DISPATCH_COLLECTION);
          }
          lastDispatchSyncError = err.message;
          onSyncError?.(err.message);
          scheduleRetry();
        }
      );
    } catch (e: any) {
      listenerActive = false;
      lastDispatchSyncError = e?.message || 'Dispatch subscription failed';
      onSyncError?.(lastDispatchSyncError);
      scheduleRetry();
    } finally {
      attaching = false;
    }
  };

  attachSnapshot();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingDispatches().catch(() => {});
    if (!listenerActive) {
      attachSnapshot().catch(() => {});
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  return () => {
    cancelled = true;
    listenerActive = false;
    unsubBus();
    unsub();
    if (retryTimer) clearTimeout(retryTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
  };
}

/**
 * Generates Confidential Multi-Sheet Dispatch Excel Report (.xlsx)
 * Sheet 1: Standard Dispatch & Linked Production Scrap/Wastage Ledger
 * Sheet 2: Full 3-Stage Verification Audit (Trolley, Signatures, WH Variance)
 */
export function buildDispatchExcelWorkbook(
  entries: DispatchEntry[],
  fromDate: string,
  toDate: string,
  productionLogs: SopProductionRecord[] = []
): { wb: XLSX.WorkBook; filename: string } {
  const filtered = entries
    .filter((e) => e.date >= fromDate && e.date <= toDate)
    .sort((a, b) => (b.date + b.shiftSubmittedAt).localeCompare(a.date + a.shiftSubmittedAt));

  const formatStandardRow = (rawEntry: DispatchEntry) => {
    const { entry: e } = normalizeDispatchStaffAreas(rawEntry);
    const effectiveQty =
      typeof e.whReceivedQty === 'number' ? e.whReceivedQty : e.recordedQty;
    const totalKg =
      typeof e.unitWeightKg === 'number' && e.unitWeightKg > 0
        ? Number((effectiveQty * e.unitWeightKg).toFixed(2))
        : typeof e.totalWeightKg === 'number'
        ? Number(e.totalWeightKg.toFixed(2))
        : '';
    const linked = getLinkedScrapAndWastageForDispatch(e, productionLogs);
    const casualName =
      (e.casualAssistantName || '').trim() ||
      (e.isCasualAssistant ? e.assistantName : '') ||
      '—';

    return {
      Date: e.date,
      Shift: e.shift,
      Operator: e.operatorName,
      Assistant: e.assistantName,
      Product: e.product,
      Process: 'Dispatch',
      Machine: normalizeMachineName(e.machine),
      Qty: effectiveQty,
      'Qty (kg)': totalKg,
      'Scrap (kg)': linked.matchedCount > 0 ? linked.scrapKg : (e.backgroundScrapKg ?? 0),
      'Wastage (kg)': linked.matchedCount > 0 ? linked.wastageKg : (e.backgroundWastageKg ?? 0),
      'Issued To': e.whPersonnelName || 'Pending WH',
      'Casual Assisted': casualName,
    };
  };

  const formatAuditRow = (rawEntry: DispatchEntry) => {
    const { entry: e } = normalizeDispatchStaffAreas(rawEntry);
    const whQty = typeof e.whReceivedQty === 'number' ? e.whReceivedQty : '';
    const variance =
      typeof e.whReceivedQty === 'number' ? e.whReceivedQty - e.recordedQty : '';
    const effectiveQty =
      typeof e.whReceivedQty === 'number' ? e.whReceivedQty : e.recordedQty;
    const totalKg =
      typeof e.unitWeightKg === 'number' && e.unitWeightKg > 0
        ? Number((effectiveQty * e.unitWeightKg).toFixed(2))
        : typeof e.totalWeightKg === 'number'
        ? Number(e.totalWeightKg.toFixed(2))
        : '';
    const linked = getLinkedScrapAndWastageForDispatch(e, productionLogs);

    return {
      'Dispatch ID': e.id,
      Date: e.date,
      Shift: e.shift,
      'Machine Name': normalizeMachineName(e.machine),
      'Product Dispatched': e.product,
      Process: 'Dispatch',
      'Trolley No.': e.trolleyNo,
      'Shift Qty Recorded': e.recordedQty,
      'Unit Wt (kg)': typeof e.unitWeightKg === 'number' ? e.unitWeightKg : '',
      'Total Qty (kg)': totalKg,
      'Linked Production Scrap (kg)': linked.matchedCount > 0 ? linked.scrapKg : (e.backgroundScrapKg ?? 0),
      'Linked Production Wastage (kg)': linked.matchedCount > 0 ? linked.wastageKg : (e.backgroundWastageKg ?? 0),
      'Operator Name': e.operatorName,
      'Assistant / General Hand': e.isCasualAssistant
        ? `${e.assistantName} (Casual)`
        : e.assistantName,
      'Casual Who Assisted': e.casualAssistantName || (e.isCasualAssistant ? e.assistantName : '—'),
      'Shift In Charge': e.shiftInChargeName,
      'Shift Signature Captured': e.shiftInChargeSignature ? 'YES (Digitally Signed)' : 'No',
      'Shift Logged Time': e.shiftSubmittedAt ? new Date(e.shiftSubmittedAt).toLocaleString() : '',
      'Shift Notes': e.shiftNotes || '',
      'WH Qty Received': whQty,
      'Previous WH Qty':
        typeof e.whPreviousReceivedQty === 'number' ? e.whPreviousReceivedQty : '',
      'Qty Variance (WH - Shift)': variance,
      'WH Qty Edit Reason': e.whQtyEditReason || '',
      'WH Qty Edited By': e.whQtyEditedBy || '',
      'WH Qty Edited At': e.whQtyEditedAt ? new Date(e.whQtyEditedAt).toLocaleString() : '',
      'Issued To (WH Personnel)': e.whPersonnelName || '',
      'WH Signature Captured': e.whSignature ? 'YES (Digitally Signed)' : 'Pending',
      'WH Confirmed Time': e.whConfirmedAt ? new Date(e.whConfirmedAt).toLocaleString() : '',
      'WH Notes': e.whNotes || '',
      'Production HOD Final Confirmer': e.hodConfirmedByName || '',
      'HOD Signature Captured': e.hodSignature
        ? 'YES (Digitally Signed)'
        : e.status === 'CONFIRMED'
        ? 'Verified'
        : 'Pending',
      'HOD Final Confirmed Time': e.hodConfirmedAt ? new Date(e.hodConfirmedAt).toLocaleString() : '',
      'HOD Notes': e.hodNotes || '',
      'Workflow Status':
        e.status === 'CONFIRMED'
          ? 'CONFIRMED DISPATCH'
          : e.status === 'PENDING_HOD'
          ? 'Awaiting Production HOD'
          : 'Awaiting WH Personnel',
    };
  };

  const wb = XLSX.utils.book_new();

  const standardRows =
    filtered.length > 0
      ? filtered.map(formatStandardRow)
      : [
          {
            Notice: `No dispatch entries found between ${fromDate} and ${toDate}.`,
          },
        ];
  const wsStandard = XLSX.utils.aoa_to_sheet([
    ['LG PLAST — Affordable / Durable / Complete'],
    ['DISPATCH & LINKED PRODUCTION SCRAP / WASTAGE LEDGER'],
    [`Period: ${fromDate} to ${toDate}`, `Generated: ${new Date().toLocaleString()}`],
    [],
  ]);
  XLSX.utils.sheet_add_json(wsStandard, standardRows, { origin: 'A5' });
  XLSX.utils.book_append_sheet(wb, wsStandard, 'Dispatch Ledger');

  const auditRows =
    filtered.length > 0
      ? filtered.map(formatAuditRow)
      : [{ Notice: `No dispatch entries found between ${fromDate} and ${toDate}.` }];
  const wsAudit = XLSX.utils.aoa_to_sheet([
    ['LG PLAST — Affordable / Durable / Complete'],
    ['DISPATCH 3-STAGE VERIFICATION & AUDIT (TROLLEYS, WEIGHTS, SIGNATURES)'],
    [`Period: ${fromDate} to ${toDate}`, `Generated: ${new Date().toLocaleString()}`],
    [],
  ]);
  XLSX.utils.sheet_add_json(wsAudit, auditRows, { origin: 'A5' });
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Verification Audit');

  return {
    wb,
    filename: `LGPLAST_confidential_dispatch_report_${fromDate}_to_${toDate}_${ymd(new Date())}.xlsx`,
  };
}

export async function exportDispatchExcelWorkbook(
  entries: DispatchEntry[],
  fromDate: string,
  toDate: string,
  productionLogs: SopProductionRecord[] = [],
  isAdmin: boolean = false
): Promise<void> {
  if (!isAdmin) return;
  const { wb, filename } = buildDispatchExcelWorkbook(entries, fromDate, toDate, productionLogs);
  const wbout = await XLSX.writeAsync(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveFileBlob(filename, blob);
}

