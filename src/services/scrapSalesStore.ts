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
  ensureActiveStaffCloudClaim,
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
import {
  SCRAP_SALES_CATEGORIES,
  ScrapSalesCategoryKey,
  ScrapSalesInvoice,
  ScrapSalesLineItem,
  ScrapSalesSignatureSlot,
} from '../types';
import {
  SCRAP_SALES_CSV_SEED_MAX_UPD,
  SEEDED_SCRAP_SALES_INVOICES,
} from '../data/scrapSalesCsvSeed';
import { saveFileBlob, ymd } from './downtimeCalc';

const SCRAP_SALES_STORAGE_KEY = 'lgplast_scrap_sales_v1';
const SCRAP_SALES_PENDING_KEY = 'lgplast_scrap_sales_pending_v1';
export const SCRAP_SALES_COLLECTION = 'scrap_sales_invoices';

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function round3(n: number): number {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function normalizeScrapString(val: unknown, fallback: string = ''): string {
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

function normalizeScrapDateYmd(val: unknown, fallback: string = ''): string {
  const s = normalizeScrapString(val, fallback).trim();
  if (!s) return fallback;
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/);
  return (isoMatch ? isoMatch[1] : s).slice(0, 20);
}

function normalizeScrapNumber(val: unknown, fallback: number = 0): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function normalizeScrapOptionalNumber(val: unknown): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function normalizeScrapSignatureSlot(raw: unknown): ScrapSalesSignatureSlot {
  if (!raw || typeof raw !== 'object') {
    return { name: '', signature: undefined, signedAt: '' };
  }
  const src = raw as Record<string, any>;
  const sig = normalizeScrapString(src.signature, '').trim();
  const signedAt = normalizeScrapString(src.signedAt, '').trim();
  return {
    name: normalizeScrapString(src.name, '').trim(),
    ...(sig ? { signature: sig } : {}),
    signedAt,
  };
}

function normalizeScrapLineItem(raw: unknown): ScrapSalesLineItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, any>;
  const rawKey = normalizeScrapString(src.key, '').trim();
  const validKey: ScrapSalesCategoryKey =
    rawKey === 'colour_scrap' ||
    rawKey === 'white_scrap' ||
    rawKey === 'empty_bags' ||
    rawKey === 'cut_dust' ||
    rawKey === 'other_scrap'
      ? rawKey
      : 'other_scrap';
  const catDefault = SCRAP_SALES_CATEGORIES.find((c) => c.key === validKey);
  const name =
    normalizeScrapString(src.name, catDefault?.name || 'OTHER SCRAP ITEMS').trim() ||
    catDefault?.name ||
    'OTHER SCRAP ITEMS';
  return {
    key: validKey,
    name,
    costPerKg: Math.max(0, normalizeScrapNumber(src.costPerKg, catDefault?.costPerKg ?? 0)),
    qntyKg: Math.max(0, normalizeScrapNumber(src.qntyKg, 0)),
    totalKg: Math.max(0, normalizeScrapNumber(src.totalKg, 0)),
    totalCost: Math.max(0, normalizeScrapNumber(src.totalCost, 0)),
  };
}

export function normalizeScrapSalesInvoice(
  raw: unknown,
  fallbackId?: string
): ScrapSalesInvoice | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, any>;
  const id = normalizeScrapString(src.id || fallbackId, '').trim();
  if (!id) return null;

  const date = normalizeScrapDateYmd(src.date, ymd(new Date())) || ymd(new Date());
  const rawInvoiceNo = normalizeScrapString(src.invoiceNo, '').trim();
  const rawReceiptNo = normalizeScrapString(src.receiptNo, '').trim();
  const resolvedRef = (rawReceiptNo || rawInvoiceNo || id).slice(0, 60);
  const receiptNo = resolvedRef.length >= 3 ? resolvedRef : `REC-SCR-${id.slice(0, 20)}`;
  const invoiceNo =
    rawInvoiceNo && rawInvoiceNo.length >= 3 ? rawInvoiceNo.slice(0, 60) : receiptNo;

  const items: ScrapSalesLineItem[] = Array.isArray(src.items)
    ? src.items
        .map((it) => normalizeScrapLineItem(it))
        .filter((it): it is ScrapSalesLineItem => Boolean(it))
    : [];

  const computedTotalQnty = round3(items.reduce((sum, it) => sum + it.qntyKg, 0));
  const computedTotalNetKg = round3(items.reduce((sum, it) => sum + it.totalKg, 0));
  const computedTotalCost = round2(items.reduce((sum, it) => sum + it.totalCost, 0));

  const sigSrc = src.signatures && typeof src.signatures === 'object' ? src.signatures : {};
  const statusStr = normalizeScrapString(src.status, 'ISSUED').trim().toUpperCase();
  const status: 'ISSUED' | 'PAID' = statusStr === 'PAID' ? 'PAID' : 'ISSUED';

  const buyerPhone = normalizeScrapString(src.buyerPhone, '').trim();
  const vehicleReg = normalizeScrapString(src.vehicleReg, '').trim();
  const notes = normalizeScrapString(src.notes, '').trim();
  const paidConfirmedAt = normalizeScrapString(src.paidConfirmedAt, '').trim();
  const paidConfirmedBy = normalizeScrapString(src.paidConfirmedBy, '').trim();
  const upd = normalizeScrapNumber(src.upd, 1);
  const sy = normalizeScrapOptionalNumber(src.sy);

  return {
    id,
    receiptNo,
    invoiceNo,
    date,
    buyerName:
      normalizeScrapString(src.buyerName, 'CASH / WALK-IN BUYER').trim().slice(0, 150) ||
      'CASH / WALK-IN BUYER',
    ...(buyerPhone ? { buyerPhone } : {}),
    ...(vehicleReg ? { vehicleReg } : {}),
    ...(notes ? { notes } : {}),
    items,
    totalScrapQntyKg: Math.max(
      0,
      normalizeScrapNumber(src.totalScrapQntyKg, computedTotalQnty)
    ),
    totalNetKg: Math.max(0, normalizeScrapNumber(src.totalNetKg, computedTotalNetKg)),
    totalCost: Math.max(0, normalizeScrapNumber(src.totalCost, computedTotalCost)),
    preparedByName:
      normalizeScrapString(src.preparedByName, 'Plant Operator').trim() || 'Plant Operator',
    preparedByEmail: normalizeScrapString(src.preparedByEmail, '').trim(),
    signatures: {
      preparedBy: normalizeScrapSignatureSlot(sigSrc.preparedBy),
      approvedBy: normalizeScrapSignatureSlot(sigSrc.approvedBy),
      buyer: normalizeScrapSignatureSlot(sigSrc.buyer),
    },
    status,
    ...(paidConfirmedAt ? { paidConfirmedAt } : {}),
    ...(paidConfirmedBy ? { paidConfirmedBy } : {}),
    ...(src.isHistoricalCsv ? { isHistoricalCsv: true } : {}),
    createdAt: normalizeScrapString(src.createdAt, date || new Date().toISOString()),
    upd,
    ...(sy !== undefined ? { sy } : {}),
  };
}

/**
 * Calculates the 4 scrap category rows and grand totals matching
 * the official pricing & yield table:
 * - COLOUR SCRAP: Cost/kg = 0.20, TOTAL KG = 50% of QNTY/KG, TOTAL COST = TOTAL KG * 0.20
 * - WHITE SCRAP:  Cost/kg = 0.10, TOTAL KG = 50% of QNTY/KG, TOTAL COST = TOTAL KG * 0.10
 * - EMPTY BAGS:   Cost/kg = 0.066666667, TOTAL KG = 50% of QNTY/KG, TOTAL COST = TOTAL KG * 0.066666667
 * - CUT DUST:     Cost/kg = 1.00, TOTAL KG = 100% of QNTY/KG, TOTAL COST = TOTAL KG * 1.00
 */
export function calculateScrapSalesInvoiceValues(
  quantities: Partial<Record<Exclude<ScrapSalesCategoryKey, 'other_scrap'>, number>>
): {
  items: ScrapSalesLineItem[];
  totalScrapQntyKg: number;
  totalNetKg: number;
  totalCost: number;
} {
  const items: ScrapSalesLineItem[] = SCRAP_SALES_CATEGORIES.map((cat) => {
    const rawQty = Number(quantities[cat.key] ?? 0);
    const qntyKg = Number.isFinite(rawQty) && rawQty > 0 ? round3(rawQty) : 0;
    const totalKg = round3(qntyKg * cat.yieldFactor);
    const totalCost = round2(totalKg * cat.costPerKg);
    return {
      key: cat.key,
      name: cat.name,
      costPerKg: cat.costPerKg,
      qntyKg,
      totalKg,
      totalCost,
    };
  });

  const totalScrapQntyKg = round3(items.reduce((sum, item) => sum + item.qntyKg, 0));
  const totalNetKg = round3(items.reduce((sum, item) => sum + item.totalKg, 0));
  const totalCost = round2(items.reduce((sum, item) => sum + item.totalCost, 0));

  return {
    items,
    totalScrapQntyKg,
    totalNetKg,
    totalCost,
  };
}

function hasValidSignatureData(sig?: string): boolean {
  return typeof sig === 'string' && sig.trim().length > 10;
}

export function hasHodScrapSalesSignature(
  inv?:
    | (Pick<ScrapSalesInvoice, 'signatures'> & {
        isHistoricalCsv?: boolean;
        status?: ScrapSalesInvoice['status'];
      })
    | null
): boolean {
  if (!inv) return false;
  if (inv.isHistoricalCsv && inv.status === 'PAID') return true;
  if (!inv.signatures) return false;
  return hasValidSignatureData(inv.signatures.approvedBy?.signature);
}

export function getScrapSalesSignatureCount(
  inv?: Pick<ScrapSalesInvoice, 'signatures'> | null
): number {
  if (!inv?.signatures) return 0;
  return hasHodScrapSalesSignature(inv) ? 1 : 0;
}

export function hasAllScrapSalesSignatures(
  inv?: Pick<ScrapSalesInvoice, 'signatures'> | null
): boolean {
  return hasHodScrapSalesSignature(inv);
}

/**
 * Only receipts that have BOTH confirmed payment (status === 'PAID')
 * AND the verified Production HOD digital signature
 * are allowed to enter Excel ledgers & TQM revenue/COPQ calculations.
 */
export function isScrapSaleConfirmedForExcel(
  inv?: ScrapSalesInvoice | null
): boolean {
  if (!inv) return false;
  return inv.status === 'PAID' && hasHodScrapSalesSignature(inv);
}

function readStoredLiveInvoices(): ScrapSalesInvoice[] {
  try {
    const raw = localStorage.getItem(SCRAP_SALES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((inv: unknown) => normalizeScrapSalesInvoice(inv))
      .filter(
        (inv): inv is ScrapSalesInvoice =>
          Boolean(inv) &&
          (!inv!.isHistoricalCsv || (inv!.upd || 0) > SCRAP_SALES_CSV_SEED_MAX_UPD)
      );
  } catch {
    return [];
  }
}

function readLocalInvoices(): ScrapSalesInvoice[] {
  return mergeInvoices(
    SEEDED_SCRAP_SALES_INVOICES.map((inv) => normalizeScrapSalesInvoice(inv) || inv),
    readStoredLiveInvoices()
  );
}

function saveLocalInvoices(items: ScrapSalesInvoice[]) {
  try {
    const persistable = items.filter(
      (inv) =>
        inv &&
        (!inv.isHistoricalCsv || (inv.upd || 0) > SCRAP_SALES_CSV_SEED_MAX_UPD)
    );
    localStorage.setItem(SCRAP_SALES_STORAGE_KEY, JSON.stringify(persistable));
  } catch {}
}

function getPendingIds(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SCRAP_SALES_PENDING_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string' && id) : [];
  } catch {
    return [];
  }
}

function addPendingId(id: string) {
  const q = getPendingIds();
  if (!q.includes(id)) {
    try {
      localStorage.setItem(SCRAP_SALES_PENDING_KEY, JSON.stringify([...q, id]));
    } catch {}
  }
}

function removePendingId(id: string) {
  const q = getPendingIds().filter((x) => x !== id);
  try {
    localStorage.setItem(SCRAP_SALES_PENDING_KEY, JSON.stringify(q));
  } catch {}
}

export function repairPendingScrapSalesQueues(): number {
  try {
    const raw = localStorage.getItem(SCRAP_SALES_PENDING_KEY);
    if (!raw) return 0;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue)) {
      localStorage.removeItem(SCRAP_SALES_PENDING_KEY);
      return 0;
    }
    const local = readLocalInvoices();
    const byId = new Map(local.map((inv) => [inv.id, inv]));
    const cleaned: string[] = [];
    const seen = new Set<string>();
    for (const id of queue) {
      if (typeof id !== 'string' || !id || seen.has(id)) continue;
      const found = byId.get(id);
      if (!found) continue;
      if (found.isHistoricalCsv && (!found.upd || found.upd <= SCRAP_SALES_CSV_SEED_MAX_UPD)) {
        continue;
      }
      if (found.sy && (!found.upd || found.sy >= found.upd)) continue;
      seen.add(id);
      cleaned.push(id);
    }
    if (cleaned.length !== queue.length) {
      localStorage.setItem(SCRAP_SALES_PENDING_KEY, JSON.stringify(cleaned));
    }
    return cleaned.length;
  } catch {
    return 0;
  }
}

function clearSyncedFromQueue(local: ScrapSalesInvoice[], remote: ScrapSalesInvoice[]) {
  const pending = getPendingIds();
  if (!pending.length) return;
  const localMap = new Map(local.map((inv) => [inv.id, inv]));
  const remoteMap = new Map(remote.map((inv) => [inv.id, inv]));
  pending.forEach((id) => {
    const r = remoteMap.get(id);
    const l = localMap.get(id);
    if (r && (!l || (r.upd || 0) >= (l.upd || 0))) {
      removePendingId(id);
    }
  });
}

function mergeInvoices(
  local: ScrapSalesInvoice[],
  remote: ScrapSalesInvoice[]
): ScrapSalesInvoice[] {
  const map: Record<string, ScrapSalesInvoice> = {};
  local.forEach((inv) => {
    if (inv?.id) map[inv.id] = inv;
  });
  remote.forEach((inv) => {
    if (!inv?.id) return;
    const ex = map[inv.id];
    if (!ex || (inv.upd || 0) >= (ex.upd || 0)) {
      map[inv.id] = inv;
    }
  });
  return Object.values(map).sort((a, b) => (b.upd || 0) - (a.upd || 0));
}

function queueMissingFromRemote(
  merged: ScrapSalesInvoice[],
  remote: ScrapSalesInvoice[]
): ScrapSalesInvoice[] {
  const remoteMap = new Map(remote.map((r) => [r.id, r]));
  let mutated = false;
  const next = merged.map((inv) => {
    if (!inv?.id) return inv;
    if (inv.isHistoricalCsv && (inv.upd || 0) <= SCRAP_SALES_CSV_SEED_MAX_UPD) {
      return inv;
    }
    const r = remoteMap.get(inv.id);
    if (!r || (inv.upd || 0) > (r.upd || 0)) {
      addPendingId(inv.id);
      if (inv.sy !== 0) {
        mutated = true;
        return { ...inv, sy: 0 };
      }
    }
    return inv;
  });
  return mutated ? next : merged;
}

export function getLocalScrapSalesInvoices(): ScrapSalesInvoice[] {
  return readLocalInvoices();
}

export function generateNextScrapReceiptNo(existing: ScrapSalesInvoice[], dateStr: string): string {
  const safeList = Array.isArray(existing) ? existing.filter(Boolean) : [];
  const compactDate = normalizeScrapDateYmd(dateStr, ymd(new Date())).replace(/-/g, '');
  const prefix = `REC-SCR-${compactDate}-`;
  let maxSeq = 0;
  safeList.forEach((i) => {
    const ref = normalizeScrapString(i?.receiptNo || i?.invoiceNo, '').trim();
    if (ref.startsWith(prefix)) {
      const seq = Number(ref.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  });
  const legacyCount = safeList.filter((i) =>
    normalizeScrapString(i?.invoiceNo, '').startsWith(`INV-SCR-${compactDate}-`)
  ).length;
  return `${prefix}${String(Math.max(maxSeq, legacyCount) + 1).padStart(3, '0')}`;
}

export function generateNextScrapInvoiceNo(existing: ScrapSalesInvoice[], dateStr: string): string {
  return generateNextScrapReceiptNo(existing, dateStr);
}

export async function saveScrapSalesInvoiceToFirebase(
  invoice: ScrapSalesInvoice,
  options?: { preserveUpd?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const normalizedInput = normalizeScrapSalesInvoice(invoice) || invoice;
  const safeDate = normalizeScrapDateYmd(normalizedInput.date, ymd(new Date())).trim().slice(0, 20);
  const rawRef = normalizeScrapString(
    normalizedInput.receiptNo ||
      normalizedInput.invoiceNo ||
      generateNextScrapReceiptNo(readLocalInvoices(), safeDate),
    ''
  )
    .trim()
    .slice(0, 60);
  const safeReceiptNo = rawRef.length >= 3 ? rawRef : `REC-SCR-${Date.now()}`;
  const safeBuyerName =
    normalizeScrapString(normalizedInput.buyerName, 'CASH / WALK-IN BUYER')
      .trim()
      .slice(0, 150) || 'CASH / WALK-IN BUYER';
  const hodSigned = hasHodScrapSalesSignature(normalizedInput);
  const enforcedStatus: 'ISSUED' | 'PAID' =
    normalizedInput.status === 'PAID' && hodSigned ? 'PAID' : 'ISSUED';

  const existingInvoices = readLocalInvoices();
  const prevInvoice = existingInvoices.find((inv) => inv.id === normalizedInput.id);
  const updated: ScrapSalesInvoice = {
    ...normalizedInput,
    receiptNo: safeReceiptNo,
    invoiceNo: safeReceiptNo,
    date: safeDate,
    buyerName: safeBuyerName,
    totalScrapQntyKg: Math.max(0, Number(normalizedInput.totalScrapQntyKg) || 0),
    totalNetKg: Math.max(0, Number(normalizedInput.totalNetKg) || 0),
    totalCost: Math.max(0, Number(normalizedInput.totalCost) || 0),
    status: enforcedStatus,
    paidConfirmedAt:
      enforcedStatus === 'PAID'
        ? normalizedInput.paidConfirmedAt || new Date().toISOString()
        : undefined,
    upd:
      options?.preserveUpd && normalizedInput.upd
        ? normalizedInput.upd
        : getSafeMonotonicUpd(prevInvoice?.upd),
    sy: 0,
  };

  const mergedLocal = mergeInvoices(existingInvoices, [updated]);
  saveLocalInvoices(mergedLocal);
  addPendingId(updated.id);
  notifyCloudSyncBus('scrap_sales');

  if (!isValidFirestoreDocId(updated.id)) {
    removePendingId(updated.id);
    return { ok: false, error: 'Invalid scrap invoice document ID' };
  }

  try {
    const syncTs = Math.max(Date.now(), updated.upd || 0);
    const payload = deepSanitizeForFirestore({ ...updated, sy: syncTs });
    await setDocOnlineWithAutoHeal(SCRAP_SALES_COLLECTION, updated.id, payload);
    clearFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION);
    removePendingId(updated.id);
    const latest = readLocalInvoices().map((inv) =>
      inv.id === updated.id ? ({ ...inv, sy: syncTs } as ScrapSalesInvoice) : inv
    );
    saveLocalInvoices(latest);
    notifyCloudSyncBus('scrap_sales');
    return { ok: true };
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION);
      ensureActiveStaffCloudClaim().catch(() => {});
      addPendingId(updated.id);
    } else if (isNonRetryableFirestoreError(err)) {
      removePendingId(updated.id);
    } else {
      addPendingId(updated.id);
    }
    return { ok: false, error: err?.message || 'Saved locally (offline)' };
  }
}

export function getScrapSalesPendingBreakdown(): { active: number; ruleBlocked: number } {
  const len = getPendingIds().length;
  return isFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION)
    ? { active: 0, ruleBlocked: len }
    : { active: len, ruleBlocked: 0 };
}

export async function flushPendingScrapSalesInvoices(): Promise<number> {
  repairPendingScrapSalesQueues();
  const ids = getPendingIds();
  if (!ids.length) return 0;
  if (!(await canAccessFirestorePath(SCRAP_SALES_COLLECTION, false))) return 0;
  const local = readLocalInvoices();
  let flushed = 0;
  for (const id of ids) {
    if (isFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION)) break;
    const found = local.find((inv) => inv.id === id);
    if (found) {
      const r = await saveScrapSalesInvoiceToFirebase(found, { preserveUpd: true });
      if (r.ok) flushed++;
    } else {
      removePendingId(id);
    }
  }
  return flushed;
}

export async function pollScrapSalesInvoices(): Promise<ScrapSalesInvoice[]> {
  try {
    await ensureFirebaseAuth();
    if (!(await canAccessFirestorePath(SCRAP_SALES_COLLECTION, false))) {
      return readLocalInvoices();
    }
    const snap = await getCollectionDocsServerFirst(collection(db, SCRAP_SALES_COLLECTION));
    clearFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION);
    const remote: ScrapSalesInvoice[] = [];
    snap.forEach((d) => {
      const normalized = normalizeScrapSalesInvoice(d.data(), d.id);
      if (normalized) {
        remote.push({ ...normalized, sy: normalized.sy || normalized.upd || 1 });
      }
    });
    const local = readLocalInvoices();
    const merged = queueMissingFromRemote(mergeInvoices(local, remote), remote);
    saveLocalInvoices(merged);
    clearSyncedFromQueue(local, remote);
    return merged;
  } catch (err: any) {
    if (isPermissionDeniedError(err)) {
      markFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION);
      ensureActiveStaffCloudClaim().catch(() => {});
    }
    return readLocalInvoices();
  }
}

export function subscribeScrapSalesInvoices(
  onUpdate: (invoices: ScrapSalesInvoice[]) => void
) {
  onUpdate(readLocalInvoices());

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
    if (!cancelled && (topic === 'scrap_sales' || topic === 'all')) {
      onUpdate(readLocalInvoices());
    }
  });

  const start = async () => {
    if (cancelled || listenerActive || starting) return;
    starting = true;
    try {
      await ensureFirebaseAuth().catch(() => false);
      if (cancelled) return;
      if (!(await canAccessFirestorePath(SCRAP_SALES_COLLECTION, false))) {
        scheduleRetry();
        return;
      }
      if (cancelled || listenerActive) return;
      listenerActive = true;
      unsub = onSnapshot(
        collection(db, SCRAP_SALES_COLLECTION),
        { includeMetadataChanges: true },
        (snap) => {
          clearFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION);
          const remote: ScrapSalesInvoice[] = [];
          snap.forEach((d) => {
            const normalized = normalizeScrapSalesInvoice(d.data(), d.id);
            if (normalized) {
              remote.push({
                ...normalized,
                sy: normalized.sy || normalized.upd || 1,
              });
            }
          });
          const local = readLocalInvoices();
          const mergedRaw = mergeInvoices(local, remote);
          const merged = !snap.metadata.fromCache
            ? queueMissingFromRemote(mergedRaw, remote)
            : mergedRaw;
          saveLocalInvoices(merged);
          clearSyncedFromQueue(local, remote);
          onUpdate(merged);

          if (!snap.metadata.fromCache) {
            notifyFirestoreServerAlive();
            flushPendingScrapSalesInvoices().catch(() => {});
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
            markFirestorePathBlockedByRules(SCRAP_SALES_COLLECTION);
            ensureActiveStaffCloudClaim().catch(() => {});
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
    flushPendingScrapSalesInvoices().catch(() => {});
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

export function buildScrapSalesExcelWorkbook(
  invoices: ScrapSalesInvoice[],
  dateLabel?: string
): { wb: XLSX.WorkBook; filename: string } {
  const safeInvoices = (Array.isArray(invoices) ? invoices : [])
    .map((inv) => normalizeScrapSalesInvoice(inv))
    .filter((inv): inv is ScrapSalesInvoice => Boolean(inv));
  const confirmedInvoices = safeInvoices.filter(isScrapSaleConfirmedForExcel);
  const wb = XLSX.utils.book_new();

  const summaryRows: any[][] = [
    ['LG PLAST — RECYCLING SCRAP SALES & RECEIPT LEDGER (HOD SIGNED + PAID ONLY)'],
    ['LG PLAST — Affordable / Durable / Complete'],
    [
      'Generated At:',
      new Date().toLocaleString(),
      'Confirmed Receipts in Excel:',
      confirmedInvoices.length,
      'Gate Rule:',
      'Only PAID + Production HOD Digital Signature Verified',
    ],
    [],
    [
      'Receipt No',
      'Date',
      'Buyer / Customer',
      'Buyer Phone',
      'Vehicle Reg',
      'Colour Net Sale (kg)',
      'Colour Cost ($)',
      'White Net Sale (kg)',
      'White Cost ($)',
      'Empty Bags Net Sale (kg)',
      'Empty Bags Cost ($)',
      'Cut Dust Net Sale (kg)',
      'Cut Dust Cost ($)',
      'Other / Misc (kg)',
      'Other / Misc Cost ($)',
      'TOTAL NET SALE (kg)',
      'TOTAL COST ($)',
      'Production HOD Signed',
      'Payment Confirmed By',
      'Payment Confirmed At',
      'Status',
      'Notes / Original Items',
    ],
  ];

  confirmedInvoices.forEach((inv) => {
    const items = inv.items || [];
    const col = items.find((i) => i.key === 'colour_scrap');
    const wht = items.find((i) => i.key === 'white_scrap');
    const bag = items.find((i) => i.key === 'empty_bags');
    const dust = items.find((i) => i.key === 'cut_dust');
    const other = items.find((i) => i.key === 'other_scrap');
    const paidAtText = normalizeScrapString(inv.paidConfirmedAt, '');
    summaryRows.push([
      inv.receiptNo || inv.invoiceNo,
      inv.date,
      inv.buyerName,
      inv.buyerPhone || '',
      inv.vehicleReg || '',
      col?.totalKg || 0,
      col?.totalCost || 0,
      wht?.totalKg || 0,
      wht?.totalCost || 0,
      bag?.totalKg || 0,
      bag?.totalCost || 0,
      dust?.totalKg || 0,
      dust?.totalCost || 0,
      other?.totalKg || 0,
      other?.totalCost || 0,
      inv.totalNetKg,
      inv.totalCost,
      inv.signatures?.approvedBy?.name || inv.paidConfirmedBy || 'Production HOD',
      inv.paidConfirmedBy || inv.signatures?.approvedBy?.name || 'Confirmed',
      paidAtText ? paidAtText.slice(0, 16).replace('T', ' ') : inv.date,
      inv.isHistoricalCsv ? 'PAID (CSV ARCHIVE)' : 'PAID (HOD SIGNED)',
      inv.notes || '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(summaryRows);
  ws['!cols'] = [
    { wch: 22 },
    { wch: 12 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 14 },
    { wch: 22 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 45 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Scrap_Sales_Receipts');
  return {
    wb,
    filename: `LGPLAST_Recycling_Scrap_Sales_${dateLabel || ymd(new Date())}.xlsx`,
  };
}

export async function exportScrapSalesExcelWorkbook(
  invoices: ScrapSalesInvoice[],
  dateLabel?: string,
  isAdmin: boolean = false
): Promise<string> {
  if (!isAdmin) return '';
  const confirmedInvoices = invoices.filter(isScrapSaleConfirmedForExcel);
  if (confirmedInvoices.length === 0) return '';
  const { wb, filename } = buildScrapSalesExcelWorkbook(confirmedInvoices, dateLabel);
  const out = await XLSX.writeAsync(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveFileBlob(filename, blob);
  return filename;
}

