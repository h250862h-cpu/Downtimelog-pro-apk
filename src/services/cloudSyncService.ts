import {
  auth,
  ensureActiveStaffCloudClaim,
  fetchPlantUsersDirectory,
  flushPendingPlantUsers,
  getPendingPlantUsersCount,
  isFirestorePathBlockedByRules,
  logoutUser,
  probeFirestoreCloudHealth,
  reconnectFirestoreNetwork,
  repairPendingPlantUsersQueue,
  resetFirestorePathAccessCache,
  withTimeout,
} from '../firebase';
import {
  DieselFuelRequest,
  DieselGrnRecord,
  DieselTankConfig,
  DispatchEntry,
  DowntimeEntry,
  GeneratorLog,
  PlantUserAccount,
  PowerCutLog,
  ProductionPlanItem,
  QualityTrialReport,
  ScrapSalesInvoice,
  SopMixingReport,
  SopProductionRecord,
  SopQcRecord,
  SopScrapRecord,
  SopShiftHandoverRecord,
  SpecialOrder,
  SpecialOrderFactoryProduction,
  SpecialOrderWhDispatch,
  TqmCapaRecord,
} from '../types';
import { ParsedAttendanceMessage, QCInspectionRecord } from '../types/attendance';
import {
  flushPendingAttendanceBatches,
  flushPendingQCLogs,
  getAttendanceAndQcPendingBreakdown,
  pollAttendanceBatches,
  pollQCLogs,
  repairPendingAttendanceQueues,
} from './attendanceStore';
import {
  flushPendingDieselData,
  getDieselPendingBreakdown,
  getLastDieselSyncError,
  pollDieselGrns,
  pollDieselRequests,
  pollDieselTank,
  repairPendingDieselQueues,
} from './dieselStore';
import {
  flushPendingDispatches,
  getLastDispatchSyncError,
  getPendingDispatchQueue,
  pollDispatchEntries,
  repairPendingDispatchQueue,
} from './dispatchStore';
import {
  flushPendingSyncQueue,
  getLastSyncError,
  getPendingSyncQueue,
  pollFirebaseEntries,
  pollMachineryConfig,
  repairPendingSyncQueue,
} from './downtimeStore';
import {
  flushPendingPowerGenData,
  getPowerGenPendingBreakdown,
  pollGeneratorLogs,
  pollPowerCutLogs,
  repairPendingPowerGenQueues,
} from './powerGenStore';
import {
  flushPendingProductionPlans,
  flushPendingUploadedBackgroundDispatches,
  getPlanningAndHistPendingBreakdown,
  pollProductionPlans,
  pollUploadedBackgroundDispatches,
  repairPendingPlanningQueues,
} from './productionPlanStore';
import {
  flushPendingQualityTrials,
  getQualityTrialsPendingBreakdown,
  pollQualityTrials,
  repairPendingQualityTrialQueues,
} from './qualityTrialStore';
import {
  flushAllPendingSopData,
  getSopPendingBreakdown,
  pollSopHandovers,
  pollSopMixing,
  pollSopProduction,
  pollSopQc,
  pollSopScrap,
  repairAllSopPendingQueues,
} from './sopStore';
import {
  flushPendingSpecialOrderData,
  getSpecialOrderPendingBreakdown,
  pollSpecialOrderProductions,
  pollSpecialOrders,
  pollSpecialOrderWhDispatches,
  repairPendingSpecialOrderQueues,
} from './specialOrderStore';
import {
  flushPendingScrapSalesInvoices,
  getScrapSalesPendingBreakdown,
  pollScrapSalesInvoices,
  repairPendingScrapSalesQueues,
} from './scrapSalesStore';
import {
  flushPendingTqmCapas,
  getTqmPendingBreakdown,
  pollTqmCapas,
  repairPendingTqmQueues,
} from './tqmStore';
import {
  flushPendingCatalogConfig,
  getCatalogPendingCount,
  pollProductsConfig,
  pollStaffConfig,
} from './catalogConfigStore';

export interface PendingSyncBreakdown {
  downtime: number;
  dispatch: number;
  sop: number;
  diesel: number;
  powerGen: number;
  planningAndHist: number;
  attendanceAndQc: number;
  specialOrders: number;
  qualityTrials: number;
  scrapSales: number;
  tqmCapas: number;
  plantUsers: number;
  ruleBlockedPending: number;
  totalPending: number;
}

export interface CloudSyncDiagnosticsResult {
  ok: boolean;
  checkedAtIso: string;
  latencyMs: number;
  authEmail: string | null;
  error?: string;
  flushedTotal: number;
  pendingBefore: PendingSyncBreakdown;
  pendingAfter: PendingSyncBreakdown;
  counts: {
    downtime: number;
    machines: number;
    dispatch: number;
    specialOrders: number;
    specialOrderProd: number;
    specialOrderWh: number;
    trials: number;
    scrapSales: number;
    tqmCapas: number;
    sopProd: number;
    sopQc: number;
    sopScrap: number;
    sopMixing: number;
    sopHandover: number;
    dieselReqs: number;
    dieselGrns: number;
    powerCuts: number;
    generatorLogs: number;
    plans: number;
    attendance: number;
    users: number;
  };
  data: {
    entries: DowntimeEntry[];
    machines: string[];
    dispatches: DispatchEntry[];
    sopProduction: SopProductionRecord[];
    sopQc: SopQcRecord[];
    sopScrap: SopScrapRecord[];
    sopMixing: SopMixingReport[];
    sopHandovers: SopShiftHandoverRecord[];
    histDispatches: DispatchEntry[];
    plans: ProductionPlanItem[];
    dieselTank: DieselTankConfig;
    dieselRequests: DieselFuelRequest[];
    dieselGrns: DieselGrnRecord[];
    powerCutLogs: PowerCutLog[];
    generatorLogs: GeneratorLog[];
    specialOrders: SpecialOrder[];
    specialOrderProductions: SpecialOrderFactoryProduction[];
    specialOrderWhDispatches: SpecialOrderWhDispatch[];
    qualityTrials: QualityTrialReport[];
    scrapSalesInvoices: ScrapSalesInvoice[];
    tqmCapas: TqmCapaRecord[];
    attendanceBatches: ParsedAttendanceMessage[];
    qcLogs: QCInspectionRecord[];
    plantUsers: PlantUserAccount[];
  };
}

/**
 * Automatically heals stuck pending-sync queues on any device:
 * removes SEED- entries, deleted/orphan IDs, duplicates, and items already marked synced.
 */
export function repairAllPendingSyncQueues(): number {
  const repairedTotal =
    repairPendingSyncQueue() +
    repairPendingDispatchQueue() +
    repairPendingAttendanceQueues() +
    repairAllSopPendingQueues() +
    repairPendingDieselQueues() +
    repairPendingPowerGenQueues() +
    repairPendingPlanningQueues() +
    repairPendingSpecialOrderQueues() +
    repairPendingQualityTrialQueues() +
    repairPendingScrapSalesQueues() +
    repairPendingTqmQueues() +
    repairPendingPlantUsersQueue();
  return repairedTotal;
}

export function getUnifiedPendingQueueBreakdown(): PendingSyncBreakdown {
  const downtimeRaw = getPendingSyncQueue().length;
  const downtime = isFirestorePathBlockedByRules('downtime_entries') ? 0 : downtimeRaw;
  const dispatchRaw = getPendingDispatchQueue().length;
  const dispatch = isFirestorePathBlockedByRules('dispatch_entries') ? 0 : dispatchRaw;
  const sopB = getSopPendingBreakdown();
  const dieselB = getDieselPendingBreakdown();
  const powerGenB = getPowerGenPendingBreakdown();
  const planHistB = getPlanningAndHistPendingBreakdown();
  const attQcB = getAttendanceAndQcPendingBreakdown();
  const specialB = getSpecialOrderPendingBreakdown();
  const trialsB = getQualityTrialsPendingBreakdown();
  const scrapSalesB = getScrapSalesPendingBreakdown();
  const tqmB = getTqmPendingBreakdown();
  const plantUsersRaw = getPendingPlantUsersCount();
  const plantUsers = isFirestorePathBlockedByRules('plant_users') ? 0 : plantUsersRaw;

  const ruleBlockedPending =
    (isFirestorePathBlockedByRules('downtime_entries') ? downtimeRaw : 0) +
    (isFirestorePathBlockedByRules('dispatch_entries') ? dispatchRaw : 0) +
    (isFirestorePathBlockedByRules('plant_users') ? plantUsersRaw : 0) +
    sopB.ruleBlocked +
    dieselB.ruleBlocked +
    powerGenB.ruleBlocked +
    planHistB.ruleBlocked +
    attQcB.ruleBlocked +
    specialB.ruleBlocked +
    trialsB.ruleBlocked +
    scrapSalesB.ruleBlocked +
    tqmB.ruleBlocked;

  return {
    downtime,
    dispatch,
    sop: sopB.active,
    diesel: dieselB.active,
    powerGen: powerGenB.active,
    planningAndHist: planHistB.active,
    attendanceAndQc: attQcB.active,
    specialOrders: specialB.active,
    qualityTrials: trialsB.active,
    scrapSales: scrapSalesB.active,
    tqmCapas: tqmB.active,
    plantUsers,
    ruleBlockedPending,
    totalPending:
      downtime +
      dispatch +
      sopB.active +
      dieselB.active +
      powerGenB.active +
      planHistB.active +
      attQcB.active +
      specialB.active +
      trialsB.active +
      scrapSalesB.active +
      tqmB.active +
      plantUsers +
      getCatalogPendingCount(),
  };
}

/**
 * Fast lightweight outbox flusher: runs ONLY when queued local changes exist.
 */
export async function flushAllPendingOutboxesFast(): Promise<{
  flushedTotal: number;
  pendingAfter: PendingSyncBreakdown;
}> {
  repairAllPendingSyncQueues();
  const before = getUnifiedPendingQueueBreakdown();
  if (before.totalPending === 0) {
    return { flushedTotal: 0, pendingAfter: before };
  }

  await reconnectFirestoreNetwork(false).catch(() => false);
  const flushCounts = await Promise.all([
    flushPendingSyncQueue().catch(() => 0),
    flushPendingDispatches().catch(() => 0),
    flushPendingAttendanceBatches().catch(() => 0),
    flushPendingQCLogs()
      .then((r) => r.success)
      .catch(() => 0),
    flushAllPendingSopData().catch(() => 0),
    flushPendingUploadedBackgroundDispatches().catch(() => 0),
    flushPendingProductionPlans().catch(() => 0),
    flushPendingDieselData().catch(() => 0),
    flushPendingPowerGenData().catch(() => 0),
    flushPendingSpecialOrderData().catch(() => 0),
    flushPendingQualityTrials().catch(() => 0),
    flushPendingScrapSalesInvoices().catch(() => 0),
    flushPendingTqmCapas().catch(() => 0),
    flushPendingPlantUsers().catch(() => 0),
    flushPendingCatalogConfig().catch(() => 0),
  ]);

  repairAllPendingSyncQueues();
  const pendingAfter = getUnifiedPendingQueueBreakdown();
  const flushedTotal = flushCounts.reduce((s, n) => s + (Number(n) || 0), 0);
  return { flushedTotal, pendingAfter };
}

let autoRetryTimer: ReturnType<typeof setTimeout> | null = null;
let autoRetryAttempts = 0;

/**
 * Clears transient cooldowns if requested, self-heals staff claims if blocked,
 * and flushes all pending outboxes automatically.
 */
export async function flushAllPendingOutboxesWithAutoHeal(
  forceResetCooldown: boolean = false
): Promise<{
  flushedTotal: number;
  pendingAfter: PendingSyncBreakdown;
}> {
  if (forceResetCooldown) {
    resetFirestorePathAccessCache();
    await ensureActiveStaffCloudClaim().catch(() => false);
  }
  return flushAllPendingOutboxesFast();
}

/**
 * Automatically retries uploading any queued or temporarily blocked offline/failed entries
 * without requiring the user to tap manual sync buttons.
 */
export function scheduleAutoOutboxRetry(delayMs: number = 1500): void {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (!auth.currentUser) return;
  const breakdown = getUnifiedPendingQueueBreakdown();
  if (breakdown.totalPending === 0 && breakdown.ruleBlockedPending === 0) {
    autoRetryAttempts = 0;
    return;
  }
  if (autoRetryTimer) return;
  autoRetryTimer = setTimeout(async () => {
    autoRetryTimer = null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!auth.currentUser) return;
    try {
      const currentBreakdown = getUnifiedPendingQueueBreakdown();
      const shouldReset = currentBreakdown.totalPending === 0 && currentBreakdown.ruleBlockedPending > 0;
      const res = await flushAllPendingOutboxesWithAutoHeal(shouldReset);
      const remaining = res.pendingAfter.totalPending + res.pendingAfter.ruleBlockedPending;
      if (remaining > 0 && autoRetryAttempts < 4) {
        autoRetryAttempts++;
        const nextDelay = Math.min(20000, 2500 * Math.pow(2, autoRetryAttempts - 1));
        scheduleAutoOutboxRetry(nextDelay);
      } else if (remaining === 0) {
        autoRetryAttempts = 0;
      }
    } catch {}
  }, delayMs);
}

/**
 * Forces a full Firestore network wake-up, auto-repairs stuck device outbox queues,
 * flushes all queued mobile/desktop offline writes across every plant module,
 * and pulls fresh server-side snapshots (`getDocsFromServer`).
 */
export async function runFullCloudSyncNow(
  forceRefresh: boolean = false
): Promise<CloudSyncDiagnosticsResult> {
  if (forceRefresh) {
    resetFirestorePathAccessCache();
  }
  repairAllPendingSyncQueues();
  const pendingBefore = getUnifiedPendingQueueBreakdown();
  await reconnectFirestoreNetwork(true).catch(() => false);
  const health = await probeFirestoreCloudHealth();

  const flushCounts = await Promise.all([
    flushPendingSyncQueue().catch(() => 0),
    flushPendingDispatches().catch(() => 0),
    flushPendingAttendanceBatches().catch(() => 0),
    flushPendingQCLogs()
      .then((r) => r.success)
      .catch(() => 0),
    flushAllPendingSopData().catch(() => 0),
    flushPendingUploadedBackgroundDispatches().catch(() => 0),
    flushPendingProductionPlans().catch(() => 0),
    flushPendingDieselData().catch(() => 0),
    flushPendingPowerGenData().catch(() => 0),
    flushPendingSpecialOrderData().catch(() => 0),
    flushPendingQualityTrials().catch(() => 0),
    flushPendingScrapSalesInvoices().catch(() => 0),
    flushPendingTqmCapas().catch(() => 0),
    flushPendingPlantUsers().catch(() => 0),
    flushPendingCatalogConfig().catch(() => 0),
  ]);
  const flushedTotal = flushCounts.reduce((s, n) => s + (Number(n) || 0), 0);

  const [
    entries,
    machines,
    dispatches,
    sopProduction,
    sopQc,
    sopScrap,
    sopMixing,
    sopHandovers,
    histDispatches,
    plans,
    dieselTank,
    dieselRequests,
    dieselGrns,
    powerCutLogs,
    generatorLogs,
    specialOrders,
    specialOrderProductions,
    specialOrderWhDispatches,
    qualityTrials,
    scrapSalesInvoices,
    tqmCapas,
    attendanceBatches,
    qcLogs,
    plantUsers,
  ] = await Promise.all([
    pollFirebaseEntries(),
    pollMachineryConfig(),
    pollDispatchEntries(),
    pollSopProduction(),
    pollSopQc(),
    pollSopScrap(),
    pollSopMixing(),
    pollSopHandovers(),
    pollUploadedBackgroundDispatches(),
    pollProductionPlans(),
    pollDieselTank(),
    pollDieselRequests(),
    pollDieselGrns(),
    pollPowerCutLogs(),
    pollGeneratorLogs(),
    pollSpecialOrders(),
    pollSpecialOrderProductions(),
    pollSpecialOrderWhDispatches(),
    pollQualityTrials(),
    pollScrapSalesInvoices(),
    pollTqmCapas(),
    pollAttendanceBatches(),
    pollQCLogs(),
    fetchPlantUsersDirectory(),
    pollProductsConfig(),
    pollStaffConfig(),
  ]);

  repairAllPendingSyncQueues();
  const pendingMid = getUnifiedPendingQueueBreakdown();
  let extraFlushed = 0;
  if (pendingMid.totalPending > 0 && health.ok) {
    const flushPass2 = await Promise.all([
      flushPendingSyncQueue().catch(() => 0),
      flushPendingDispatches().catch(() => 0),
      flushPendingAttendanceBatches().catch(() => 0),
      flushPendingQCLogs()
        .then((r) => r.success)
        .catch(() => 0),
      flushAllPendingSopData().catch(() => 0),
      flushPendingUploadedBackgroundDispatches().catch(() => 0),
      flushPendingProductionPlans().catch(() => 0),
      flushPendingDieselData().catch(() => 0),
      flushPendingPowerGenData().catch(() => 0),
      flushPendingSpecialOrderData().catch(() => 0),
      flushPendingQualityTrials().catch(() => 0),
      flushPendingScrapSalesInvoices().catch(() => 0),
      flushPendingTqmCapas().catch(() => 0),
      flushPendingPlantUsers().catch(() => 0),
      flushPendingCatalogConfig().catch(() => 0),
    ]);
    extraFlushed = flushPass2.reduce((s, n) => s + (Number(n) || 0), 0);
    repairAllPendingSyncQueues();
  }

  const totalFlushed = flushedTotal + extraFlushed;
  const pendingAfter = getUnifiedPendingQueueBreakdown();
  const storeErr =
    getLastSyncError() || getLastDispatchSyncError() || getLastDieselSyncError();
  const combinedErr = !health.ok ? health.error || storeErr || 'Cloud server unreachable' : storeErr || undefined;

  return {
    ok: health.ok && !storeErr,
    checkedAtIso: new Date().toISOString(),
    latencyMs: health.latencyMs,
    authEmail: health.authEmail,
    error: combinedErr,
    flushedTotal: totalFlushed,
    pendingBefore,
    pendingAfter,
    counts: {
      downtime: entries.length,
      machines: machines.length,
      dispatch: dispatches.length,
      specialOrders: specialOrders.length,
      specialOrderProd: specialOrderProductions.length,
      specialOrderWh: specialOrderWhDispatches.length,
      trials: qualityTrials.length,
      scrapSales: scrapSalesInvoices.length,
      tqmCapas: tqmCapas.length,
      sopProd: sopProduction.length,
      sopQc: sopQc.length,
      sopScrap: sopScrap.length,
      sopMixing: sopMixing.length,
      sopHandover: sopHandovers.length,
      dieselReqs: dieselRequests.length,
      dieselGrns: dieselGrns.length,
      powerCuts: powerCutLogs.length,
      generatorLogs: generatorLogs.length,
      plans: plans.length,
      attendance: attendanceBatches.length,
      users: plantUsers.length,
    },
    data: {
      entries,
      machines,
      dispatches,
      sopProduction,
      sopQc,
      sopScrap,
      sopMixing,
      sopHandovers,
      histDispatches,
      plans,
      dieselTank,
      dieselRequests,
      dieselGrns,
      powerCutLogs,
      generatorLogs,
      specialOrders,
      specialOrderProductions,
      specialOrderWhDispatches,
      qualityTrials,
      scrapSalesInvoices,
      tqmCapas,
      attendanceBatches,
      qcLogs,
      plantUsers,
    },
  };
}

/**
 * Flushes any queued offline/pending entries to Firestore while the user's Auth token
 * is still valid, then signs out and clears sensitive account/session caches.
 */
export async function flushOutboxesAndLogout(): Promise<void> {
  try {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      await withTimeout(flushAllPendingOutboxesFast(), 4500, 'Pre-logout sync flush timed out');
    }
  } catch {
    // Non-blocking fallback so offline sign-out still completes promptly
  }
  await logoutUser();
}
