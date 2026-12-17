import {
  collection,
  onSnapshot,
} from 'firebase/firestore';
import historicalAttendanceRaw from '../data/historicalAttendance.json';
import {
  canAccessFirestorePath,
  clearFirestorePathBlockedByRules,
  db,
  deepSanitizeForFirestore,
  ensureFirebaseAuth,
  getCollectionDocsServerFirst,
  isFirestorePathBlockedByRules,
  isNonRetryableFirestoreError,
  isPermissionDeniedError,
  isValidFirestoreDocId,
  markFirestorePathBlockedByRules,
  notifyCloudSyncBus,
  notifyFirestoreServerAlive,
  setDocOnlineWithAutoHeal,
  subscribeCloudSyncBus,
} from '../firebase';
import { normalizeMachineName } from '../types';
import { AttendancePerson, ParsedAttendanceMessage, QCInspectionRecord } from '../types/attendance';
import {
  coerceSafeDateYmd,
  coerceSafeNumber,
  coerceSafeString,
  toTimestamp,
} from './downtimeCalc';
import { reconcileHistoricalOrSyncedAttendanceRow } from './attendanceParser';

const LEGACY_ATT_STORAGE_KEY = 'attlog_batch_v2';
const ATT_CUSTOM_STORAGE_KEY = 'attlog_custom_v3';
const ATT_PENDING_KEY = 'attlog_pending_sync_v1';
const QC_STORAGE_KEY = 'qclog_batch_v1';

export const HISTORICAL_LAST_DATE = '2026-11-06';
export const HISTORICAL_CONTINUATION_DATE = '2026-11-07';

interface CompactHistoricalAttendance {
  sec: string[];
  desig: string[];
  rep: string[];
  batches: Array<
    [
      string, // date YYYY-MM-DD
      'D' | 'N' | 'U', // shift code
      number, // reporter index
      Array<
        [
          number, // section index
          string, // name
          string, // id
          0 | 1, // 1 = Casual, 0 = Employee
          0 | 1, // 1 = Absent, 0 = Present
          number, // count
          number, // designation index
          string? // optional remark
        ]
      >
    ]
  >;
}

let cachedHistoricalBatches: ParsedAttendanceMessage[] | null = null;

export function getHistoricalAttendanceBatches(): ParsedAttendanceMessage[] {
  if (cachedHistoricalBatches) return cachedHistoricalBatches;

  const data = historicalAttendanceRaw as unknown as CompactHistoricalAttendance;
  const decoded: ParsedAttendanceMessage[] = (data.batches || []).map(([date, shiftCode, repIdx, rawRows]) => {
    const shift: 'Day' | 'Night' | 'Unknown' =
      shiftCode === 'N' ? 'Night' : shiftCode === 'D' ? 'Day' : 'Unknown';
    const rows: AttendancePerson[] = rawRows.map(([secIdx, name, id, isCas, isAbs, count, desigIdx, remark]) => {
      const designation = data.desig[desigIdx] || '';
      const row: AttendancePerson = {
        section: data.sec[secIdx] || 'General',
        name,
        id,
        type: isCas ? 'Casual' : 'Employee',
        status: isAbs ? 'Absent' : 'Present',
        count: count || 1,
      };
      if (designation) row.designation = designation;
      if (remark) row.remark = remark;
      return reconcileHistoricalOrSyncedAttendanceRow(row);
    });

    return {
      id: `ATT-HIST-${date}-${shift}`,
      date,
      shift,
      reportedBy: data.rep[repIdx] || '',
      msgs: 1,
      rows,
      skipped: [],
      isHistorical: true,
      createdAt: new Date(`${date}T${shift === 'Night' ? '19:30:00' : '07:30:00'}Z`).getTime() || 1700000000000,
    };
  });

  cachedHistoricalBatches = decoded;
  return cachedHistoricalBatches;
}

function batchKey(b: Pick<ParsedAttendanceMessage, 'date' | 'shift'>): string {
  return `${b.date}|${b.shift || 'Unknown'}`;
}

function sortAttendanceBatchesDesc(list: ParsedAttendanceMessage[]): ParsedAttendanceMessage[] {
  const shiftRank = (s: string) => (s === 'Night' ? 0 : s === 'Day' ? 1 : 2);
  return [...list].sort(
    (a, b) =>
      coerceSafeString(b.date, '').localeCompare(coerceSafeString(a.date, '')) ||
      shiftRank(coerceSafeString(a.shift, 'Unknown')) - shiftRank(coerceSafeString(b.shift, 'Unknown'))
  );
}

export function normalizeAttendanceBatch(
  raw: unknown,
  fallbackId?: string
): ParsedAttendanceMessage | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const date = coerceSafeDateYmd(r.date, '');
  const shiftStr = coerceSafeString(r.shift, 'Unknown').toLowerCase();
  const shift: ParsedAttendanceMessage['shift'] = shiftStr.startsWith('n')
    ? 'Night'
    : shiftStr.startsWith('d')
    ? 'Day'
    : 'Unknown';
  const id = coerceSafeString(r.id || fallbackId, '').trim() || (date ? `ATT-${date}-${shift}` : '');
  if (!id || id === 'ATT-SAMPLE-01') return null;

  const rawRows = Array.isArray(r.rows) ? r.rows : [];
  const rows: AttendancePerson[] = rawRows
    .filter((row: unknown): row is Record<string, any> => Boolean(row && typeof row === 'object' && !Array.isArray(row)))
    .map((row) =>
      reconcileHistoricalOrSyncedAttendanceRow({
        section: coerceSafeString(row.section, 'General'),
        name: coerceSafeString(row.name, ''),
        id: coerceSafeString(row.id, ''),
        type: row.type === 'Casual' ? 'Casual' : 'Employee',
        status: row.status === 'Absent' ? 'Absent' : 'Present',
        count: coerceSafeNumber(row.count, 1) || 1,
        ...(row.remark != null && row.remark !== '' ? { remark: coerceSafeString(row.remark, '') } : {}),
        ...(row.designation != null && row.designation !== ''
          ? { designation: coerceSafeString(row.designation, '') }
          : {}),
      })
    );

  const rawSkipped = Array.isArray(r.skipped) ? r.skipped : [];
  const skipped = rawSkipped
    .filter((s: unknown): s is Record<string, any> => Boolean(s && typeof s === 'object' && !Array.isArray(s)))
    .map((s) => ({
      line: coerceSafeString(s.line, ''),
      why: coerceSafeString(s.why, ''),
    }));

  const createdTs =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
      ? r.createdAt
      : toTimestamp(r.createdAt) || 0;

  return {
    ...(r as ParsedAttendanceMessage),
    id,
    date,
    shift,
    reportedBy: coerceSafeString(r.reportedBy, ''),
    rows,
    skipped,
    msgs: coerceSafeNumber(r.msgs, 1) || 1,
    createdAt: createdTs,
    isHistorical: Boolean(r.isHistorical),
  };
}

function sanitizeAttendanceForFirestore(item: ParsedAttendanceMessage): Record<string, any> {
  const cleanRows = (item.rows || []).map((r) => {
    const out: Record<string, any> = {
      section: r.section || 'General',
      name: r.name || '',
      id: r.id || '',
      type: r.type === 'Casual' ? 'Casual' : 'Employee',
      status: r.status === 'Absent' ? 'Absent' : 'Present',
      count: typeof r.count === 'number' && !Number.isNaN(r.count) ? r.count : 1,
    };
    if (r.remark !== undefined && r.remark !== '') out.remark = r.remark;
    if (r.designation !== undefined && r.designation !== '') out.designation = r.designation;
    return out;
  });

  const payload: Record<string, any> = {
    id: item.id || `ATT-${item.date}-${item.shift}-${Date.now()}`,
    date: item.date,
    shift: item.shift || 'Unknown',
    reportedBy: item.reportedBy || '',
    rows: cleanRows,
    skipped: Array.isArray(item.skipped) ? item.skipped : [],
    msgs: item.msgs || 1,
    createdAt: item.createdAt || Date.now(),
    isHistorical: false,
  };
  if (item.loggedBy) payload.loggedBy = item.loggedBy;
  if (item.loggedByEmail) payload.loggedByEmail = item.loggedByEmail;
  if (item.claimed) payload.claimed = item.claimed;
  if (item.rawText) payload.rawText = item.rawText;
  return deepSanitizeForFirestore(payload);
}

function getPendingAttendanceQueue(): ParsedAttendanceMessage[] {
  try {
    const raw = localStorage.getItem(ATT_PENDING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed
            .map((x) => normalizeAttendanceBatch(x))
            .filter((x): x is ParsedAttendanceMessage => Boolean(x && !x.isHistorical))
        : [];
    }
  } catch {}
  return [];
}

function savePendingAttendanceQueue(items: ParsedAttendanceMessage[]) {
  try {
    localStorage.setItem(ATT_PENDING_KEY, JSON.stringify(items));
  } catch {}
}

function enqueuePendingAttendance(item: ParsedAttendanceMessage) {
  const cleanItem: ParsedAttendanceMessage = { ...item, isHistorical: false };
  const queue = getPendingAttendanceQueue();
  const idx = queue.findIndex((q) => q.id === cleanItem.id || batchKey(q) === batchKey(cleanItem));
  if (idx >= 0) queue[idx] = cleanItem;
  else queue.unshift(cleanItem);
  savePendingAttendanceQueue(queue);
}

function removePendingAttendance(id: string) {
  const queue = getPendingAttendanceQueue().filter((q) => q.id !== id);
  savePendingAttendanceQueue(queue);
}

export function repairPendingAttendanceQueues(): number {
  const queue = getPendingAttendanceQueue();
  const seen = new Set<string>();
  const cleaned = queue.filter((q) => {
    if (!q || !q.id || !q.date || q.id === 'ATT-SAMPLE-01' || q.isHistorical || seen.has(q.id)) {
      return false;
    }
    seen.add(q.id);
    return true;
  });
  if (cleaned.length !== queue.length) {
    savePendingAttendanceQueue(cleaned);
  }
  return cleaned.length;
}

function clearSyncedFromAttendanceQueue(remoteList: ParsedAttendanceMessage[]) {
  const queue = getPendingAttendanceQueue();
  if (!queue.length || !remoteList.length) return;
  const byId = new Map(remoteList.map((r) => [r.id, r]));
  const byKey = new Map(remoteList.map((r) => [batchKey(r), r]));
  const remaining = queue.filter((pendingItem) => {
    const match = byId.get(pendingItem.id) || byKey.get(batchKey(pendingItem));
    if (match && (match.createdAt || 0) >= (pendingItem.createdAt || 0)) {
      return false;
    }
    return true;
  });
  if (remaining.length !== queue.length) {
    savePendingAttendanceQueue(remaining);
  }
}

function getCustomLocalAttendanceBatches(): ParsedAttendanceMessage[] {
  const collected: ParsedAttendanceMessage[] = [];
  try {
    const rawCustom = localStorage.getItem(ATT_CUSTOM_STORAGE_KEY);
    if (rawCustom) {
      const parsed = JSON.parse(rawCustom);
      if (Array.isArray(parsed)) {
        parsed.forEach((b) => {
          const norm = normalizeAttendanceBatch(b);
          if (norm && !norm.isHistorical) {
            collected.push(norm);
          }
        });
      }
    }
    // One-time non-destructive migration of any real phased shifts saved in legacy storage key
    const rawLegacy = localStorage.getItem(LEGACY_ATT_STORAGE_KEY);
    if (rawLegacy) {
      const legacyParsed = JSON.parse(rawLegacy);
      if (Array.isArray(legacyParsed)) {
        let migratedAny = false;
        legacyParsed.forEach((b) => {
          const norm = normalizeAttendanceBatch(b);
          if (norm && !norm.isHistorical && !norm.id?.startsWith('ATT-HIST-')) {
            if (!collected.some((c) => c.id === norm.id || batchKey(c) === batchKey(norm))) {
              collected.push({ ...norm, isHistorical: false });
              migratedAny = true;
            }
          }
        });
        if (migratedAny) {
          localStorage.setItem(ATT_CUSTOM_STORAGE_KEY, JSON.stringify(collected));
        }
      }
      localStorage.removeItem(LEGACY_ATT_STORAGE_KEY);
    }
  } catch {}
  return collected;
}

/**
 * Merges static historical CSV batches (background archive up to 2026-11-06)
 * cleanly with live custom/phased/remote batches without ever dropping or
 * disturbing batches submitted from other devices.
 */
export function mergeAttendanceBatches(
  overlayBatches: ParsedAttendanceMessage[]
): ParsedAttendanceMessage[] {
  const map = new Map<string, ParsedAttendanceMessage>();

  // 1. Seed base historical records in memory
  getHistoricalAttendanceBatches().forEach((hist) => {
    map.set(batchKey(hist), {
      ...hist,
      rows: hist.rows.map((r) => ({ ...r })),
    });
  });

  // 2. Overlay custom, offline-queued, and remote multi-device batches
  overlayBatches.forEach((incoming) => {
    if (!incoming || !incoming.date || incoming.id === 'ATT-SAMPLE-01') return;
    const key = batchKey(incoming);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, incoming);
      return;
    }
    if (existing.isHistorical && !incoming.isHistorical) {
      map.set(key, incoming);
      return;
    }
    if ((incoming.createdAt || 0) >= (existing.createdAt || 0)) {
      map.set(key, incoming);
    }
  });

  return sortAttendanceBatchesDesc(Array.from(map.values()));
}

export function getLocalAttendanceBatch(): ParsedAttendanceMessage[] {
  const custom = getCustomLocalAttendanceBatches();
  const pending = getPendingAttendanceQueue();
  return mergeAttendanceBatches([...custom, ...pending]);
}

export function saveLocalAttendanceBatch(batch: ParsedAttendanceMessage[]) {
  try {
    // Only persist new/edited/synced non-historical shifts to localStorage to stay well under mobile quota
    const customOnly = batch
      .filter((b) => b && b.id !== 'ATT-SAMPLE-01' && !b.isHistorical)
      .map((b) => ({ ...b, isHistorical: false }));
    localStorage.setItem(ATT_CUSTOM_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {}
}

function queueMissingAttendanceFromRemote(
  localCustom: ParsedAttendanceMessage[],
  remoteList: ParsedAttendanceMessage[]
) {
  if (!localCustom.length) return;
  const byId = new Map(remoteList.map((r) => [r.id, r]));
  const byKey = new Map(remoteList.map((r) => [batchKey(r), r]));
  localCustom.forEach((item) => {
    if (!item || !item.date || item.isHistorical || item.id === 'ATT-SAMPLE-01') return;
    const match = byId.get(item.id) || byKey.get(batchKey(item));
    if (!match || (item.createdAt || 0) > (match.createdAt || 0)) {
      enqueuePendingAttendance(item);
    }
  });
}

export async function pollAttendanceBatches(): Promise<ParsedAttendanceMessage[]> {
  try {
    await ensureFirebaseAuth().catch(() => false);
    if (!(await canAccessFirestorePath('attendance_batches', false))) {
      return getLocalAttendanceBatch();
    }
    const snapshot = await getCollectionDocsServerFirst(collection(db, 'attendance_batches'));
    clearFirestorePathBlockedByRules('attendance_batches');
    const remoteList: ParsedAttendanceMessage[] = [];
    snapshot.forEach((snap) => {
      const data = snap.data() as ParsedAttendanceMessage;
      const norm = normalizeAttendanceBatch({ ...data, id: snap.id, isHistorical: false }, snap.id);
      if (norm && norm.date) {
        remoteList.push(norm);
      }
    });
    const localCustom = getCustomLocalAttendanceBatches();
    queueMissingAttendanceFromRemote(localCustom, remoteList);
    const pending = getPendingAttendanceQueue();
    const merged = mergeAttendanceBatches([...localCustom, ...remoteList, ...pending]);
    saveLocalAttendanceBatch(merged);
    clearSyncedFromAttendanceQueue(remoteList);
    return merged;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules('attendance_batches');
    }
    return getLocalAttendanceBatch();
  }
}

export function subscribeAttendanceBatches(
  onUpdate: (batch: ParsedAttendanceMessage[]) => void
) {
  onUpdate(getLocalAttendanceBatch());

  let unsub: (() => void) | null = null;
  let listenerActive = false;
  let starting = false;
  let cancelled = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRetry = () => {
    if (cancelled || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!cancelled) start();
    }, 3000);
  };

  const unsubBus = subscribeCloudSyncBus((topic) => {
    if (!cancelled && (topic === 'attendance' || topic === 'all')) {
      onUpdate(getLocalAttendanceBatch());
    }
  });

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth().catch(() => false);
      if (cancelled) return;
      if (!(await canAccessFirestorePath('attendance_batches', false))) {
        scheduleRetry();
        return;
      }
      if (cancelled || listenerActive) return;
      const colRef = collection(db, 'attendance_batches');
      listenerActive = true;
      unsub = onSnapshot(
        colRef,
        { includeMetadataChanges: true },
        (snapshot) => {
          const remoteList: ParsedAttendanceMessage[] = [];
          snapshot.forEach((snap) => {
            const data = snap.data() as ParsedAttendanceMessage;
            const norm = normalizeAttendanceBatch({ ...data, id: snap.id, isHistorical: false }, snap.id);
            if (norm && norm.date) {
              remoteList.push(norm);
            }
          });

          const localCustom = getCustomLocalAttendanceBatches();
          if (!snapshot.metadata.fromCache) {
            queueMissingAttendanceFromRemote(localCustom, remoteList);
          }
          const pending = getPendingAttendanceQueue();

          const merged = mergeAttendanceBatches([...localCustom, ...remoteList, ...pending]);
          saveLocalAttendanceBatch(merged);
          clearSyncedFromAttendanceQueue(remoteList);
          onUpdate(merged);

          if (!snapshot.metadata.fromCache) {
            clearFirestorePathBlockedByRules('attendance_batches');
            notifyFirestoreServerAlive();
            flushPendingAttendanceBatches().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          if (unsub) {
            try {
              unsub();
            } catch {}
            unsub = null;
          }
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules('attendance_batches');
          }
          scheduleRetry();
        }
      );
    } catch {
      listenerActive = false;
      scheduleRetry();
    } finally {
      starting = false;
    }
  };

  start();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingAttendanceBatches().catch(() => {});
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
    unsubBus();
    if (retryTimer) clearTimeout(retryTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (unsub) unsub();
  };
}

export async function syncAttendanceBatchToFirebase(item: ParsedAttendanceMessage): Promise<boolean> {
  const rawId = item.id || `ATT-${item.date}-${item.shift}-${Date.now()}`;
  const id = isValidFirestoreDocId(rawId)
    ? rawId
    : `ATT-${String(item.date || '').replace(/[^0-9-]/g, '') || 'DATE'}-${Date.now()}`;
  const cleanPayload = sanitizeAttendanceForFirestore({ ...item, id, isHistorical: false });
  const localItem: ParsedAttendanceMessage = { ...item, id, isHistorical: false };
  enqueuePendingAttendance(localItem);
  notifyCloudSyncBus('attendance');

  try {
    await setDocOnlineWithAutoHeal('attendance_batches', id, cleanPayload);
    clearFirestorePathBlockedByRules('attendance_batches');
    removePendingAttendance(id);
    notifyCloudSyncBus('attendance');
    return true;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules('attendance_batches');
    } else if (isNonRetryableFirestoreError(err)) {
      removePendingAttendance(id);
      return false;
    }
    enqueuePendingAttendance(localItem);
    return false;
  }
}

export async function flushPendingAttendanceBatches(): Promise<number> {
  repairPendingAttendanceQueues();
  const pending = getPendingAttendanceQueue();
  if (!pending.length) return 0;
  if (!(await canAccessFirestorePath('attendance_batches', false))) return 0;
  let flushed = 0;
  for (const item of pending) {
    const ok = await syncAttendanceBatchToFirebase(item);
    if (ok) flushed++;
  }
  return flushed;
}

export function getAttendanceAndQcPendingBreakdown(): {
  active: number;
  ruleBlocked: number;
} {
  const attCount = getPendingAttendanceQueue().length;
  const qcCount = getPendingQCLogsCount();
  let active = 0;
  let ruleBlocked = 0;
  if (isFirestorePathBlockedByRules('attendance_batches')) {
    ruleBlocked += attCount;
  } else {
    active += attCount;
  }
  if (isFirestorePathBlockedByRules('qc_inspections')) {
    ruleBlocked += qcCount;
  } else {
    active += qcCount;
  }
  return { active, ruleBlocked };
}

export function getPendingAttendanceCount(): number {
  return getAttendanceAndQcPendingBreakdown().active;
}

export async function deleteAttendanceBatchFromFirebase(_id: string) {}

export function getAttendanceHistorySummary(batch: ParsedAttendanceMessage[]) {
  if (!batch.length) {
    return {
      earliestDate: HISTORICAL_LAST_DATE,
      latestDate: HISTORICAL_LAST_DATE,
      latestShift: 'Night' as const,
      nextContinuationDate: HISTORICAL_CONTINUATION_DATE,
      totalShifts: 0,
      historicalShifts: 0,
      newContinuationShifts: 0,
      totalRows: 0,
    };
  }
  const datesAsc = batch
    .map((b) => b.date)
    .filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  if (!datesAsc.length) {
    return {
      earliestDate: HISTORICAL_LAST_DATE,
      latestDate: HISTORICAL_LAST_DATE,
      latestShift: 'Night' as const,
      nextContinuationDate: HISTORICAL_CONTINUATION_DATE,
      totalShifts: batch.length,
      historicalShifts: 0,
      newContinuationShifts: 0,
      totalRows: batch.reduce((sum, b) => sum + (b.rows?.length || 0), 0),
    };
  }
  const earliestDate = datesAsc[0];
  const latestDate = datesAsc[datesAsc.length - 1];
  const latestBatch = batch.find((b) => b.date === latestDate);
  const nextDt = new Date(`${latestDate}T00:00:00Z`);
  let nextContinuationDate = HISTORICAL_CONTINUATION_DATE;
  if (!Number.isNaN(nextDt.getTime())) {
    nextDt.setUTCDate(nextDt.getUTCDate() + 1);
    nextContinuationDate = nextDt.toISOString().slice(0, 10);
  }

  return {
    earliestDate,
    latestDate,
    latestShift: latestBatch?.shift || 'Day',
    nextContinuationDate,
    totalShifts: batch.length,
    historicalShifts: batch.filter((b) => (b.date || '') <= HISTORICAL_LAST_DATE).length,
    newContinuationShifts: batch.filter((b) => (b.date || '') > HISTORICAL_LAST_DATE).length,
    totalRows: batch.reduce((sum, b) => sum + (b.rows?.length || 0), 0),
  };
}

// ----------------- QC Log Storage & Sync -----------------
export const INITIAL_QC_LOGS: QCInspectionRecord[] = [
  {
    id: 'QC-001',
    date: '2026-11-01',
    shift: 'Day',
    machineOrLine: 'Extrusion Machine 2',
    product: '50mm Conduit Pipe PVC',
    samplesTested: 20,
    passedCount: 19,
    defectsCount: 1,
    defectReason: 'Wall thickness variation on bell mouth section',
    status: 'Passed',
    inspector: 'INNOCENT MAVIYANI',
    notes: 'Sample cut taken every 30 mins. Temperature adjusted on Zone 4.',
    createdAt: 1730446200000,
  },
  {
    id: 'QC-002',
    date: '2026-11-01',
    shift: 'Day',
    machineOrLine: 'IM 3',
    product: 'Electrical Junction Box 4x4',
    samplesTested: 15,
    passedCount: 15,
    defectsCount: 0,
    defectReason: 'None',
    status: 'Passed',
    inspector: 'TRUST GWEME',
    notes: 'Clean mould release, correct weight 145g.',
    createdAt: 1730448000000,
  },
  {
    id: 'QC-003',
    date: '2026-11-01',
    shift: 'Night',
    machineOrLine: 'Gumboot Machine',
    product: 'Size 8 Safety Gumboot',
    samplesTested: 10,
    passedCount: 8,
    defectsCount: 2,
    defectReason: 'Air bubble voids around sole heel injection port',
    status: 'Hold',
    inspector: 'SIMBARASHE CHAUNOITA',
    notes: 'Notified shift in charge. Raw material batch dried before resuming.',
    createdAt: 1730442600000,
  },
];

function safeNormalizeQcRecord(raw: unknown, fallbackId?: string): QCInspectionRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const id = coerceSafeString(r.id || fallbackId, '').trim();
  if (!id) return null;

  const shiftStr = coerceSafeString(r.shift, 'Day').toLowerCase();
  const shift: QCInspectionRecord['shift'] = shiftStr.startsWith('n')
    ? 'Night'
    : shiftStr.startsWith('d')
    ? 'Day'
    : 'Unknown';
  const statusStr = coerceSafeString(r.status, 'Passed');
  const status: QCInspectionRecord['status'] =
    statusStr === 'Rejected' || statusStr === 'Hold' ? statusStr : 'Passed';
  const createdTs =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
      ? r.createdAt
      : toTimestamp(r.createdAt) || 0;

  return {
    ...(r as QCInspectionRecord),
    id,
    date: coerceSafeDateYmd(r.date, ''),
    shift,
    machineOrLine: normalizeMachineName(coerceSafeString(r.machineOrLine ?? r.machine, '')),
    product: coerceSafeString(r.product, ''),
    samplesTested: coerceSafeNumber(r.samplesTested, 0),
    passedCount: coerceSafeNumber(r.passedCount, 0),
    defectsCount: coerceSafeNumber(r.defectsCount, 0),
    defectReason: coerceSafeString(r.defectReason, ''),
    status,
    inspector: coerceSafeString(r.inspector, ''),
    notes: r.notes != null ? coerceSafeString(r.notes, '') : undefined,
    createdAt: createdTs,
  };
}

function normalizeQcInspectionRecord(r: QCInspectionRecord): QCInspectionRecord {
  return (
    safeNormalizeQcRecord(r) || {
      id: `QC-${Date.now()}`,
      date: '',
      shift: 'Day',
      machineOrLine: '',
      product: '',
      samplesTested: 0,
      passedCount: 0,
      defectsCount: 0,
      defectReason: '',
      status: 'Passed',
      inspector: '',
    }
  );
}

export function getLocalQCLogs(): QCInspectionRecord[] {
  try {
    const raw = localStorage.getItem(QC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.map((q) => safeNormalizeQcRecord(q)).filter((q): q is QCInspectionRecord => Boolean(q))
        : [];
    }
  } catch {}
  return INITIAL_QC_LOGS.map((q) => normalizeQcInspectionRecord({ ...q, synced: true }));
}

export function saveLocalQCLogs(logs: QCInspectionRecord[]) {
  try {
    const clean = (Array.isArray(logs) ? logs : [])
      .map((q) => safeNormalizeQcRecord(q))
      .filter((q): q is QCInspectionRecord => Boolean(q));
    localStorage.setItem(QC_STORAGE_KEY, JSON.stringify(clean));
  } catch {}
}

export function getPendingQCLogsCount(): number {
  const logs = getLocalQCLogs();
  return logs.filter((l) => l.synced === false).length;
}

export async function flushPendingQCLogs(): Promise<{ success: number; failed: number }> {
  const logs = getLocalQCLogs();
  const pending = logs.filter((l) => l.synced === false);
  let success = 0;
  let failed = 0;
  if (!pending.length) return { success, failed };
  if (!(await canAccessFirestorePath('qc_inspections', false))) return { success, failed };

  try {
    await ensureFirebaseAuth();
  } catch {}

  for (const item of pending) {
    if (!isValidFirestoreDocId(item.id)) {
      item.synced = true;
      continue;
    }
    try {
      await setDocOnlineWithAutoHeal(
        'qc_inspections',
        item.id,
        deepSanitizeForFirestore({ ...item, synced: true })
      );
      clearFirestorePathBlockedByRules('qc_inspections');
      item.synced = true;
      success++;
    } catch (err: any) {
      if (isPermissionDeniedError(err)) {
        markFirestorePathBlockedByRules('qc_inspections');
        failed++;
        break;
      }
      if (isNonRetryableFirestoreError(err)) {
        item.synced = true;
        continue;
      }
      failed++;
    }
  }

  saveLocalQCLogs(logs);
  return { success, failed };
}

export async function pollQCLogs(): Promise<QCInspectionRecord[]> {
  try {
    await ensureFirebaseAuth().catch(() => false);
    const snapshot = await getCollectionDocsServerFirst(collection(db, 'qc_inspections'));
    const remoteMap: Record<string, QCInspectionRecord> = {};
    snapshot.forEach((snap) => {
      const norm = safeNormalizeQcRecord(
        {
          ...(snap.data() as Record<string, any>),
          id: snap.id,
          synced: true,
        },
        snap.id
      );
      if (norm) remoteMap[snap.id] = norm;
    });

    const currentLocal = getLocalQCLogs();
    const merged: QCInspectionRecord[] = [];
    currentLocal.forEach((l) => {
      const rem = remoteMap[l.id];
      const isInitialSeed = INITIAL_QC_LOGS.some((s) => s.id === l.id);
      if (!rem && (l.synced === false || !isInitialSeed)) {
        merged.push({ ...l, synced: false });
      }
    });
    Object.values(remoteMap).forEach((rem) => merged.push(rem));
    merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (merged.length > 0 || !snapshot.empty) {
      clearFirestorePathBlockedByRules('qc_inspections');
      saveLocalQCLogs(merged);
      return merged;
    }
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules('qc_inspections');
    }
  }
  return getLocalQCLogs();
}

export function subscribeQCLogs(onUpdate: (logs: QCInspectionRecord[]) => void) {
  onUpdate(getLocalQCLogs());
  let unsub: (() => void) | null = null;
  let cancelled = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  let listenerActive = false;
  let starting = false;

  const scheduleRetry = () => {
    if (cancelled || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!cancelled) start();
    }, 3000);
  };

  const unsubBus = subscribeCloudSyncBus((topic) => {
    if (!cancelled && (topic === 'attendance' || topic === 'all')) {
      onUpdate(getLocalQCLogs());
    }
  });

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth().catch(() => false);
      if (cancelled) return;
      if (!(await canAccessFirestorePath('qc_inspections', false))) {
        scheduleRetry();
        return;
      }
      if (cancelled || listenerActive) return;
      const colRef = collection(db, 'qc_inspections');
      listenerActive = true;
      unsub = onSnapshot(
        colRef,
        { includeMetadataChanges: true },
        (snapshot) => {
          const remoteMap: Record<string, QCInspectionRecord> = {};
          snapshot.forEach((snap) => {
            const norm = safeNormalizeQcRecord(
              {
                ...(snap.data() as Record<string, any>),
                id: snap.id,
                synced: true,
              },
              snap.id
            );
            if (norm) remoteMap[snap.id] = norm;
          });

          const currentLocal = getLocalQCLogs();
          const merged: QCInspectionRecord[] = [];

          currentLocal.forEach((l) => {
            const rem = remoteMap[l.id];
            const isInitialSeed = INITIAL_QC_LOGS.some((s) => s.id === l.id);
            if (!rem && (l.synced === false || (!snapshot.metadata.fromCache && !isInitialSeed))) {
              merged.push({ ...l, synced: false });
            }
          });

          Object.values(remoteMap).forEach((rem) => {
            merged.push(rem);
          });

          merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          if (merged.length > 0) {
            saveLocalQCLogs(merged);
            onUpdate(merged);
          }
          if (!snapshot.metadata.fromCache) {
            clearFirestorePathBlockedByRules('qc_inspections');
            notifyFirestoreServerAlive();
            flushPendingQCLogs().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          if (unsub) {
            try {
              unsub();
            } catch {}
            unsub = null;
          }
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules('qc_inspections');
          }
          scheduleRetry();
        }
      );
    } catch {
      listenerActive = false;
      scheduleRetry();
    } finally {
      starting = false;
    }
  };

  start();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingQCLogs().catch(() => {});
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
    unsubBus();
    if (retryTimer) clearTimeout(retryTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (unsub) unsub();
  };
}

export function getQcInspectionHistorySummary(logs: QCInspectionRecord[]) {
  const todayIso = new Date().toISOString().slice(0, 10);
  if (!logs || logs.length === 0) {
    return {
      earliestDate: '',
      latestDate: '',
      latestShift: 'Day' as const,
      nextContinuationDate: todayIso,
      totalLogs: 0,
    };
  }
  const validLogs = logs.filter((l) => typeof l.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.date));
  if (!validLogs.length) {
    return {
      earliestDate: '',
      latestDate: '',
      latestShift: 'Day' as const,
      nextContinuationDate: todayIso,
      totalLogs: logs.length,
    };
  }
  const datesAsc = validLogs.map((l) => l.date).sort();
  const earliestDate = datesAsc[0];
  const latestDate = datesAsc[datesAsc.length - 1];
  const latestCandidates = validLogs
    .filter((l) => l.date === latestDate)
    .sort((a, b) => {
      const rank = (s: string) => (s === 'Night' ? 1 : 0);
      return rank(b.shift) - rank(a.shift) || (b.createdAt || 0) - (a.createdAt || 0);
    });
  const latestLog = latestCandidates[0];
  let nextContinuationDate = todayIso;
  const dt = new Date(`${latestDate}T00:00:00Z`);
  if (!Number.isNaN(dt.getTime())) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    nextContinuationDate = dt.toISOString().slice(0, 10);
  }
  return {
    earliestDate,
    latestDate,
    latestShift: latestLog?.shift || 'Day',
    nextContinuationDate,
    totalLogs: logs.length,
  };
}

export async function syncQCLogToFirebase(rawItem: QCInspectionRecord): Promise<boolean> {
  const item = normalizeQcInspectionRecord(rawItem);
  item.synced = false;
  const preCurrent = getLocalQCLogs();
  const preIdx = preCurrent.findIndex((l) => l.id === item.id);
  if (preIdx >= 0) preCurrent[preIdx] = { ...item, synced: false };
  else preCurrent.unshift({ ...item, synced: false });
  saveLocalQCLogs(preCurrent);
  notifyCloudSyncBus('attendance');

  const rawId = item.id || `QC-${Date.now()}`;
  const docId = isValidFirestoreDocId(rawId) ? rawId : `QC-${Date.now()}`;
  try {
    await setDocOnlineWithAutoHeal(
      'qc_inspections',
      docId,
      deepSanitizeForFirestore({ ...item, id: docId, synced: true })
    );
    clearFirestorePathBlockedByRules('qc_inspections');
    item.synced = true;
    const current = getLocalQCLogs();
    const idx = current.findIndex((l) => l.id === item.id);
    if (idx >= 0) current[idx].synced = true;
    saveLocalQCLogs(current);
    notifyCloudSyncBus('attendance');
    return true;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules('qc_inspections');
    }
    return false;
  }
}

export async function syncQCLogsBatchToFirebase(
  rawItems: QCInspectionRecord[]
): Promise<{ saved: number; cloudSynced: number }> {
  if (!rawItems.length) return { saved: 0, cloudSynced: 0 };
  const prepared = rawItems.map((raw, idx) => {
    const norm = normalizeQcInspectionRecord(raw);
    const rawId = norm.id || `QC-${Date.now()}-${idx}`;
    const docId = isValidFirestoreDocId(rawId) ? rawId : `QC-${Date.now()}-${idx}`;
    return { ...norm, id: docId, synced: false };
  });

  const existing = getLocalQCLogs();
  const byId = new Map<string, QCInspectionRecord>();
  existing.forEach((l) => byId.set(l.id, l));
  prepared.forEach((p) => byId.set(p.id, p));
  const mergedLocal = Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  saveLocalQCLogs(mergedLocal);
  notifyCloudSyncBus('attendance');

  try {
    await ensureFirebaseAuth();
  } catch {}

  let cloudSynced = 0;
  const syncedIds = new Set<string>();
  const CHUNK = 10;
  for (let i = 0; i < prepared.length; i += CHUNK) {
    if (isFirestorePathBlockedByRules('qc_inspections')) break;
    const chunk = prepared.slice(i, i + CHUNK);
    await Promise.all(
      chunk.map(async (item) => {
        try {
          await setDocOnlineWithAutoHeal(
            'qc_inspections',
            item.id,
            deepSanitizeForFirestore({ ...item, synced: true })
          );
          clearFirestorePathBlockedByRules('qc_inspections');
          syncedIds.add(item.id);
          cloudSynced++;
        } catch (err: any) {
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules('qc_inspections');
          }
        }
      })
    );
  }

  if (syncedIds.size > 0) {
    const current = getLocalQCLogs().map((l) =>
      syncedIds.has(l.id) ? { ...l, synced: true } : l
    );
    saveLocalQCLogs(current);
    notifyCloudSyncBus('attendance');
  }

  return { saved: prepared.length, cloudSynced };
}

export async function deleteQCLogFromFirebase(_id: string) {}
