import { collection, doc, onSnapshot } from 'firebase/firestore';
import * as XLSX from '../utils/xlsxCompat';
import {
  DIESEL_CSV_SEED_VERSION,
  SEEDED_DIESEL_GRNS,
  SEEDED_DIESEL_REQUESTS,
} from '../data/dieselCsvSeed';
import {
  auth,
  canAccessFirestorePath,
  clearFirestorePathBlockedByRules,
  db,
  deepSanitizeForFirestore,
  ensureActiveStaffCloudClaim,
  ensureFirebaseAuth,
  getCollectionDocsServerFirst,
  getDocServerFirst,
  isFirestorePathBlockedByRules,
  isNonRetryableFirestoreError,
  isPermissionDeniedError,
  markFirestorePathBlockedByRules,
  notifyCloudSyncBus,
  notifyFirestoreServerAlive,
  setDocOnlineWithAutoHeal,
  subscribeCloudSyncBus,
} from '../firebase';
import {
  DieselFuelRequest,
  DieselGrnRecord,
  DieselTankConfig,
} from '../types';
import { generateFuelGrnPdf, generateFuelRequestApprovalPdf } from './dieselPdf';
import { r2, saveFileBlob } from './downtimeCalc';

const TANK_KEY = 'lgplast_diesel_tank_v1';
const TANK_PENDING_KEY = 'lgplast_diesel_tank_pending_v1';
const TANK_COLLECTION = 'diesel_tank_config';

const REQ_KEY = 'lgplast_diesel_requests_v1';
const REQ_PENDING_KEY = 'lgplast_diesel_requests_pending_v1';
const REQ_COLLECTION = 'diesel_fuel_requests';

const GRN_KEY = 'lgplast_diesel_grns_v1';
const GRN_PENDING_KEY = 'lgplast_diesel_grns_pending_v1';
const GRN_COLLECTION = 'diesel_grn_records';

function normalizeDieselString(val: unknown, fallback: string = ''): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : fallback;
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (val && typeof val === 'object') {
    const obj = val as Record<string, any>;
    if (typeof obj.toDate === 'function') {
      try {
        const d = obj.toDate();
        if (d instanceof Date && !Number.isNaN(d.getTime())) return d.toISOString();
      } catch {}
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const d = new Date(obj.seconds * 1000);
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
  }
  return fallback;
}

function normalizeDieselDateYmd(val: unknown, fallback: string = ''): string {
  const s = normalizeDieselString(val, fallback).trim();
  if (!s) return fallback;
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/);
  return isoMatch ? isoMatch[1] : s;
}

function normalizeDieselNumber(val: unknown, fallback: number): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function normalizeDieselOptionalNumber(val: unknown): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function normalizeDieselShift(val: unknown): 'Day' | 'Night' {
  return normalizeDieselString(val, 'Day').trim().toLowerCase() === 'night' ? 'Night' : 'Day';
}

function normalizeDieselStatus(val: unknown): DieselFuelRequest['status'] {
  const s = normalizeDieselString(val, 'PENDING_HOD').trim().toUpperCase();
  if (s === 'APPROVED_FOR_DISPENSE' || s === 'DISPENSED' || s === 'REJECTED' || s === 'PENDING_HOD') {
    return s;
  }
  return 'PENDING_HOD';
}

export function normalizeDieselTank(raw: unknown): DieselTankConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_TANK_CONFIG;
  const src = raw as Record<string, any>;
  return {
    id: 'main_bowser',
    tankName: normalizeDieselString(src.tankName, DEFAULT_TANK_CONFIG.tankName) || DEFAULT_TANK_CONFIG.tankName,
    capacityLitres: Math.max(1, normalizeDieselNumber(src.capacityLitres, DEFAULT_TANK_CONFIG.capacityLitres)),
    currentLevelLitres: normalizeDieselNumber(src.currentLevelLitres, DEFAULT_TANK_CONFIG.currentLevelLitres),
    currentMeterReading: Math.max(0, normalizeDieselNumber(src.currentMeterReading, DEFAULT_TANK_CONFIG.currentMeterReading)),
    totalReceivedLitres: normalizeDieselNumber(src.totalReceivedLitres, DEFAULT_TANK_CONFIG.totalReceivedLitres),
    totalIssuedLitres: normalizeDieselNumber(src.totalIssuedLitres, DEFAULT_TANK_CONFIG.totalIssuedLitres),
    lastUpdatedAt: normalizeDieselString(src.lastUpdatedAt, DEFAULT_TANK_CONFIG.lastUpdatedAt),
    lastUpdatedBy: normalizeDieselString(src.lastUpdatedBy, DEFAULT_TANK_CONFIG.lastUpdatedBy),
    upd: normalizeDieselNumber(src.upd, 1),
    sy: normalizeDieselOptionalNumber(src.sy),
  };
}

export function normalizeDieselRequest(raw: unknown, fallbackId?: string): DieselFuelRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, any>;
  const id = normalizeDieselString(src.id || fallbackId, '').trim();
  if (!id) return null;
  const status = normalizeDieselStatus(src.status);
  const upd = normalizeDieselOptionalNumber(src.upd);
  const sy = normalizeDieselOptionalNumber(src.sy);
  const reqDate = normalizeDieselDateYmd(src.date, '');
  const purposeStr = normalizeDieselString(src.purpose, '').trim();
  const hodApprovedByStr = normalizeDieselString(src.hodApprovedBy, '').trim();
  const hodNotesStr = normalizeDieselString(src.hodNotes, '').trim();
  const hodSigStr = normalizeDieselString(src.hodSignature, '');
  const driverReqSigStr = normalizeDieselString(src.driverRequestSignature, '');
  const driverDispSigStr = normalizeDieselString(src.driverDispenseSignature, '');
  const pdfGeneratedAtStr = normalizeDieselString(src.pdfGeneratedAt, '').trim();
  const hodApprovedAtStr = normalizeDieselString(src.hodApprovedAt, '').trim();
  const dispensedAtStr = normalizeDieselString(src.dispensedAt, '').trim();
  const dateReceivedStr = normalizeDieselDateYmd(src.dateReceived, '');
  const tankEffectStr = normalizeDieselString(src.tankEffect, '');

  return {
    id,
    requestNo: normalizeDieselString(src.requestNo, id) || id,
    date: reqDate,
    dateReceived: dateReceivedStr || undefined,
    shift: normalizeDieselShift(src.shift),
    vehicleOrForklift: normalizeDieselString(src.vehicleOrForklift, 'Forklift'),
    driverName: normalizeDieselString(src.driverName, 'Driver'),
    driverEmail: normalizeDieselString(src.driverEmail, ''),
    requestedLitres: normalizeDieselNumber(src.requestedLitres, 0),
    purpose: purposeStr || undefined,
    tankEffect: tankEffectStr === 'ADDING' || tankEffectStr === 'REMOVING' ? tankEffectStr : undefined,
    driverRequestSignature: driverReqSigStr,
    requestedAt: normalizeDieselString(src.requestedAt, reqDate || new Date().toISOString()),
    status,
    hodApprovedBy: hodApprovedByStr || undefined,
    hodApprovedLitres: normalizeDieselOptionalNumber(src.hodApprovedLitres),
    hodNotes: hodNotesStr || undefined,
    hodSignature: hodSigStr || undefined,
    hodApprovedAt: hodApprovedAtStr || undefined,
    pdfGeneratedOnce: Boolean(src.pdfGeneratedOnce),
    pdfGeneratedAt: pdfGeneratedAtStr || undefined,
    pdfUnlockedDispense: Boolean(src.pdfUnlockedDispense),
    firstMeterReading: normalizeDieselOptionalNumber(src.firstMeterReading),
    secondMeterReading: normalizeDieselOptionalNumber(src.secondMeterReading),
    actualLitresTaken: normalizeDieselOptionalNumber(src.actualLitresTaken),
    qntySigned: normalizeDieselOptionalNumber(src.qntySigned),
    driverDispenseSignature: driverDispSigStr || undefined,
    dispensedAt: dispensedAtStr || undefined,
    tankLevelBefore: normalizeDieselOptionalNumber(src.tankLevelBefore),
    tankLevelAfter: normalizeDieselOptionalNumber(src.tankLevelAfter),
    isHistoricalCsv: Boolean(src.isHistoricalCsv),
    upd,
    ...(sy !== undefined ? { sy } : {}),
  } as DieselFuelRequest;
}

export function normalizeDieselGrn(raw: unknown, fallbackId?: string): DieselGrnRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, any>;
  const id = normalizeDieselString(src.id || fallbackId, '').trim();
  if (!id) return null;
  const grnDate = normalizeDieselDateYmd(src.date, '');
  const dateReqStr = normalizeDieselDateYmd(src.dateRequested, '');
  const deliveryNoteStr = normalizeDieselString(src.deliveryNoteNo, '').trim();
  const purposeStr = normalizeDieselString(src.purpose, '').trim();
  const notesStr = normalizeDieselString(src.notes, '').trim();
  const hodVerifiedStr = normalizeDieselString(src.hodVerifiedBy, '').trim();
  const upd = normalizeDieselOptionalNumber(src.upd);
  const sy = normalizeDieselOptionalNumber(src.sy);

  return {
    id,
    grnNo: normalizeDieselString(src.grnNo, id) || id,
    date: grnDate,
    dateRequested: dateReqStr || undefined,
    shift: normalizeDieselShift(src.shift),
    supplierName: normalizeDieselString(src.supplierName, 'Supplier'),
    deliveryNoteNo: deliveryNoteStr || undefined,
    purpose: purposeStr || undefined,
    tankEffect: 'ADDING',
    requestedLitres: normalizeDieselOptionalNumber(src.requestedLitres),
    receiverName: normalizeDieselString(src.receiverName, 'Receiver'),
    receiverEmail: normalizeDieselString(src.receiverEmail, ''),
    firstMeterReading: normalizeDieselNumber(src.firstMeterReading, 0),
    secondMeterReading: normalizeDieselNumber(src.secondMeterReading, 0),
    litresAdded: normalizeDieselNumber(src.litresAdded, 0),
    unitPrice: normalizeDieselOptionalNumber(src.unitPrice),
    totalCost: normalizeDieselOptionalNumber(src.totalCost),
    notes: notesStr || undefined,
    supplierSignature: normalizeDieselString(src.supplierSignature, ''),
    receiverSignature: normalizeDieselString(src.receiverSignature, ''),
    hodVerifiedBy: hodVerifiedStr || undefined,
    tankLevelBefore: normalizeDieselNumber(src.tankLevelBefore, 0),
    tankLevelAfter: normalizeDieselNumber(src.tankLevelAfter, 0),
    createdAt: normalizeDieselString(src.createdAt, grnDate || new Date().toISOString()),
    isHistoricalCsv: Boolean(src.isHistoricalCsv),
    upd,
    ...(sy !== undefined ? { sy } : {}),
  } as DieselGrnRecord;
}

export function recomputeDieselTankFromLedger(
  baseTank: DieselTankConfig,
  requests: DieselFuelRequest[],
  grns: DieselGrnRecord[],
  updatedByLabel?: string
): DieselTankConfig {
  const safeBase = normalizeDieselTank(baseTank);
  const safeReqs = Array.isArray(requests) ? requests.filter(Boolean) : [];
  const safeGrns = Array.isArray(grns) ? grns.filter(Boolean) : [];

  const totalReceivedLitres = r2(
    safeGrns.reduce((s, g) => s + (Number(g.litresAdded) || 0), 0)
  );
  const totalIssuedLitres = r2(
    safeReqs
      .filter((r) => r.status === 'DISPENSED')
      .reduce((s, r) => s + (Number(r.actualLitresTaken) || 0), 0)
  );
  const currentLevelLitres = r2(totalReceivedLitres - totalIssuedLitres);

  let highestMeter = Number(safeBase.currentMeterReading) || 0;
  // Bowser meter reading ONLY advances when dispensing/taking fuel FROM the tank, never when adding bulk fuel into the tank.
  safeReqs.forEach((r) => {
    const second = Number(r.secondMeterReading);
    if (Number.isFinite(second) && second > highestMeter) {
      highestMeter = second;
    }
  });

  return {
    ...safeBase,
    id: 'main_bowser',
    tankName: safeBase.tankName || DEFAULT_TANK_CONFIG.tankName,
    capacityLitres: Number(safeBase.capacityLitres) || DEFAULT_TANK_CONFIG.capacityLitres,
    totalReceivedLitres,
    totalIssuedLitres,
    currentLevelLitres,
    currentMeterReading: highestMeter,
    lastUpdatedBy: updatedByLabel || safeBase.lastUpdatedBy || 'Ledger Sync',
  };
}

export const DEFAULT_TANK_CONFIG: DieselTankConfig = {
  id: 'main_bowser',
  tankName: 'Main Factory Diesel Bowser Tank',
  capacityLitres: 10000,
  currentLevelLitres: -472,
  currentMeterReading: 170913,
  totalReceivedLitres: 5013,
  totalIssuedLitres: 5485,
  lastUpdatedAt: new Date().toISOString(),
  lastUpdatedBy: 'DIESEL REPORTS CSV (+5,013 L - 5,485 L = -472 L)',
  upd: 1,
};

let dieselCsvSeedChecked = false;
function ensureDieselCsvSeeded() {
  if (dieselCsvSeedChecked) return;
  dieselCsvSeedChecked = true;
  try {
    const alreadySeeded = localStorage.getItem(DIESEL_CSV_SEED_VERSION) === '1';
    const existingReqs = readLocalList<DieselFuelRequest>(REQ_KEY)
      .map((x) => normalizeDieselRequest(x))
      .filter((x): x is DieselFuelRequest => Boolean(x));
    const existingGrns = readLocalList<DieselGrnRecord>(GRN_KEY)
      .map((x) => normalizeDieselGrn(x))
      .filter((x): x is DieselGrnRecord => Boolean(x));

    if (!alreadySeeded || existingReqs.length === 0 || existingGrns.length === 0) {
      const mergedReqs = mergeById(SEEDED_DIESEL_REQUESTS, existingReqs);
      const mergedGrns = mergeById(SEEDED_DIESEL_GRNS, existingGrns);
      writeLocalList(REQ_KEY, mergedReqs);
      writeLocalList(GRN_KEY, mergedGrns);

      let baseTank = DEFAULT_TANK_CONFIG;
      try {
        const rawTank = localStorage.getItem(TANK_KEY);
        if (rawTank) {
          const parsed = normalizeDieselTank(JSON.parse(rawTank));
          if (parsed && parsed.id === 'main_bowser') {
            baseTank = parsed;
          }
        }
      } catch {}

      const recomputed = recomputeDieselTankFromLedger(
        {
          ...baseTank,
          currentMeterReading: Math.max(170913, baseTank.currentMeterReading || 0),
          upd: Math.max(baseTank.upd || 1, 1775400001000),
          lastUpdatedAt: baseTank.lastUpdatedAt || '2026-12-03T10:00:00.000Z',
        },
        mergedReqs,
        mergedGrns,
        'DIESEL REPORTS CSV Sync (Positives - Negatives)'
      );
      localStorage.setItem(TANK_KEY, JSON.stringify(recomputed));
      localStorage.removeItem('lgplast_diesel_csv_seed_v1');
      localStorage.setItem(DIESEL_CSV_SEED_VERSION, '1');
    }
  } catch {}
}

function readLocalList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is T => Boolean(x && typeof x === 'object'))
      : [];
  } catch {
    return [];
  }
}

function writeLocalList<T>(key: string, items: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {}
}

function readQueue(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function addToQueue(key: string, id: string) {
  try {
    const q = readQueue(key);
    if (!q.includes(id)) {
      q.push(id);
      localStorage.setItem(key, JSON.stringify(q));
    }
  } catch {}
}

function removeFromQueue(key: string, id: string) {
  try {
    localStorage.setItem(key, JSON.stringify(readQueue(key).filter((x) => x !== id)));
  } catch {}
}

function repairQueueForList<T extends { id: string; upd?: number; sy?: number }>(
  pendingKey: string,
  items: T[]
): number {
  try {
    const raw = localStorage.getItem(pendingKey);
    if (!raw) return 0;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue)) {
      localStorage.removeItem(pendingKey);
      return 0;
    }
    const byId = new Map(items.map((x) => [x.id, x]));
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
      localStorage.setItem(pendingKey, JSON.stringify(cleaned));
    }
    return cleaned.length;
  } catch {
    return 0;
  }
}

function clearSyncedIdsFromQueue<T extends { id: string; upd?: number }>(
  pendingKey: string,
  local: T[],
  remote: T[]
) {
  const pending = readQueue(pendingKey);
  if (!pending.length) return;
  const localMap = new Map(local.map((x) => [x.id, x]));
  const remoteMap = new Map(remote.map((x) => [x.id, x]));
  pending.forEach((id) => {
    const r = remoteMap.get(id);
    const l = localMap.get(id);
    if (r && (!l || (r.upd || 0) >= (l.upd || 0))) {
      removeFromQueue(pendingKey, id);
    }
  });
}

function queueMissingDieselRecords<
  T extends { id: string; upd?: number; sy?: number; isHistoricalCsv?: boolean }
>(pendingKey: string, merged: T[], remote: T[]): T[] {
  const remoteMap = new Map(remote.map((r) => [r.id, r]));
  let mutated = false;
  const next = merged.map((item) => {
    if (!item?.id || item.isHistoricalCsv) return item;
    const r = remoteMap.get(item.id);
    if (!r || (item.upd || 0) > (r.upd || 0)) {
      addToQueue(pendingKey, item.id);
      if (item.sy !== 0) {
        mutated = true;
        return { ...item, sy: 0 };
      }
    }
    return item;
  });
  return mutated ? next : merged;
}

function getSafeMonotonicUpd(existingUpd?: number, list?: Array<{ upd?: number }>): number {
  let maxUpd = existingUpd || 0;
  if (list && list.length > 0) {
    for (let i = 0; i < list.length; i++) {
      const u = Number(list[i]?.upd || 0);
      if (u > maxUpd) maxUpd = u;
    }
  }
  return Math.max(Date.now(), maxUpd + 1);
}

let lastDieselSyncError: string | null = null;
export function getLastDieselSyncError(): string | null {
  return lastDieselSyncError;
}

let dieselAutoRetryTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleDieselBackgroundUpload(isPermissionError: boolean = false) {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (dieselAutoRetryTimer) return;
  dieselAutoRetryTimer = setTimeout(() => {
    dieselAutoRetryTimer = null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (isPermissionError) {
      void syncAllPendingDieselNow();
    } else {
      void flushPendingDieselData();
    }
  }, isPermissionError ? 6000 : 2000);
}

async function writeDieselDocOnlineWithAutoHeal(
  colName: string,
  docId: string,
  payload: Record<string, any>
): Promise<void> {
  const safePayload = deepSanitizeForFirestore(payload);
  try {
    await setDocOnlineWithAutoHeal(colName, docId, safePayload, 15000);
    lastDieselSyncError = null;
  } catch (err: any) {
    if (!isPermissionDeniedError(err) && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        await ensureFirebaseAuth().catch(() => false);
        await setDocOnlineWithAutoHeal(colName, docId, safePayload, 15000);
        lastDieselSyncError = null;
        return;
      } catch (retryErr: any) {
        err = retryErr;
      }
    }
    lastDieselSyncError = isPermissionDeniedError(err)
      ? `Cloud permission denied on ${colName} — publish updated Firestore Rules in Firebase Console or verify account clearance.`
      : err?.message || `Failed syncing ${colName} to cloud`;
    throw err;
  }
}

function mergeById<T extends { id: string; upd?: number }>(local: T[], remote: T[]): T[] {
  const map: Record<string, T> = {};
  local.forEach((x) => {
    if (x?.id) map[x.id] = x;
  });
  remote.forEach((x) => {
    if (!x?.id) return;
    const prev = map[x.id];
    if (!prev || (x.upd || 0) >= (prev.upd || 0)) {
      map[x.id] = x;
    }
  });
  return Object.values(map).sort((a, b) => (b.upd || 0) - (a.upd || 0));
}

// ======================================================
// 1. DIESEL BOWSER TANK CONFIG STORE
// ======================================================
export function getLocalDieselTank(): DieselTankConfig {
  ensureDieselCsvSeeded();
  try {
    const raw = localStorage.getItem(TANK_KEY);
    if (!raw) return DEFAULT_TANK_CONFIG;
    const parsed = normalizeDieselTank(JSON.parse(raw));
    const reqs = readLocalList<DieselFuelRequest>(REQ_KEY)
      .map((x) => normalizeDieselRequest(x))
      .filter((x): x is DieselFuelRequest => Boolean(x));
    const grns = readLocalList<DieselGrnRecord>(GRN_KEY)
      .map((x) => normalizeDieselGrn(x))
      .filter((x): x is DieselGrnRecord => Boolean(x));
    if (reqs.length > 0 || grns.length > 0) {
      return recomputeDieselTankFromLedger(parsed, reqs, grns);
    }
    return parsed;
  } catch {
    return DEFAULT_TANK_CONFIG;
  }
}

export function saveLocalDieselTank(tank: DieselTankConfig) {
  try {
    localStorage.setItem(TANK_KEY, JSON.stringify(normalizeDieselTank(tank)));
  } catch {}
}

export async function saveDieselTankConfig(
  tank: DieselTankConfig
): Promise<{ ok: boolean; error?: string }> {
  const existing = getLocalDieselTank();
  const normTank = normalizeDieselTank(tank);
  const nextUpd = getSafeMonotonicUpd(Math.max(normTank.upd || 0, existing.upd || 0));
  const next: DieselTankConfig = {
    ...normTank,
    id: 'main_bowser',
    upd: nextUpd,
    lastUpdatedAt: new Date().toISOString(),
  };
  saveLocalDieselTank({ ...next, sy: 0 } as DieselTankConfig);
  try {
    localStorage.setItem(TANK_PENDING_KEY, '1');
  } catch {}
  notifyCloudSyncBus('diesel');

  try {
    const syncTs = Math.max(Date.now(), next.upd || 0);
    await writeDieselDocOnlineWithAutoHeal(TANK_COLLECTION, 'main_bowser', {
      ...next,
      sy: syncTs,
    });
    saveLocalDieselTank({ ...next, sy: syncTs } as DieselTankConfig);
    localStorage.removeItem(TANK_PENDING_KEY);
    notifyCloudSyncBus('diesel');
    return { ok: true };
  } catch (err: any) {
    const permErr = isPermissionDeniedError(err);
    if (permErr) {
      markFirestorePathBlockedByRules(TANK_COLLECTION);
    }
    try {
      localStorage.setItem(TANK_PENDING_KEY, '1');
    } catch {}
    scheduleDieselBackgroundUpload(permErr);
    return {
      ok: false,
      error: err?.message || 'Cloud sync interrupted — auto-retrying online upload',
    };
  }
}

export async function pollDieselTank(): Promise<DieselTankConfig> {
  const local = getLocalDieselTank();
  try {
    await ensureFirebaseAuth();
    const snap = await getDocServerFirst(doc(db, TANK_COLLECTION, 'main_bowser'));
    if (snap.exists()) {
      const remote = normalizeDieselTank(snap.data());
      clearFirestorePathBlockedByRules(TANK_COLLECTION);
      lastDieselSyncError = null;
      if ((remote.upd || 0) >= (local.upd || 0)) {
        const reqs = getLocalDieselRequests();
        const grns = getLocalDieselGrns();
        const resolved =
          reqs.length > 0 || grns.length > 0
            ? recomputeDieselTankFromLedger(remote, reqs, grns)
            : remote;
        saveLocalDieselTank(resolved);
        try {
          localStorage.removeItem(TANK_PENDING_KEY);
        } catch {}
        return resolved;
      }
    }
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(TANK_COLLECTION);
      ensureActiveStaffCloudClaim().catch(() => {});
    }
    lastDieselSyncError = err?.message || null;
  }
  return local;
}

export function subscribeDieselTank(onUpdate: (tank: DieselTankConfig) => void) {
  onUpdate(getLocalDieselTank());
  let unsub: () => void = () => {};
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
    if (!cancelled && (topic === 'diesel' || topic === 'all')) {
      onUpdate(getLocalDieselTank());
    }
  });

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth();
      if (cancelled || listenerActive) return;
      listenerActive = true;
      unsub = onSnapshot(
        doc(db, TANK_COLLECTION, 'main_bowser'),
        { includeMetadataChanges: true },
        (snap) => {
          const local = getLocalDieselTank();
          if (snap.exists()) {
            const remote = normalizeDieselTank(snap.data());
            if ((remote.upd || 0) >= (local.upd || 0)) {
              const reqs = getLocalDieselRequests();
              const grns = getLocalDieselGrns();
              const resolved =
                reqs.length > 0 || grns.length > 0
                  ? recomputeDieselTankFromLedger(remote, reqs, grns)
                  : remote;
              saveLocalDieselTank(resolved);
              try {
                localStorage.removeItem(TANK_PENDING_KEY);
              } catch {}
              onUpdate(resolved);
            } else {
              onUpdate(local);
            }
          }
          lastDieselSyncError = null;
          if (!snap.metadata.fromCache) {
            clearFirestorePathBlockedByRules(TANK_COLLECTION);
            notifyFirestoreServerAlive();
            flushPendingDieselData().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(TANK_COLLECTION);
            ensureActiveStaffCloudClaim().catch(() => {});
          }
          lastDieselSyncError = err?.message || 'Diesel tank subscription failed';
          unsub = () => {};
          scheduleRetry();
        }
      );
    } catch (e: any) {
      listenerActive = false;
      lastDieselSyncError = e?.message || 'Diesel tank subscription failed';
      scheduleRetry();
    } finally {
      starting = false;
    }
  };
  start();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingDieselData().catch(() => {});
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
    unsub();
  };
}

// ======================================================
// 2. DIESEL FUEL REQUESTS STORE
// ======================================================
export function getLocalDieselRequests(): DieselFuelRequest[] {
  ensureDieselCsvSeeded();
  return readLocalList<DieselFuelRequest>(REQ_KEY)
    .map((x) => normalizeDieselRequest(x))
    .filter((x): x is DieselFuelRequest => Boolean(x));
}

export async function saveDieselRequest(
  req: DieselFuelRequest,
  options?: { preserveUpd?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const existingReqs = getLocalDieselRequests();
  const normReq = normalizeDieselRequest(req) || req;
  const prevItem = existingReqs.find((x) => x.id === normReq.id);
  const nextUpd =
    options?.preserveUpd && normReq.upd
      ? normReq.upd
      : getSafeMonotonicUpd(prevItem?.upd, existingReqs);
  const updated: DieselFuelRequest = {
    ...normReq,
    upd: nextUpd,
    sy: 0,
  };
  const merged = mergeById(existingReqs, [updated]);
  writeLocalList(REQ_KEY, merged);
  addToQueue(REQ_PENDING_KEY, updated.id);
  notifyCloudSyncBus('diesel');

  try {
    const syncTs = Math.max(Date.now(), updated.upd || 0);
    await writeDieselDocOnlineWithAutoHeal(REQ_COLLECTION, updated.id, {
      ...updated,
      sy: syncTs,
    });
    removeFromQueue(REQ_PENDING_KEY, updated.id);
    const latest = mergeById(getLocalDieselRequests(), [{ ...updated, sy: syncTs } as DieselFuelRequest]);
    writeLocalList(REQ_KEY, latest);
    notifyCloudSyncBus('diesel');
    return { ok: true };
  } catch (err: any) {
    const permErr = isPermissionDeniedError(err);
    if (permErr) {
      markFirestorePathBlockedByRules(REQ_COLLECTION);
    }
    addToQueue(REQ_PENDING_KEY, updated.id);
    scheduleDieselBackgroundUpload(permErr);
    return {
      ok: false,
      error: err?.message || 'Cloud sync interrupted — auto-retrying online upload',
    };
  }
}

export async function pollDieselRequests(): Promise<DieselFuelRequest[]> {
  try {
    await ensureFirebaseAuth();
    const snap = await getCollectionDocsServerFirst(collection(db, REQ_COLLECTION));
    const remote: DieselFuelRequest[] = [];
    snap.forEach((d) => {
      if (!d.exists()) return;
      const raw = d.data() as (DieselFuelRequest & { sy?: number }) | undefined;
      const normalized = normalizeDieselRequest(raw, d.id);
      if (!normalized) return;
      remote.push({ ...normalized, sy: normalized.sy || normalized.upd || 1 });
    });
    const local = getLocalDieselRequests();
    const merged = queueMissingDieselRecords(REQ_PENDING_KEY, mergeById(local, remote), remote);
    writeLocalList(REQ_KEY, merged);
    clearSyncedIdsFromQueue(REQ_PENDING_KEY, local, remote);
    clearFirestorePathBlockedByRules(REQ_COLLECTION);
    lastDieselSyncError = null;
    return merged;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(REQ_COLLECTION);
      ensureActiveStaffCloudClaim().catch(() => {});
    }
    lastDieselSyncError = err?.message || null;
    return getLocalDieselRequests();
  }
}

export function subscribeDieselRequests(onUpdate: (reqs: DieselFuelRequest[]) => void) {
  onUpdate(getLocalDieselRequests());
  let unsub: () => void = () => {};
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
    if (!cancelled && (topic === 'diesel' || topic === 'all')) {
      onUpdate(getLocalDieselRequests());
    }
  });

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth();
      if (cancelled || listenerActive) return;
      listenerActive = true;
      unsub = onSnapshot(
        collection(db, REQ_COLLECTION),
        { includeMetadataChanges: true },
        (snap) => {
          const remote: DieselFuelRequest[] = [];
          snap.forEach((d) => {
            if (!d.exists()) return;
            const raw = d.data() as (DieselFuelRequest & { sy?: number }) | undefined;
            const normalized = normalizeDieselRequest(raw, d.id);
            if (!normalized) return;
            remote.push({ ...normalized, sy: normalized.sy || normalized.upd || 1 });
          });
          const local = getLocalDieselRequests();
          const mergedRaw = mergeById(local, remote);
          const merged = !snap.metadata.fromCache
            ? queueMissingDieselRecords(REQ_PENDING_KEY, mergedRaw, remote)
            : mergedRaw;
          writeLocalList(REQ_KEY, merged);
          clearSyncedIdsFromQueue(REQ_PENDING_KEY, local, remote);
          lastDieselSyncError = null;
          onUpdate(merged);
          if (!snap.metadata.fromCache) {
            clearFirestorePathBlockedByRules(REQ_COLLECTION);
            notifyFirestoreServerAlive();
            flushPendingDieselData().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(REQ_COLLECTION);
            ensureActiveStaffCloudClaim().catch(() => {});
          }
          lastDieselSyncError = err?.message || 'Diesel request subscription failed';
          unsub = () => {};
          scheduleRetry();
        }
      );
    } catch (e: any) {
      listenerActive = false;
      lastDieselSyncError = e?.message || 'Diesel request subscription failed';
      scheduleRetry();
    } finally {
      starting = false;
    }
  };
  start();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingDieselData().catch(() => {});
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
    unsub();
  };
}

// ======================================================
// 3. DIESEL FUEL GRN STORE
// ======================================================
export function getLocalDieselGrns(): DieselGrnRecord[] {
  ensureDieselCsvSeeded();
  return readLocalList<DieselGrnRecord>(GRN_KEY)
    .map((x) => normalizeDieselGrn(x))
    .filter((x): x is DieselGrnRecord => Boolean(x));
}

export async function saveDieselGrn(
  grn: DieselGrnRecord,
  options?: { preserveUpd?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const existingGrns = getLocalDieselGrns();
  const normGrn = normalizeDieselGrn(grn) || grn;
  const prevItem = existingGrns.find((x) => x.id === normGrn.id);
  const nextUpd =
    options?.preserveUpd && normGrn.upd
      ? normGrn.upd
      : getSafeMonotonicUpd(prevItem?.upd, existingGrns);
  const updated: DieselGrnRecord = {
    ...normGrn,
    upd: nextUpd,
    sy: 0,
  };
  const merged = mergeById(existingGrns, [updated]);
  writeLocalList(GRN_KEY, merged);
  addToQueue(GRN_PENDING_KEY, updated.id);
  notifyCloudSyncBus('diesel');

  try {
    const syncTs = Math.max(Date.now(), updated.upd || 0);
    await writeDieselDocOnlineWithAutoHeal(GRN_COLLECTION, updated.id, {
      ...updated,
      sy: syncTs,
    });
    removeFromQueue(GRN_PENDING_KEY, updated.id);
    const latest = mergeById(getLocalDieselGrns(), [{ ...updated, sy: syncTs } as DieselGrnRecord]);
    writeLocalList(GRN_KEY, latest);
    notifyCloudSyncBus('diesel');
    return { ok: true };
  } catch (err: any) {
    const permErr = isPermissionDeniedError(err);
    if (permErr) {
      markFirestorePathBlockedByRules(GRN_COLLECTION);
    }
    addToQueue(GRN_PENDING_KEY, updated.id);
    scheduleDieselBackgroundUpload(permErr);
    return {
      ok: false,
      error: err?.message || 'Cloud sync interrupted — auto-retrying online upload',
    };
  }
}

export async function pollDieselGrns(): Promise<DieselGrnRecord[]> {
  try {
    await ensureFirebaseAuth();
    const snap = await getCollectionDocsServerFirst(collection(db, GRN_COLLECTION));
    const remote: DieselGrnRecord[] = [];
    snap.forEach((d) => {
      if (!d.exists()) return;
      const raw = d.data() as (DieselGrnRecord & { sy?: number }) | undefined;
      const normalized = normalizeDieselGrn(raw, d.id);
      if (!normalized) return;
      remote.push({ ...normalized, sy: normalized.sy || normalized.upd || 1 });
    });
    const local = getLocalDieselGrns();
    const merged = queueMissingDieselRecords(GRN_PENDING_KEY, mergeById(local, remote), remote);
    writeLocalList(GRN_KEY, merged);
    clearSyncedIdsFromQueue(GRN_PENDING_KEY, local, remote);
    clearFirestorePathBlockedByRules(GRN_COLLECTION);
    lastDieselSyncError = null;
    return merged;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(GRN_COLLECTION);
      ensureActiveStaffCloudClaim().catch(() => {});
    }
    lastDieselSyncError = err?.message || null;
    return getLocalDieselGrns();
  }
}

export function subscribeDieselGrns(onUpdate: (grns: DieselGrnRecord[]) => void) {
  onUpdate(getLocalDieselGrns());
  let unsub: () => void = () => {};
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
    if (!cancelled && (topic === 'diesel' || topic === 'all')) {
      onUpdate(getLocalDieselGrns());
    }
  });

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth();
      if (cancelled || listenerActive) return;
      listenerActive = true;
      unsub = onSnapshot(
        collection(db, GRN_COLLECTION),
        { includeMetadataChanges: true },
        (snap) => {
          const remote: DieselGrnRecord[] = [];
          snap.forEach((d) => {
            if (!d.exists()) return;
            const raw = d.data() as (DieselGrnRecord & { sy?: number }) | undefined;
            const normalized = normalizeDieselGrn(raw, d.id);
            if (!normalized) return;
            remote.push({ ...normalized, sy: normalized.sy || normalized.upd || 1 });
          });
          const local = getLocalDieselGrns();
          const mergedRaw = mergeById(local, remote);
          const merged = !snap.metadata.fromCache
            ? queueMissingDieselRecords(GRN_PENDING_KEY, mergedRaw, remote)
            : mergedRaw;
          writeLocalList(GRN_KEY, merged);
          clearSyncedIdsFromQueue(GRN_PENDING_KEY, local, remote);
          lastDieselSyncError = null;
          onUpdate(merged);
          if (!snap.metadata.fromCache) {
            clearFirestorePathBlockedByRules(GRN_COLLECTION);
            notifyFirestoreServerAlive();
            flushPendingDieselData().catch(() => {});
          }
        },
        (err) => {
          listenerActive = false;
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(GRN_COLLECTION);
            ensureActiveStaffCloudClaim().catch(() => {});
          }
          lastDieselSyncError = err?.message || 'Diesel GRN subscription failed';
          unsub = () => {};
          scheduleRetry();
        }
      );
    } catch (e: any) {
      listenerActive = false;
      lastDieselSyncError = e?.message || 'Diesel GRN subscription failed';
      scheduleRetry();
    } finally {
      starting = false;
    }
  };
  start();

  const handleOnline = () => {
    if (cancelled) return;
    flushPendingDieselData().catch(() => {});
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
    unsub();
  };
}

export function repairPendingDieselQueues(): number {
  return (
    repairQueueForList(REQ_PENDING_KEY, getLocalDieselRequests() as Array<DieselFuelRequest & { sy?: number }>) +
    repairQueueForList(GRN_PENDING_KEY, getLocalDieselGrns() as Array<DieselGrnRecord & { sy?: number }>)
  );
}

export function getDieselPendingBreakdown(): { active: number; ruleBlocked: number } {
  const tankPending = (() => {
    try {
      return localStorage.getItem(TANK_PENDING_KEY) === '1' ? 1 : 0;
    } catch {
      return 0;
    }
  })();
  const reqLen = readQueue(REQ_PENDING_KEY).length;
  const grnLen = readQueue(GRN_PENDING_KEY).length;

  let active = 0;
  let ruleBlocked = 0;
  if (isFirestorePathBlockedByRules(TANK_COLLECTION)) ruleBlocked += tankPending;
  else active += tankPending;
  if (isFirestorePathBlockedByRules(REQ_COLLECTION)) ruleBlocked += reqLen;
  else active += reqLen;
  if (isFirestorePathBlockedByRules(GRN_COLLECTION)) ruleBlocked += grnLen;
  else active += grnLen;
  return { active, ruleBlocked };
}

export function getPendingDieselCount(): number {
  return getDieselPendingBreakdown().active;
}

export function getPendingDieselGrnIds(): string[] {
  return readQueue(GRN_PENDING_KEY);
}

export function getPendingDieselRequestIds(): string[] {
  return readQueue(REQ_PENDING_KEY);
}

export function hasPendingDieselTankSync(): boolean {
  try {
    return localStorage.getItem(TANK_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export async function flushPendingDieselData(): Promise<number> {
  repairPendingDieselQueues();
  let flushed = 0;
  try {
    await ensureFirebaseAuth();
    if (!auth.currentUser) return 0;

    const tank = getLocalDieselTank();
    const tankNeedsSync =
      localStorage.getItem(TANK_PENDING_KEY) === '1' ||
      Boolean(tank.upd && (!tank.sy || tank.upd > tank.sy));
    if (tankNeedsSync && (await canAccessFirestorePath(`${TANK_COLLECTION}/main_bowser`, true))) {
      try {
        const syncTs = Math.max(Date.now(), tank.upd || 0);
        await writeDieselDocOnlineWithAutoHeal(TANK_COLLECTION, 'main_bowser', {
          ...tank,
          sy: syncTs,
        });
        saveLocalDieselTank({ ...tank, sy: syncTs } as DieselTankConfig);
        localStorage.removeItem(TANK_PENDING_KEY);
        flushed++;
      } catch (err: any) {
        if (isPermissionDeniedError(err)) {
          markFirestorePathBlockedByRules(TANK_COLLECTION);
        }
      }
    }

    const allReqs = getLocalDieselRequests();
    const reqSet = new Set<string>(readQueue(REQ_PENDING_KEY));
    allReqs.forEach((r) => {
      if (r?.id && !r.isHistoricalCsv && (!r.sy || (r.upd && r.upd > r.sy))) {
        reqSet.add(r.id);
      }
    });
    if (reqSet.size > 0 && (await canAccessFirestorePath(REQ_COLLECTION, false))) {
      const updatedReqs: DieselFuelRequest[] = [];
      for (const id of Array.from(reqSet)) {
        const found = allReqs.find((r) => r.id === id);
        if (!found) {
          removeFromQueue(REQ_PENDING_KEY, id);
          continue;
        }
        try {
          const syncTs = Math.max(Date.now(), found.upd || 0);
          await writeDieselDocOnlineWithAutoHeal(REQ_COLLECTION, found.id, {
            ...found,
            sy: syncTs,
          });
          removeFromQueue(REQ_PENDING_KEY, found.id);
          updatedReqs.push({ ...found, sy: syncTs } as DieselFuelRequest);
          flushed++;
        } catch (err: any) {
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(REQ_COLLECTION);
            break;
          }
          if (isNonRetryableFirestoreError(err)) {
            removeFromQueue(REQ_PENDING_KEY, found.id);
          }
        }
      }
      if (updatedReqs.length) {
        writeLocalList(REQ_KEY, mergeById(getLocalDieselRequests(), updatedReqs));
      }
    }

    const allGrns = getLocalDieselGrns();
    const grnSet = new Set<string>(readQueue(GRN_PENDING_KEY));
    allGrns.forEach((g) => {
      if (g?.id && !g.isHistoricalCsv && (!g.sy || (g.upd && g.upd > g.sy))) {
        grnSet.add(g.id);
      }
    });
    if (grnSet.size > 0 && (await canAccessFirestorePath(GRN_COLLECTION, false))) {
      const updatedGrns: DieselGrnRecord[] = [];
      for (const id of Array.from(grnSet)) {
        const found = allGrns.find((g) => g.id === id);
        if (!found) {
          removeFromQueue(GRN_PENDING_KEY, id);
          continue;
        }
        try {
          const syncTs = Math.max(Date.now(), found.upd || 0);
          await writeDieselDocOnlineWithAutoHeal(GRN_COLLECTION, found.id, {
            ...found,
            sy: syncTs,
          });
          removeFromQueue(GRN_PENDING_KEY, found.id);
          updatedGrns.push({ ...found, sy: syncTs } as DieselGrnRecord);
          flushed++;
        } catch (err: any) {
          if (isPermissionDeniedError(err)) {
            markFirestorePathBlockedByRules(GRN_COLLECTION);
            break;
          }
          if (isNonRetryableFirestoreError(err)) {
            removeFromQueue(GRN_PENDING_KEY, found.id);
          }
        }
      }
      if (updatedGrns.length) {
        writeLocalList(GRN_KEY, mergeById(getLocalDieselGrns(), updatedGrns));
      }
    }
    if (flushed > 0) {
      notifyCloudSyncBus('diesel');
    }
  } catch {}
  return flushed;
}

/**
 * Forces immediate server sync for Diesel Bowser Tank, Requests, and GRNs:
 * clears transient permission cooldowns, self-heals staff account claim if needed,
 * flushes all queued items to Firestore, and pulls latest records from server.
 */
export async function syncAllPendingDieselNow(): Promise<{
  flushed: number;
  remainingPending: number;
  online: boolean;
  error?: string;
}> {
  clearFirestorePathBlockedByRules(TANK_COLLECTION);
  clearFirestorePathBlockedByRules(REQ_COLLECTION);
  clearFirestorePathBlockedByRules(GRN_COLLECTION);
  await ensureFirebaseAuth().catch(() => false);
  if (!auth.currentUser) {
    return {
      flushed: 0,
      remainingPending: getPendingDieselCount(),
      online: false,
      error: 'Cloud authentication session not active — sign in online.',
    };
  }
  await ensureActiveStaffCloudClaim().catch(() => false);
  const flushed = await flushPendingDieselData().catch(() => 0);
  await Promise.all([
    pollDieselTank().catch(() => null),
    pollDieselRequests().catch(() => []),
    pollDieselGrns().catch(() => []),
  ]);
  notifyCloudSyncBus('diesel');
  const remainingPending = getPendingDieselCount();
  return {
    flushed,
    remainingPending,
    online: remainingPending === 0,
    error:
      remainingPending > 0
        ? `${remainingPending} diesel record(s) still waiting to upload — check internet connection or account clearance.`
        : undefined,
  };
}

// ======================================================
// 4. WORKFLOW ACTIONS (3-STAGE BOWSER GATE + GRN TOP-UP)
// ======================================================
export async function submitFuelRequest(params: {
  date: string;
  shift: 'Day' | 'Night';
  vehicleOrForklift: string;
  driverName: string;
  driverEmail: string;
  requestedLitres: number;
  purpose: string;
  driverRequestSignature: string;
}): Promise<{ ok: boolean; request: DieselFuelRequest; error?: string }> {
  const now = new Date();
  const shortTime = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const reqNo = `FUEL-${params.date.replace(/-/g, '').slice(2)}-${shortTime}-${Math.floor(Math.random() * 90 + 10)}`;

  const req: DieselFuelRequest = {
    id: `DREQ-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    requestNo: reqNo,
    date: params.date,
    shift: params.shift,
    vehicleOrForklift: params.vehicleOrForklift.trim(),
    driverName: params.driverName.trim(),
    driverEmail: params.driverEmail.trim(),
    requestedLitres: r2(params.requestedLitres),
    purpose: params.purpose.trim() || undefined,
    driverRequestSignature: params.driverRequestSignature,
    requestedAt: now.toISOString(),
    status: 'PENDING_HOD',
    pdfGeneratedOnce: false,
    pdfUnlockedDispense: false,
    upd: Date.now(),
  };

  const res = await saveDieselRequest(req);
  return { ok: res.ok, request: req, error: res.error };
}

/**
 * STAGE 2: Production HOD Approval + 1-Time PDF Generation
 * Strictly enforces generating the approval voucher PDF ONCE to unlock Stage 3 meter dispense.
 */
export async function approveFuelRequestAndUnlockPdf(params: {
  request: DieselFuelRequest;
  tank: DieselTankConfig;
  hodName: string;
  approvedLitres: number;
  hodNotes: string;
  hodSignature: string;
}): Promise<{ ok: boolean; updated?: DieselFuelRequest; error?: string; pdfError?: string }> {
  const { request, tank, hodName, approvedLitres, hodNotes, hodSignature } = params;

  if (request.pdfGeneratedOnce || request.status !== 'PENDING_HOD') {
    return {
      ok: false,
      error: `Voucher PDF for ${request.requestNo} was already generated once and Stage 3 is unlocked.`,
    };
  }

  const nowIso = new Date().toISOString();
  const updated: DieselFuelRequest = {
    ...request,
    status: 'APPROVED_FOR_DISPENSE',
    hodApprovedBy: hodName.trim(),
    hodApprovedLitres: r2(approvedLitres),
    hodNotes: hodNotes.trim() || undefined,
    hodSignature,
    hodApprovedAt: nowIso,
    pdfGeneratedOnce: true,
    pdfGeneratedAt: nowIso,
    pdfUnlockedDispense: true,
    upd: Date.now(),
  };

  const res = await saveDieselRequest(updated);
  let pdfError: string | undefined;
  try {
    await generateFuelRequestApprovalPdf(updated, tank);
  } catch (err: any) {
    pdfError = err?.message || 'PDF download was blocked by the browser.';
  }

  return { ok: res.ok, updated, error: res.error, pdfError };
}

export async function rejectFuelRequest(params: {
  request: DieselFuelRequest;
  hodName: string;
  hodNotes: string;
}): Promise<{ ok: boolean; updated: DieselFuelRequest; error?: string }> {
  const updated: DieselFuelRequest = {
    ...params.request,
    status: 'REJECTED',
    hodApprovedBy: params.hodName.trim(),
    hodNotes: params.hodNotes.trim() || 'Request declined by Production HOD',
    hodApprovedAt: new Date().toISOString(),
    pdfUnlockedDispense: false,
    upd: Date.now(),
  };
  const res = await saveDieselRequest(updated);
  return { ok: res.ok, updated, error: res.error };
}

/**
 * STAGE 3: Forklift Driver Bowser Meter Dispense
 * Strictly blocked unless status === 'APPROVED_FOR_DISPENSE' AND pdfGeneratedOnce === true.
 */
export async function dispenseFuelWithMeterReadings(params: {
  request: DieselFuelRequest;
  tank: DieselTankConfig;
  firstMeterReading: number;
  secondMeterReading: number;
  driverDispenseSignature: string;
}): Promise<{
  ok: boolean;
  updatedRequest?: DieselFuelRequest;
  updatedTank?: DieselTankConfig;
  error?: string;
}> {
  const { request, tank, firstMeterReading, secondMeterReading, driverDispenseSignature } = params;

  if (
    request.status !== 'APPROVED_FOR_DISPENSE' ||
    !request.pdfGeneratedOnce ||
    !request.pdfUnlockedDispense
  ) {
    return {
      ok: false,
      error:
        'Locked: Bowser meter entry unlocks only after Production HOD approves and generates the Fuel Request PDF.',
    };
  }

  if (
    Number.isNaN(firstMeterReading) ||
    Number.isNaN(secondMeterReading) ||
    secondMeterReading <= firstMeterReading
  ) {
    return {
      ok: false,
      error: 'Second meter reading (after taking fuel) must be greater than First meter reading.',
    };
  }

  const actualLitresTaken = r2(secondMeterReading - firstMeterReading);
  const currentTank = recomputeDieselTankFromLedger(
    tank,
    getLocalDieselRequests(),
    getLocalDieselGrns()
  );
  const tankLevelBefore = r2(currentTank.currentLevelLitres);
  const nowIso = new Date().toISOString();

  const updatedRequestDraft: DieselFuelRequest = {
    ...request,
    status: 'DISPENSED',
    tankEffect: 'REMOVING',
    dateReceived: request.date,
    qntySigned: -Math.abs(actualLitresTaken),
    firstMeterReading: r2(firstMeterReading),
    secondMeterReading: r2(secondMeterReading),
    actualLitresTaken,
    driverDispenseSignature,
    dispensedAt: nowIso,
    tankLevelBefore,
    tankLevelAfter: r2(tankLevelBefore - actualLitresTaken),
    upd: Date.now(),
  };

  const nextReqs = mergeById(getLocalDieselRequests(), [updatedRequestDraft]);
  const updatedTank = recomputeDieselTankFromLedger(
    {
      ...currentTank,
      currentMeterReading: Math.max(currentTank.currentMeterReading || 0, r2(secondMeterReading)),
      lastUpdatedAt: nowIso,
      upd: Date.now(),
    },
    nextReqs,
    getLocalDieselGrns(),
    `${request.driverName} (${request.requestNo})`
  );

  const updatedRequest: DieselFuelRequest = {
    ...updatedRequestDraft,
    tankLevelAfter: updatedTank.currentLevelLitres,
  };

  const reqSave = await saveDieselRequest(updatedRequest);
  const tankSave = await saveDieselTankConfig(updatedTank);

  return {
    ok: reqSave.ok && tankSave.ok,
    updatedRequest,
    updatedTank,
    error: reqSave.error || tankSave.error,
  };
}

/**
/**
 * FUEL GRN: Offload bulk diesel into Bowser Tank, preserve unchanged bowser dispense meter reading, collect signatures & print Portrait PDF
 */
export async function recordFuelGrnAndTopUpTank(params: {
  tank: DieselTankConfig;
  date: string;
  shift: 'Day' | 'Night';
  supplierName: string;
  deliveryNoteNo: string;
  receiverName: string;
  receiverEmail: string;
  firstMeterReading?: number;
  secondMeterReading?: number;
  litresAdded?: number;
  unitPrice?: number;
  notes: string;
  supplierSignature: string;
  receiverSignature: string;
  hodVerifiedBy?: string;
}): Promise<{
  ok: boolean;
  grn?: DieselGrnRecord;
  updatedTank?: DieselTankConfig;
  error?: string;
  pdfError?: string;
}> {
  if (!params.supplierName.trim()) {
    return { ok: false, error: 'Fuel Supplier name is required.' };
  }

  const explicitLitres =
    typeof params.litresAdded === 'number' && Number.isFinite(params.litresAdded)
      ? r2(params.litresAdded)
      : 0;
  const legacyDiffLitres =
    typeof params.firstMeterReading === 'number' &&
    typeof params.secondMeterReading === 'number' &&
    Number.isFinite(params.firstMeterReading) &&
    Number.isFinite(params.secondMeterReading) &&
    params.secondMeterReading > params.firstMeterReading
      ? r2(params.secondMeterReading - params.firstMeterReading)
      : 0;
  const litresAdded = explicitLitres > 0 ? explicitLitres : legacyDiffLitres;

  if (!litresAdded || Number.isNaN(litresAdded) || litresAdded <= 0) {
    return {
      ok: false,
      error: 'Please enter a valid positive Litres Added quantity for the Fuel GRN.',
    };
  }
  if (!params.supplierSignature || !params.receiverSignature) {
    return {
      ok: false,
      error: 'Both Supplier and LG PLAST Receiver digital signatures are required for Fuel GRN.',
    };
  }

  const now = new Date();
  const baseTank = recomputeDieselTankFromLedger(
    params.tank,
    getLocalDieselRequests(),
    getLocalDieselGrns()
  );
  // Adding fuel INTO the bowser tank does NOT advance the bowser dispense meter reading
  const unchangedMeter = r2(
    typeof params.firstMeterReading === 'number' &&
      Number.isFinite(params.firstMeterReading) &&
      params.firstMeterReading >= 0
      ? params.firstMeterReading
      : baseTank.currentMeterReading || 0
  );
  const tankLevelBefore = r2(baseTank.currentLevelLitres);
  const unitPriceNum =
    typeof params.unitPrice === 'number' && params.unitPrice > 0 ? r2(params.unitPrice) : undefined;
  const totalCost = unitPriceNum ? r2(unitPriceNum * litresAdded) : undefined;
  const grnNo = `GRN-${params.date.replace(/-/g, '').slice(2)}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

  const grnDraft: DieselGrnRecord = {
    id: `DGRN-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    grnNo,
    date: params.date,
    dateRequested: params.date,
    requestedLitres: litresAdded,
    purpose: 'BOWZER TANK TOP UP',
    tankEffect: 'ADDING',
    shift: params.shift,
    supplierName: params.supplierName.trim(),
    deliveryNoteNo: params.deliveryNoteNo.trim() || undefined,
    receiverName: params.receiverName.trim(),
    receiverEmail: params.receiverEmail.trim(),
    firstMeterReading: unchangedMeter,
    secondMeterReading: unchangedMeter,
    litresAdded,
    unitPrice: unitPriceNum,
    totalCost,
    notes: params.notes.trim() || undefined,
    supplierSignature: params.supplierSignature,
    receiverSignature: params.receiverSignature,
    hodVerifiedBy: params.hodVerifiedBy || params.receiverName.trim(),
    tankLevelBefore,
    tankLevelAfter: r2(tankLevelBefore + litresAdded),
    createdAt: now.toISOString(),
    upd: Date.now(),
  };

  const nextGrns = mergeById(getLocalDieselGrns(), [grnDraft]);
  const updatedTank = recomputeDieselTankFromLedger(
    {
      ...baseTank,
      currentMeterReading: baseTank.currentMeterReading || unchangedMeter,
      lastUpdatedAt: now.toISOString(),
      upd: Date.now(),
    },
    getLocalDieselRequests(),
    nextGrns,
    `GRN ${grnNo} (${params.supplierName.trim()})`
  );

  const grn: DieselGrnRecord = {
    ...grnDraft,
    tankLevelAfter: updatedTank.currentLevelLitres,
  };

  const grnSave = await saveDieselGrn(grn);
  const tankSave = await saveDieselTankConfig(updatedTank);
  let pdfError: string | undefined;
  try {
    await generateFuelGrnPdf(grn);
  } catch (err: any) {
    pdfError = err?.message || 'GRN PDF download was blocked by the browser.';
  }

  return {
    ok: grnSave.ok && tankSave.ok,
    grn,
    updatedTank,
    error: grnSave.error || tankSave.error,
    pdfError,
  };
}

/**
 * Updates an existing Fuel GRN record (supplier, delivery note, date, shift, litres added, unchanged meter reading, unit price, remarks)
 * and persists BOTH the updated GRN and recomputed Bowser Tank directly online to Firestore.
 */
export async function updateFuelGrnRecord(params: {
  existingGrn: DieselGrnRecord;
  tank: DieselTankConfig;
  date: string;
  shift: 'Day' | 'Night';
  supplierName: string;
  deliveryNoteNo: string;
  receiverName: string;
  firstMeterReading?: number;
  secondMeterReading?: number;
  litresAdded?: number;
  unitPrice?: number;
  notes: string;
  updatedByName: string;
}): Promise<{
  ok: boolean;
  grn?: DieselGrnRecord;
  updatedTank?: DieselTankConfig;
  error?: string;
}> {
  const { existingGrn } = params;
  if (!params.supplierName.trim()) {
    return { ok: false, error: 'Fuel Supplier name is required.' };
  }

  const explicitLitres =
    typeof params.litresAdded === 'number' && Number.isFinite(params.litresAdded)
      ? r2(params.litresAdded)
      : 0;
  const legacyDiffLitres =
    typeof params.firstMeterReading === 'number' &&
    typeof params.secondMeterReading === 'number' &&
    Number.isFinite(params.firstMeterReading) &&
    Number.isFinite(params.secondMeterReading) &&
    params.secondMeterReading > params.firstMeterReading
      ? r2(params.secondMeterReading - params.firstMeterReading)
      : 0;
  const litresAdded = explicitLitres > 0 ? explicitLitres : legacyDiffLitres;

  if (!litresAdded || Number.isNaN(litresAdded) || litresAdded <= 0) {
    return {
      ok: false,
      error: 'Please enter a valid positive Litres Added quantity for the Fuel GRN.',
    };
  }

  const unitPriceNum =
    typeof params.unitPrice === 'number' && params.unitPrice > 0 ? r2(params.unitPrice) : undefined;
  const totalCost = unitPriceNum ? r2(unitPriceNum * litresAdded) : undefined;
  const allGrns = getLocalDieselGrns();
  const baseTank = getLocalDieselTank();
  const unchangedMeter = r2(
    typeof params.firstMeterReading === 'number' &&
      Number.isFinite(params.firstMeterReading) &&
      params.firstMeterReading >= 0
      ? params.firstMeterReading
      : existingGrn.firstMeterReading ?? baseTank.currentMeterReading ?? 0
  );

  const updatedDraft: DieselGrnRecord = {
    ...existingGrn,
    date: params.date,
    dateRequested: existingGrn.dateRequested || params.date,
    shift: params.shift,
    supplierName: params.supplierName.trim(),
    deliveryNoteNo: params.deliveryNoteNo.trim() || undefined,
    receiverName: params.receiverName.trim() || existingGrn.receiverName,
    firstMeterReading: unchangedMeter,
    secondMeterReading: unchangedMeter,
    litresAdded,
    requestedLitres: litresAdded,
    unitPrice: unitPriceNum,
    totalCost,
    notes: params.notes.trim() || undefined,
    hodVerifiedBy: params.updatedByName.trim() || existingGrn.hodVerifiedBy,
    upd: getSafeMonotonicUpd(existingGrn.upd, allGrns),
  };

  const nextGrns = mergeById(allGrns, [updatedDraft]);
  const updatedTank = recomputeDieselTankFromLedger(
    {
      ...baseTank,
      currentMeterReading: baseTank.currentMeterReading || unchangedMeter,
      lastUpdatedAt: new Date().toISOString(),
      upd: getSafeMonotonicUpd(baseTank.upd),
    },
    getLocalDieselRequests(),
    nextGrns,
    `Updated GRN ${existingGrn.grnNo} (${params.updatedByName.trim()})`
  );

  const grn: DieselGrnRecord = {
    ...updatedDraft,
    tankLevelAfter: updatedTank.currentLevelLitres,
  };

  const grnSave = await saveDieselGrn(grn);
  const tankSave = await saveDieselTankConfig(updatedTank);

  return {
    ok: grnSave.ok && tankSave.ok,
    grn,
    updatedTank,
    error: grnSave.error || tankSave.error,
  };
}

// ======================================================
// 5. ADMIN-ONLY DIESEL BOWSER USAGE & GRN EXCEL EXPORT
//    Maintains exact CSV Request Ledger Structure + Positives - Negatives Tank Balance
// ======================================================
const DIESEL_LEDGER_MONTH_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

function formatDieselExcelDateMDY(isoOrDate: string): string {
  const m = String(isoOrDate || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return String(isoOrDate || '').trim();
  const year = m[1];
  const month = Number(m[2]);
  const day = Number(m[3]);
  return `${month}/${day}/${year}`;
}

function getDieselExcelMonthKey(isoOrDate: string): { key: string; banner: string } | null {
  const m = String(isoOrDate || '').trim().match(/^(\d{4})-(\d{1,2})/);
  if (!m) return null;
  const monthIdx = Number(m[2]) - 1;
  const monthName = DIESEL_LEDGER_MONTH_NAMES[monthIdx];
  if (!monthName) return null;
  return {
    key: `${m[1]}-${String(monthIdx + 1).padStart(2, '0')}`,
    banner: `${monthName} FUEL USAGE`,
  };
}

export function buildDieselExcelWorkbook(
  requests: DieselFuelRequest[],
  grns: DieselGrnRecord[],
  tank: DieselTankConfig,
  fromDate: string,
  toDate: string
): { wb: XLSX.WorkBook; filename: string } {
  const liveTank = recomputeDieselTankFromLedger(tank, requests, grns);
  const wb = XLSX.utils.book_new();

  const filteredIssues = requests
    .filter((r) => (!fromDate || (r.date || '') >= fromDate) && (!toDate || (r.date || '') <= toDate))
    .sort((a, b) => `${a.date || ''}${a.requestedAt || ''}`.localeCompare(`${b.date || ''}${b.requestedAt || ''}`));

  const filteredGrns = grns
    .filter((g) => (!fromDate || (g.date || '') >= fromDate) && (!toDate || (g.date || '') <= toDate))
    .sort((a, b) => `${a.date || ''}${a.createdAt || ''}`.localeCompare(`${b.date || ''}${b.createdAt || ''}`));

  // Sheet 1: Exact 7-Column Diesel Request Ledger Structure with Monthly Merged Banners & Full Grid Borders
  type UnifiedDieselRow = {
    sortKey: string;
    isoDate: string;
    requestedQty: number;
    requestedBy: string;
    purpose: string;
    firstReading: number | '';
    secondReading: number | '';
    qntySigned: number | '';
  };

  const ledgerEntries: UnifiedDieselRow[] = [];

  filteredGrns.forEach((g) => {
    const isoDate = g.dateRequested || g.date || '';
    ledgerEntries.push({
      sortKey: `${isoDate}_${g.createdAt || ''}_${String(g.firstMeterReading || 0).padStart(9, '0')}_${g.id}`,
      isoDate,
      requestedQty: g.requestedLitres ?? g.litresAdded,
      requestedBy: g.supplierName || g.receiverName,
      purpose: g.purpose || 'BOWZER TOPUP',
      firstReading: typeof g.firstMeterReading === 'number' && g.firstMeterReading > 0 ? g.firstMeterReading : '',
      secondReading: typeof g.secondMeterReading === 'number' && g.secondMeterReading > 0 ? g.secondMeterReading : '',
      qntySigned: r2(Math.abs(g.litresAdded)),
    });
  });

  filteredIssues.forEach((r) => {
    const isoDate = r.date || '';
    const signed =
      typeof r.qntySigned === 'number'
        ? r.qntySigned
        : r.status === 'DISPENSED' && typeof r.actualLitresTaken === 'number'
        ? -r2(Math.abs(r.actualLitresTaken))
        : '';
    ledgerEntries.push({
      sortKey: `${isoDate}_${r.requestedAt || ''}_${String(r.firstMeterReading || 0).padStart(9, '0')}_${r.id}`,
      isoDate,
      requestedQty: r.requestedLitres,
      requestedBy: r.driverName,
      purpose: r.purpose || r.vehicleOrForklift,
      firstReading: typeof r.firstMeterReading === 'number' && r.firstMeterReading > 0 ? r.firstMeterReading : '',
      secondReading: typeof r.secondMeterReading === 'number' && r.secondMeterReading > 0 ? r.secondMeterReading : '',
      qntySigned: signed,
    });
  });

  ledgerEntries.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  const positivesInRange = r2(filteredGrns.reduce((s, g) => s + (Number(g.litresAdded) || 0), 0));
  const negativesInRange = r2(
    filteredIssues
      .filter((r) => r.status === 'DISPENSED')
      .reduce((s, r) => s + (Number(r.actualLitresTaken) || 0), 0)
  );
  const netPeriodDiff = r2(positivesInRange - negativesInRange);

  const ledgerAoa: (string | number)[][] = [];
  const ledgerStyles: Record<string, number> = {};
  const ledgerMerges: XLSX.WorkSheetMerge[] = [];
  const ledgerRowHeights: Record<number, number> = {};

  const setRowCellStyles = (rIdx: number, stylesByCol: number[]) => {
    for (let cIdx = 0; cIdx < 7; cIdx++) {
      ledgerStyles[`${rIdx}:${cIdx}`] = stylesByCol[cIdx];
    }
  };

  // Row 0: Header Row (7 Columns: A..G)
  ledgerAoa.push([
    'DATE',
    'REQUESTED QNTY',
    'REQUESTED BY',
    'PURPOSE',
    '1ST READING',
    '2ND READING',
    'QNTY (+/- L)',
  ]);
  setRowCellStyles(0, [
    XLSX.XLSX_STYLE_TABLE_HEADER,
    XLSX.XLSX_STYLE_TABLE_HEADER,
    XLSX.XLSX_STYLE_TABLE_HEADER,
    XLSX.XLSX_STYLE_TABLE_HEADER,
    XLSX.XLSX_STYLE_TABLE_HEADER,
    XLSX.XLSX_STYLE_TABLE_HEADER,
    XLSX.XLSX_STYLE_TABLE_HEADER,
  ]);
  ledgerRowHeights[0] = 22;

  let activeMonthKey: string | null = null;
  ledgerEntries.forEach((row) => {
    const monthInfo = getDieselExcelMonthKey(row.isoDate);
    if (monthInfo && monthInfo.key !== activeMonthKey) {
      activeMonthKey = monthInfo.key;
      const bannerRowIdx = ledgerAoa.length;
      ledgerAoa.push([monthInfo.banner, '', '', '', '', '', '']);
      ledgerMerges.push({ s: { r: bannerRowIdx, c: 0 }, e: { r: bannerRowIdx, c: 6 } });
      setRowCellStyles(bannerRowIdx, [
        XLSX.XLSX_STYLE_SECTION_BANNER,
        XLSX.XLSX_STYLE_SECTION_BANNER,
        XLSX.XLSX_STYLE_SECTION_BANNER,
        XLSX.XLSX_STYLE_SECTION_BANNER,
        XLSX.XLSX_STYLE_SECTION_BANNER,
        XLSX.XLSX_STYLE_SECTION_BANNER,
        XLSX.XLSX_STYLE_SECTION_BANNER,
      ]);
      ledgerRowHeights[bannerRowIdx] = 20;
    }

    const rIdx = ledgerAoa.length;
    ledgerAoa.push([
      formatDieselExcelDateMDY(row.isoDate),
      row.requestedQty,
      row.requestedBy,
      row.purpose,
      row.firstReading,
      row.secondReading,
      row.qntySigned,
    ]);
    setRowCellStyles(rIdx, [
      XLSX.XLSX_STYLE_CELL_TEXT,
      XLSX.XLSX_STYLE_CELL_NUM,
      XLSX.XLSX_STYLE_CELL_TEXT,
      XLSX.XLSX_STYLE_CELL_TEXT,
      XLSX.XLSX_STYLE_CELL_NUM,
      XLSX.XLSX_STYLE_CELL_NUM,
      XLSX.XLSX_STYLE_CELL_NUM,
    ]);
    ledgerRowHeights[rIdx] = 19;
  });

  // Compact bordered summary footer at bottom across A..G
  ledgerAoa.push([]);
  const summaryRowsConfig: Array<[string, number]> = [
    ['TOTAL POSITIVES (ADDING +L)', positivesInRange],
    ['TOTAL NEGATIVES (REMOVING -L)', -negativesInRange],
    ['PERIOD NET CHANGE (L)', netPeriodDiff],
    ['CURRENT TANK LEVEL (ALL-TIME NET L)', liveTank.currentLevelLitres],
  ];
  summaryRowsConfig.forEach(([label, value]) => {
    const rIdx = ledgerAoa.length;
    ledgerAoa.push([label, '', '', '', '', '', value]);
    ledgerMerges.push({ s: { r: rIdx, c: 0 }, e: { r: rIdx, c: 5 } });
    setRowCellStyles(rIdx, [
      XLSX.XLSX_STYLE_SUMMARY_LABEL,
      XLSX.XLSX_STYLE_SUMMARY_LABEL,
      XLSX.XLSX_STYLE_SUMMARY_LABEL,
      XLSX.XLSX_STYLE_SUMMARY_LABEL,
      XLSX.XLSX_STYLE_SUMMARY_LABEL,
      XLSX.XLSX_STYLE_SUMMARY_LABEL,
      XLSX.XLSX_STYLE_SUMMARY_VALUE,
    ]);
    ledgerRowHeights[rIdx] = 20;
  });

  const wsLedger = XLSX.utils.aoa_to_sheet(ledgerAoa);
  wsLedger['!cols'] = [
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
  ];
  wsLedger['!merges'] = ledgerMerges;
  wsLedger['!cellStyles'] = ledgerStyles;
  wsLedger['!rowHeights'] = ledgerRowHeights;
  XLSX.utils.book_append_sheet(wb, wsLedger, 'Diesel Request Ledger');

  // Sheet 2: Bowser Tank Summary
  const summaryRows = [
    { Metric: 'Bowser Tank Name', Value: liveTank.tankName },
    { Metric: 'Report Filter Period', Value: `${fromDate || 'All'} to ${toDate || 'Latest'}` },
    { Metric: 'Tank Capacity (Litres)', Value: liveTank.capacityLitres },
    { Metric: 'All-Time Total Positives / GRN Added (+L)', Value: liveTank.totalReceivedLitres },
    { Metric: 'All-Time Total Negatives / Fuel Issued (-L)', Value: -liveTank.totalIssuedLitres },
    {
      Metric: 'Current Diesel in Tank (Positives - Negatives) (L)',
      Value: liveTank.currentLevelLitres,
    },
    {
      Metric: 'Tank Fill Percentage (%)',
      Value:
        liveTank.capacityLitres > 0
          ? Math.max(0, r2((liveTank.currentLevelLitres / liveTank.capacityLitres) * 100))
          : 0,
    },
    { Metric: 'Current Bowser Flow Meter Reading', Value: liveTank.currentMeterReading },
    { Metric: 'Period Fuel Received (+L)', Value: positivesInRange },
    { Metric: 'Period Fuel Issued (-L)', Value: -negativesInRange },
    { Metric: 'Period Net Change (L)', Value: netPeriodDiff },
    { Metric: 'Last Tank Activity', Value: `${liveTank.lastUpdatedBy} @ ${liveTank.lastUpdatedAt}` },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 44 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Bowser Tank Summary');

  // Sheet 3: Fuel Issues
  const issueSheetRows =
    filteredIssues.length > 0
      ? filteredIssues.map((r) => ({
          'Voucher No': r.requestNo,
          'Date Requested': r.date,
          'Date Received': r.dateReceived || r.date,
          Shift: r.shift,
          'Vehicle / Purpose': r.vehicleOrForklift,
          'Requested By': r.driverName,
          'Requested (L)': r.requestedLitres,
          'Tank Effect': r.tankEffect || 'REMOVING',
          'HOD Approved (L)': r.hodApprovedLitres ?? '',
          'Approved By (HOD)': r.hodApprovedBy || 'Pending',
          'PDF Unlocked': r.pdfGeneratedOnce ? 'Yes' : 'No',
          '1st Meter Reading': r.firstMeterReading ?? '',
          '2nd Meter Reading': r.secondMeterReading ?? '',
          'Qnty Signed (-L)': r.qntySigned ?? (r.actualLitresTaken ? -r.actualLitresTaken : ''),
          'Net Taken (L)': r.actualLitresTaken ?? '',
          Status: r.status,
          'Driver Request Signed': r.driverRequestSignature ? 'Signed' : 'No',
          'HOD Signed': r.hodSignature ? 'Signed' : 'No',
          'Driver Dispense Signed': r.driverDispenseSignature ? 'Signed' : 'No',
        }))
      : [{ Notice: 'No Diesel Issue records in selected period.' }];
  const wsIssues = XLSX.utils.json_to_sheet(issueSheetRows);
  XLSX.utils.book_append_sheet(wb, wsIssues, 'Diesel Issue Usage');

  // Sheet 4: Fuel GRN Receipts
  const grnSheetRows =
    filteredGrns.length > 0
      ? filteredGrns.map((g) => ({
          'GRN No': g.grnNo,
          'Date Requested': g.dateRequested || g.date,
          'Date Received': g.date,
          Shift: g.shift,
          'Requested / Supplier': g.supplierName,
          Purpose: g.purpose || 'BOWZER TANK TOP UP',
          'Tank Effect': 'ADDING',
          'Requested (L)': g.requestedLitres ?? g.litresAdded,
          'Delivery Note No': g.deliveryNoteNo || '',
          'Receiver (LG PLAST)': g.receiverName,
          '1st Meter Reading': g.firstMeterReading,
          '2nd Meter Reading': g.secondMeterReading,
          'Litres Added (+L)': g.litresAdded,
          'Unit Price': g.unitPrice ?? '',
          'Total Cost': g.totalCost ?? '',
          'Supplier Signed': g.supplierSignature ? 'Signed' : 'No',
          'Receiver Signed': g.receiverSignature ? 'Signed' : 'No',
          Notes: g.notes || '',
        }))
      : [{ Notice: 'No Fuel GRN records in selected period.' }];
  const wsGrns = XLSX.utils.json_to_sheet(grnSheetRows);
  XLSX.utils.book_append_sheet(wb, wsGrns, 'Fuel GRN Receipts');

  return {
    wb,
    filename: `LGPLAST_Diesel_Bowser_Report_${fromDate || 'All'}_to_${toDate || 'Latest'}.xlsx`,
  };
}

export async function exportDieselExcelWorkbook(
  requests: DieselFuelRequest[],
  grns: DieselGrnRecord[],
  tank: DieselTankConfig,
  fromDate: string,
  toDate: string,
  isAdmin: boolean = false
): Promise<void> {
  if (!isAdmin) return;
  const { wb, filename } = buildDieselExcelWorkbook(requests, grns, tank, fromDate, toDate);
  const out = await XLSX.writeAsync(wb, { bookType: 'xlsx', type: 'array' });
  saveFileBlob(
    filename,
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  );
}

