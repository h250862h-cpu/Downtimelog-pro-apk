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
import { QualityTrialReport, normalizeMachineName } from '../types';
import {
  coerceSafeDateYmd,
  coerceSafeNumber,
  coerceSafeString,
  saveFileBlob,
  ymd,
} from './downtimeCalc';

const TRIAL_STORAGE_KEY = 'lgplast_quality_trials_v1';
const TRIAL_PENDING_KEY = 'lgplast_quality_trials_pending_v1';
const TRIAL_COLLECTION = 'quality_trial_reports';

function sanitizeForFirestore<T extends Record<string, any>>(obj: T): T {
  return deepSanitizeForFirestore(obj);
}

export function normalizeQualityTrial(
  raw: unknown,
  fallbackId?: string
): QualityTrialReport | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const id = coerceSafeString(r.id || fallbackId, '').trim();
  if (!id) return null;

  const shiftStr = coerceSafeString(r.shift, 'Day').toLowerCase();
  const verdict = coerceSafeString(r.overallVerdict, '');
  const safeVerdict: QualityTrialReport['overallVerdict'] =
    verdict === 'APPROVED_FOR_PRODUCTION' ||
    verdict === 'CONDITIONAL_RELEASE' ||
    verdict === 'REJECTED_HOLD'
      ? verdict
      : '';

  const rawStandards = Array.isArray(r.applicableStandards) ? r.applicableStandards : [];
  const rawFormulation = Array.isArray(r.formulationRows) ? r.formulationRows : [];
  const rawTests = Array.isArray(r.qcTests) ? r.qcTests : [];

  return {
    ...(r as QualityTrialReport),
    id,
    trialNo: coerceSafeString(r.trialNo, id),
    qmsDocCode: coerceSafeString(r.qmsDocCode, 'QMS-LG-TRL-04'),
    date: coerceSafeDateYmd(r.date, ''),
    shift: shiftStr.startsWith('n') ? 'Night' : 'Day',
    product: coerceSafeString(r.product, ''),
    productFamily: coerceSafeString(r.productFamily, ''),
    machine: normalizeMachineName(coerceSafeString(r.machine, '')),
    trialCategory: coerceSafeString(r.trialCategory, 'Additive / Formula Change') as QualityTrialReport['trialCategory'],
    applicableStandards: rawStandards.map((s: unknown) => coerceSafeString(s, '').trim()).filter(Boolean),
    objectiveSummary: coerceSafeString(r.objectiveSummary, ''),
    formulationRows: rawFormulation
      .filter((row: unknown): row is Record<string, any> => Boolean(row && typeof row === 'object' && !Array.isArray(row)))
      .map((row) => ({
        ingredientName: coerceSafeString(row.ingredientName, ''),
        role: coerceSafeString(row.role, 'Other') as any,
        ratioOrPhr: coerceSafeString(row.ratioOrPhr, ''),
        batchQtyKg: row.batchQtyKg != null ? coerceSafeString(row.batchQtyKg, '') : undefined,
        supplierOrLot: row.supplierOrLot != null ? coerceSafeString(row.supplierOrLot, '') : undefined,
      })),
    qcTests: rawTests
      .filter((q: unknown): q is Record<string, any> => Boolean(q && typeof q === 'object' && !Array.isArray(q)))
      .map((q, idx) => {
        const v = coerceSafeString(q.verdict, '');
        return {
          id: coerceSafeString(q.id, `${id}-q-${idx}`),
          testName: coerceSafeString(q.testName, ''),
          standardRef: coerceSafeString(q.standardRef, ''),
          method: coerceSafeString(q.method, ''),
          unit: coerceSafeString(q.unit, ''),
          specRequirement: coerceSafeString(q.specRequirement, ''),
          actualResult: coerceSafeString(q.actualResult, ''),
          verdict: v === 'PASS' || v === 'FAIL' ? v : '',
          remarks: q.remarks != null ? coerceSafeString(q.remarks, '') : undefined,
        };
      }),
    overallVerdict: safeVerdict,
    recommendations: coerceSafeString(r.recommendations, ''),
    conductedByName: coerceSafeString(r.conductedByName, ''),
    conductedByEmail: coerceSafeString(r.conductedByEmail, ''),
    conductorSignature: coerceSafeString(r.conductorSignature, ''),
    conductedAt: coerceSafeString(r.conductedAt, ''),
    status: r.status === 'COMPLETED' ? 'COMPLETED' : 'DRAFT',
    upd: coerceSafeNumber(r.upd, 1),
    sy: r.sy !== undefined ? coerceSafeNumber(r.sy, 0) : undefined,
  };
}

function readLocalTrials(): QualityTrialReport[] {
  try {
    const raw = localStorage.getItem(TRIAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => normalizeQualityTrial(x))
      .filter((x): x is QualityTrialReport => Boolean(x));
  } catch {
    return [];
  }
}

function saveLocalTrials(items: QualityTrialReport[]) {
  try {
    localStorage.setItem(TRIAL_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

function getPendingIds(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(TRIAL_PENDING_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && Boolean(x)) : [];
  } catch {
    return [];
  }
}

function addPendingId(id: string) {
  const q = getPendingIds();
  if (!q.includes(id)) {
    try {
      localStorage.setItem(TRIAL_PENDING_KEY, JSON.stringify([...q, id]));
    } catch {}
  }
}

function removePendingId(id: string) {
  const q = getPendingIds().filter((x) => x !== id);
  try {
    localStorage.setItem(TRIAL_PENDING_KEY, JSON.stringify(q));
  } catch {}
}

export function repairPendingQualityTrialQueues(): number {
  try {
    const raw = localStorage.getItem(TRIAL_PENDING_KEY);
    if (!raw) return 0;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue)) {
      localStorage.removeItem(TRIAL_PENDING_KEY);
      return 0;
    }
    const local = readLocalTrials() as Array<QualityTrialReport & { sy?: number }>;
    const byId = new Map(local.map((t) => [t.id, t]));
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
      localStorage.setItem(TRIAL_PENDING_KEY, JSON.stringify(cleaned));
    }
    return cleaned.length;
  } catch {
    return 0;
  }
}

function clearSyncedTrialsFromQueue(local: QualityTrialReport[], remote: QualityTrialReport[]) {
  const pending = getPendingIds();
  if (!pending.length) return;
  const localMap = new Map(local.map((t) => [t.id, t]));
  const remoteMap = new Map(remote.map((t) => [t.id, t]));
  pending.forEach((id) => {
    const r = remoteMap.get(id);
    const l = localMap.get(id);
    if (r && (!l || (r.upd || 0) >= (l.upd || 0))) {
      removePendingId(id);
    }
  });
}

function mergeTrials(
  local: QualityTrialReport[],
  remote: QualityTrialReport[]
): QualityTrialReport[] {
  const map: Record<string, QualityTrialReport> = {};
  (Array.isArray(local) ? local : []).forEach((t) => {
    if (t && typeof t === 'object' && t.id) map[t.id] = t;
  });
  (Array.isArray(remote) ? remote : []).forEach((t) => {
    if (!t || typeof t !== 'object' || !t.id) return;
    const ex = map[t.id];
    if (!ex || (t.upd || 0) >= (ex.upd || 0)) {
      map[t.id] = t;
    }
  });
  return Object.values(map).sort((a, b) => (b.upd || 0) - (a.upd || 0));
}

export function getLocalQualityTrials(): QualityTrialReport[] {
  return readLocalTrials();
}

function queueMissingTrialsFromRemote(
  merged: QualityTrialReport[],
  remote: QualityTrialReport[]
): QualityTrialReport[] {
  const remoteMap = new Map(remote.map((r) => [r.id, r]));
  let mutated = false;
  const next = merged.map((t) => {
    if (!t?.id) return t;
    const r = remoteMap.get(t.id);
    if (!r || (t.upd || 0) > (r.upd || 0)) {
      addPendingId(t.id);
      if (t.sy !== 0) {
        mutated = true;
        return { ...t, sy: 0 };
      }
    }
    return t;
  });
  return mutated ? next : merged;
}

export async function saveQualityTrialToFirebase(
  trial: QualityTrialReport,
  options?: { preserveUpd?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const existingTrials = readLocalTrials();
  const prevTrial = existingTrials.find((t) => t.id === trial.id);
  const updated = normalizeQualityTrial({
    ...trial,
    machine: normalizeMachineName(trial.machine),
    upd: options?.preserveUpd && trial.upd ? trial.upd : getSafeMonotonicUpd(prevTrial?.upd),
    sy: 0,
  }) as QualityTrialReport;

  const mergedLocal = mergeTrials(existingTrials, [updated]);
  saveLocalTrials(mergedLocal);
  addPendingId(updated.id);
  notifyCloudSyncBus('quality_trials');

  if (!isValidFirestoreDocId(updated.id)) {
    removePendingId(updated.id);
    return { ok: false, error: 'Invalid quality trial document ID' };
  }

  try {
    const syncTs = Math.max(Date.now(), updated.upd || 0);
    const payload = sanitizeForFirestore({ ...updated, sy: syncTs });
    await setDocOnlineWithAutoHeal(TRIAL_COLLECTION, updated.id, payload);
    clearFirestorePathBlockedByRules(TRIAL_COLLECTION);
    removePendingId(updated.id);
    const latest = readLocalTrials().map((t) =>
      t.id === updated.id ? ({ ...t, sy: syncTs } as QualityTrialReport) : t
    );
    saveLocalTrials(latest);
    notifyCloudSyncBus('quality_trials');
    return { ok: true };
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(TRIAL_COLLECTION);
      addPendingId(updated.id);
    } else if (isNonRetryableFirestoreError(err)) {
      removePendingId(updated.id);
    } else {
      addPendingId(updated.id);
    }
    return { ok: false, error: err?.message || 'Saved locally (offline)' };
  }
}

export function getQualityTrialsPendingBreakdown(): { active: number; ruleBlocked: number } {
  const len = getPendingIds().length;
  return isFirestorePathBlockedByRules(TRIAL_COLLECTION)
    ? { active: 0, ruleBlocked: len }
    : { active: len, ruleBlocked: 0 };
}

export function getPendingQualityTrialsCount(): number {
  return getQualityTrialsPendingBreakdown().active;
}

export async function flushPendingQualityTrials(): Promise<number> {
  repairPendingQualityTrialQueues();
  const ids = getPendingIds();
  if (!ids.length) return 0;
  if (!(await canAccessFirestorePath(TRIAL_COLLECTION, false))) return 0;
  const local = readLocalTrials();
  let flushed = 0;
  for (const id of ids) {
    if (isFirestorePathBlockedByRules(TRIAL_COLLECTION)) break;
    const found = local.find((t) => t.id === id);
    if (found) {
      const r = await saveQualityTrialToFirebase(found, { preserveUpd: true });
      if (r.ok) flushed++;
    } else {
      removePendingId(id);
    }
  }
  return flushed;
}

export async function pollQualityTrials(): Promise<QualityTrialReport[]> {
  try {
    await ensureFirebaseAuth();
    if (!(await canAccessFirestorePath(TRIAL_COLLECTION, false))) {
      return readLocalTrials();
    }
    const snap = await getCollectionDocsServerFirst(collection(db, TRIAL_COLLECTION));
    clearFirestorePathBlockedByRules(TRIAL_COLLECTION);
    const remote: QualityTrialReport[] = [];
    snap.forEach((d) => {
      const raw = d.data() as QualityTrialReport & { sy?: number };
      const norm = normalizeQualityTrial({ ...raw, id: d.id, sy: raw?.sy || raw?.upd || 1 }, d.id);
      if (norm) remote.push(norm);
    });
    const local = readLocalTrials();
    const merged = queueMissingTrialsFromRemote(mergeTrials(local, remote), remote);
    saveLocalTrials(merged);
    clearSyncedTrialsFromQueue(local, remote);
    return merged;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(TRIAL_COLLECTION);
    }
    return readLocalTrials();
  }
}

export function subscribeQualityTrials(
  onUpdate: (trials: QualityTrialReport[]) => void
) {
  onUpdate(readLocalTrials());
  let unsub = () => {};
  let listenerActive = false;
  let attaching = false;
  let cancelled = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRetry = () => {
    if (cancelled || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!cancelled) attach();
    }, 3000);
  };

  const unsubBus = subscribeCloudSyncBus((topic) => {
    if (!cancelled && (topic === 'quality_trials' || topic === 'all')) {
      onUpdate(readLocalTrials());
    }
  });

  const attach = async () => {
    if (cancelled || listenerActive || attaching) return;
    attaching = true;
    try {
      await ensureFirebaseAuth();
      if (cancelled) return;
      if (!(await canAccessFirestorePath(TRIAL_COLLECTION, false))) {
        scheduleRetry();
        return;
      }
      if (cancelled || listenerActive) return;
      listenerActive = true;
      unsub = onSnapshot(
        collection(db, TRIAL_COLLECTION),
        { includeMetadataChanges: true },
        (snap) => {
          clearFirestorePathBlockedByRules(TRIAL_COLLECTION);
          const remote: QualityTrialReport[] = [];
          snap.forEach((d) => {
            const raw = d.data() as QualityTrialReport & { sy?: number };
            const norm = normalizeQualityTrial({ ...raw, id: d.id, sy: raw?.sy || raw?.upd || 1 }, d.id);
            if (norm) remote.push(norm);
          });
          const local = readLocalTrials();
          const mergedRaw = mergeTrials(local, remote);
          const merged = !snap.metadata.fromCache
            ? queueMissingTrialsFromRemote(mergedRaw, remote)
            : mergedRaw;
          saveLocalTrials(merged);
          clearSyncedTrialsFromQueue(local, remote);
          onUpdate(merged);
          if (!snap.metadata.fromCache) {
            notifyFirestoreServerAlive();
            flushPendingQualityTrials().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          unsub = () => {};
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(TRIAL_COLLECTION);
          }
          scheduleRetry();
        }
      );
    } catch {
      listenerActive = false;
      scheduleRetry();
    } finally {
      attaching = false;
    }
  };

  attach();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingQualityTrials().catch(() => {});
    if (!listenerActive) {
      attach();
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
    unsub();
  };
}

/**
 * Admin-Only Excel Export of All Quality Trial Reports (Register + Full Test Results Matrix)
 */
export function buildQualityTrialsWorkbook(
  trials: QualityTrialReport[]
): { wb: XLSX.WorkBook; filename: string } {
  const safeTrials = (Array.isArray(trials) ? trials : [])
    .map((t) => normalizeQualityTrial(t))
    .filter((t): t is QualityTrialReport => Boolean(t));
  const sorted = [...safeTrials].sort((a, b) =>
    `${coerceSafeDateYmd(b.date, '')}${coerceSafeString(b.conductedAt, '')}`.localeCompare(
      `${coerceSafeDateYmd(a.date, '')}${coerceSafeString(a.conductedAt, '')}`
    )
  );

  const registerRows = sorted.map((t) => {
    const qcTests = t.qcTests || [];
    const standards = t.applicableStandards || [];
    const passCount = qcTests.filter((q) => q.verdict === 'PASS').length;
    const failCount = qcTests.filter((q) => q.verdict === 'FAIL').length;
    return {
      'Trial No.': t.trialNo,
      'QMS Doc Code': t.qmsDocCode,
      Date: t.date,
      Shift: t.shift,
      Product: t.product,
      'Product Family': t.productFamily,
      Machine: normalizeMachineName(t.machine),
      'Trial Category': t.trialCategory,
      Standards: standards.join(', '),
      'Scrap Ratio %': t.scrapRatioPct || '—',
      'Additive / Colourant': t.additiveDetails || '—',
      'New Material / Supplier': t.newMaterialSource || '—',
      'Tests Passed': `${passCount}/${qcTests.length}`,
      'Tests Failed': failCount,
      'Overall QA Decision': (t.overallVerdict || 'DRAFT').replace(/_/g, ' '),
      'Conducted By': t.conductedByName,
      'Signed By Conductor': t.conductorSignature ? 'YES' : 'No',
      'HOD Reviewer': t.reviewedByHodName || '—',
      Status: t.status,
      Recommendations: t.recommendations || '',
    };
  });

  const testDetailRows = sorted.flatMap((t) =>
    (t.qcTests || []).map((q) => ({
      'Trial No.': t.trialNo,
      Date: t.date,
      Product: t.product,
      'Trial Category': t.trialCategory,
      'Quality Test': q.testName,
      'Standard (ISO/QMS/ASTM/SAZ)': q.standardRef,
      Method: q.method,
      Unit: q.unit,
      'Specification Limit': q.specRequirement,
      'Actual Measured Result': q.actualResult,
      Verdict: q.verdict || 'PENDING',
      Remarks: q.remarks || '',
    }))
  );

  const wb = XLSX.utils.book_new();
  const wsReg = XLSX.utils.aoa_to_sheet([
    ['LG PLAST — Affordable / Durable / Complete'],
    ['QUALITY TRIALS & R&D FORMULATION REGISTER (ISO / QMS / ASTM / SAZ)'],
    [`Generated: ${new Date().toLocaleString()}`],
    [],
  ]);
  XLSX.utils.sheet_add_json(
    wsReg,
    registerRows.length > 0 ? registerRows : [{ Notice: 'No quality trials recorded yet.' }],
    { origin: 'A5' }
  );
  XLSX.utils.book_append_sheet(wb, wsReg, 'Quality Trials Register');

  const wsTests = XLSX.utils.aoa_to_sheet([
    ['LG PLAST — Affordable / Durable / Complete'],
    ['QUALITY TRIAL LABORATORY TEST RESULTS MATRIX'],
    [`Generated: ${new Date().toLocaleString()}`],
    [],
  ]);
  XLSX.utils.sheet_add_json(
    wsTests,
    testDetailRows.length > 0 ? testDetailRows : [{ Notice: 'No test rows recorded yet.' }],
    { origin: 'A5' }
  );
  XLSX.utils.book_append_sheet(wb, wsTests, 'QC Test Results Matrix');

  return {
    wb,
    filename: `LGPLAST_QMS_Quality_Trials_Register_${ymd(new Date())}.xlsx`,
  };
}

export async function exportQualityTrialsExcel(
  trials: QualityTrialReport[],
  isAdmin: boolean
): Promise<void> {
  if (!isAdmin) return;
  const { wb, filename } = buildQualityTrialsWorkbook(trials);
  const wbout = await XLSX.writeAsync(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveFileBlob(filename, blob);
}

