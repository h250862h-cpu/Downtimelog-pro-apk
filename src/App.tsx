import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  Bell,
  BellRing,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  FlaskConical,
  Fuel,
  Inbox,
  LayoutDashboard,
  Layers,
  Lock,
  LogOut,
  Menu,
  Plus,
  Recycle,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { DieselPopupAlert, DieselSubTab } from './components/DieselPopupAlert';
import {
  DispatchPopupAlert,
  DispatchSubStage,
  getActiveDispatchScheduleSlot,
  getCompletedDispatchSchedSlots,
} from './components/DispatchPopupAlert';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LgplastLogo } from './components/LgplastLogo';
import { LoginGate } from './components/LoginGate';
import { OperationsPopupAlert } from './components/OperationsPopupAlert';
import { PWAInstallModal } from './components/PWAInstallModal';
import type { QualityTrialSubTab } from './components/QualityTrialView';
import {
  ActiveScheduleSlot,
  getActiveWeightOutputSlot,
  getCompletedWeightSlots,
  getNextWeightOutputSlot,
  ShiftWeightOutputPopupAlert,
} from './components/ShiftWeightOutputPopupAlert';
import { SignedCertificateModal } from './components/SignedCertificateModal';
import { SopPopupAlert, SopSubTab } from './components/SopPopupAlert';
import { SpecialOrderPopupAlert } from './components/SpecialOrderPopupAlert';
import type { SpecialOrderSubTab } from './components/SpecialOrdersView';
import type { TqmSubTab } from './components/TqmSystemView';

const AttendanceLoggerApp = lazy(() =>
  import('./components/AttendanceLoggerApp').then((m) => ({ default: m.AttendanceLoggerApp }))
);
const DailyHoursView = lazy(() =>
  import('./components/DailyHoursView').then((m) => ({ default: m.DailyHoursView }))
);
const DieselBowserView = lazy(() =>
  import('./components/DieselBowserView').then((m) => ({ default: m.DieselBowserView }))
);
const DispatchSystemView = lazy(() =>
  import('./components/DispatchSystemView').then((m) => ({ default: m.DispatchSystemView }))
);
const LogDowntimeView = lazy(() =>
  import('./components/LogDowntimeView').then((m) => ({ default: m.LogDowntimeView }))
);
const MachineStatusBoard = lazy(() =>
  import('./components/MachineStatusBoard').then((m) => ({ default: m.MachineStatusBoard }))
);
const PeriodProductionReportView = lazy(() =>
  import('./components/PeriodProductionReportView').then((m) => ({
    default: m.PeriodProductionReportView,
  }))
);
const PeriodReportView = lazy(() =>
  import('./components/PeriodReportView').then((m) => ({ default: m.PeriodReportView }))
);
const PowerCutAndGeneratorView = lazy(() =>
  import('./components/PowerCutAndGeneratorView').then((m) => ({
    default: m.PowerCutAndGeneratorView,
  }))
);
const ProductionPlanningView = lazy(() =>
  import('./components/ProductionPlanningView').then((m) => ({
    default: m.ProductionPlanningView,
  }))
);
const QualityTrialView = lazy(() =>
  import('./components/QualityTrialView').then((m) => ({ default: m.QualityTrialView }))
);
const ScrapSalesView = lazy(() =>
  import('./components/ScrapSalesView').then((m) => ({ default: m.ScrapSalesView }))
);
const SopFloorApkView = lazy(() =>
  import('./components/SopFloorApkView').then((m) => ({ default: m.SopFloorApkView }))
);
const SpecialOrdersView = lazy(() =>
  import('./components/SpecialOrdersView').then((m) => ({ default: m.SpecialOrdersView }))
);
const SyncAndMachinesView = lazy(() =>
  import('./components/SyncAndMachinesView').then((m) => ({ default: m.SyncAndMachinesView }))
);
const TqmSystemView = lazy(() =>
  import('./components/TqmSystemView').then((m) => ({ default: m.TqmSystemView }))
);
import polymerWatermarkImg from './assets/images/polymer_3d_watermark_1795109115357.jpg';
import {
  auth,
  completeGoogleRedirectSignIn,
  ensureActiveStaffCloudClaim,
  ensureFirebaseAuth,
  fetchPlantUsersDirectory,
  getActiveSessionUser,
  getLocalPlantUsers,
  isPrimaryAdminEmail,
  PRIMARY_ADMIN_EMAIL,
  probeFirestoreCloudHealth,
  reconnectFirestoreNetwork,
  resetFirestorePathAccessCache,
  resolveUserPermissions,
  setActiveSessionUser,
  subscribeCloudSyncBus,
  subscribePlantUsers,
  testConnection,
  withTimeout,
} from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  getLocalAttendanceBatch,
  getLocalQCLogs,
  subscribeAttendanceBatches,
  subscribeQCLogs,
} from './services/attendanceStore';
import {
  getLocalDieselGrns,
  getLocalDieselRequests,
  getLocalDieselTank,
  normalizeDieselGrn,
  normalizeDieselRequest,
  subscribeDieselGrns,
  subscribeDieselRequests,
  subscribeDieselTank,
} from './services/dieselStore';
import { getStoredDispatches, subscribeDispatchEntries } from './services/dispatchStore';
import { dtl, ymd } from './services/downtimeCalc';
import {
  getActiveMachines,
  getCurrentReporterName,
  getLastSyncError,
  getStoredEntries,
  isUserAdmin,
  saveStoredEntries,
  setCurrentReporterName,
  subscribeFirebaseEntries,
  subscribeMachineryConfig,
  syncEntryToFirebase,
} from './services/downtimeStore';
import {
  subscribeProductsConfig,
  subscribeStaffConfig,
} from './services/catalogConfigStore';
import {
  getLocalProductionPlans,
  getLocalUploadedBackgroundDispatches,
  mergeAllDispatchesWithBackground,
  subscribeProductionPlans,
  subscribeUploadedBackgroundDispatches,
} from './services/productionPlanStore';
import {
  getLocalSopHandovers,
  getLocalSopMixingReports,
  getLocalSopProductionLogs,
  getLocalSopQcChecks,
  getLocalSopScrapRecords,
  subscribeSopHandovers,
  subscribeSopMixing,
  subscribeSopProduction,
  subscribeSopQc,
  subscribeSopScrap,
} from './services/sopStore';
import {
  getLocalGeneratorLogs,
  getLocalPowerCutLogs,
  subscribeGeneratorLogs,
  subscribePowerCutLogs,
} from './services/powerGenStore';
import {
  getLocalQualityTrials,
  subscribeQualityTrials,
} from './services/qualityTrialStore';
import {
  getLocalScrapSalesInvoices,
  normalizeScrapSalesInvoice,
  subscribeScrapSalesInvoices,
} from './services/scrapSalesStore';
import {
  getLocalTqmCapas,
  subscribeTqmCapas,
} from './services/tqmStore';
import { updateBackgroundExcelDataset } from './services/backgroundExcelService';
import {
  getLocalSpecialOrderProductions,
  getLocalSpecialOrders,
  getLocalSpecialOrderWhDispatches,
  subscribeSpecialOrderProductions,
  subscribeSpecialOrders,
  subscribeSpecialOrderWhDispatches,
} from './services/specialOrderStore';
import {
  CloudSyncDiagnosticsResult,
  flushAllPendingOutboxesFast,
  flushAllPendingOutboxesWithAutoHeal,
  flushOutboxesAndLogout,
  getUnifiedPendingQueueBreakdown,
  repairAllPendingSyncQueues,
  runFullCloudSyncNow,
  scheduleAutoOutboxRetry,
} from './services/cloudSyncService';
import {
  checkForLiveServerUpdate,
  getCanonicalSharedAppUrl,
} from './services/appUpdateChecker';
import {
  ensurePushServiceWorkerRegistration,
  evaluateAndDispatchPushNotifications,
  getPushPermissionStatus,
  isPushSoundEnabled,
  OsPushNavigationPayload,
  requestPhonePushPermission,
  sendTestPhonePushNotification,
  setPushSoundEnabled,
  updateAppBadgeCount,
} from './services/pushNotifications';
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
  ZERO_PERMISSIONS,
} from './types';
import { ParsedAttendanceMessage, QCInspectionRecord } from './types/attendance';

export type DowntimeTab =
  | 'status'
  | 'log'
  | 'daily'
  | 'dispatch'
  | 'special_orders'
  | 'prod_planning'
  | 'diesel'
  | 'power_gen'
  | 'sop_overview'
  | 'sop_production'
  | 'sop_qc'
  | 'quality_trials'
  | 'tqm'
  | 'sop_scrap'
  | 'sop_recycling'
  | 'scrap_sales'
  | 'sop_mixing'
  | 'sop_handover'
  | 'attendance'
  | 'prod_report'
  | 'rep'
  | 'data';

const SOP_TAB_TO_SUBTAB: Partial<Record<DowntimeTab, SopSubTab>> = {
  sop_overview: 'overview',
  sop_production: 'production',
  sop_qc: 'qc',
  sop_scrap: 'scrap_send',
  sop_recycling: 'recycling',
  sop_mixing: 'mixing',
  sop_handover: 'handover',
};

const SUBTAB_TO_SOP_TAB: Record<SopSubTab, DowntimeTab> = {
  overview: 'sop_overview',
  production: 'sop_production',
  qc: 'sop_qc',
  scrap_send: 'sop_scrap',
  recycling: 'sop_recycling',
  mixing: 'sop_mixing',
  handover: 'sop_handover',
};

function safeInit<T>(fn: () => T, fallback: T): T {
  try {
    const val = fn();
    return val === undefined || val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();

  // Auth State (supports FirebaseUser and local verified PlantSessionUser)
  const [user, setUser] = useState<{
    uid: string;
    email: string | null;
    displayName: string | null;
    role?: string;
  } | null>(() => safeInit(() => getActiveSessionUser(), null));
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [plantUsers, setPlantUsers] = useState<PlantUserAccount[]>(() =>
    safeInit(() => getLocalPlantUsers(), [])
  );

  // Active Navigation Tab & Sub-stage Navigation
  const [activeDowntimeTab, setActiveDowntimeTab] = useState<DowntimeTab>('status');
  const [requestedDispatchStage, setRequestedDispatchStage] = useState<DispatchSubStage | null>(null);
  const [requestedDieselSubTab, setRequestedDieselSubTab] = useState<DieselSubTab | null>(null);
  const [requestedPowerGenSubTab, setRequestedPowerGenSubTab] = useState<'power_cuts' | 'generator'>(
    'power_cuts'
  );
  const [requestedSpecialOrderSubTab, setRequestedSpecialOrderSubTab] =
    useState<SpecialOrderSubTab | null>(null);
  const [requestedQualityTrialSubTab, setRequestedQualityTrialSubTab] =
    useState<QualityTrialSubTab | null>(null);
  const [requestedTqmSubTab, setRequestedTqmSubTab] =
    useState<TqmSubTab | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Core Data State - Machinery Downtime, Dispatch, Special Orders, Quality Trials, Planning, Diesel, Power Cut & Generator, SOP Floor & Attendance
  const [machines, setMachines] = useState<string[]>(() => safeInit(() => getActiveMachines(), []));
  const [entries, setEntries] = useState<DowntimeEntry[]>(() =>
    safeInit(() => getStoredEntries(), [])
  );
  const [dispatchEntries, setDispatchEntries] = useState<DispatchEntry[]>(() =>
    safeInit(() => getStoredDispatches(), [])
  );
  const [uploadedBackgroundDispatches, setUploadedBackgroundDispatches] = useState<DispatchEntry[]>(
    () => safeInit(() => getLocalUploadedBackgroundDispatches(), [])
  );
  const [monthlyPlans, setMonthlyPlans] = useState<ProductionPlanItem[]>(() =>
    safeInit(() => getLocalProductionPlans(), [])
  );
  const [specialOrders, setSpecialOrders] = useState<SpecialOrder[]>(() =>
    safeInit(() => getLocalSpecialOrders(), [])
  );
  const [specialOrderProductions, setSpecialOrderProductions] = useState<
    SpecialOrderFactoryProduction[]
  >(() => safeInit(() => getLocalSpecialOrderProductions(), []));
  const [specialOrderWhDispatches, setSpecialOrderWhDispatches] = useState<
    SpecialOrderWhDispatch[]
  >(() => safeInit(() => getLocalSpecialOrderWhDispatches(), []));
  const [qualityTrials, setQualityTrials] = useState<QualityTrialReport[]>(() =>
    safeInit(() => getLocalQualityTrials(), [])
  );
  const [dieselTank, setDieselTank] = useState<DieselTankConfig>(() =>
    safeInit(() => getLocalDieselTank(), {
      id: 'main_bowser',
      tankName: 'Main Diesel Bowser Tank',
      capacityLitres: 15000,
      currentLevelLitres: 0,
      currentMeterReading: 0,
      totalReceivedLitres: 0,
      totalIssuedLitres: 0,
      lastUpdatedAt: '',
      lastUpdatedBy: 'System',
      upd: 0,
    })
  );
  const [dieselRequests, setDieselRequests] = useState<DieselFuelRequest[]>(() =>
    safeInit(() => getLocalDieselRequests(), [])
  );
  const [dieselGrns, setDieselGrns] = useState<DieselGrnRecord[]>(() =>
    safeInit(() => getLocalDieselGrns(), [])
  );
  const [powerCutLogs, setPowerCutLogs] = useState<PowerCutLog[]>(() =>
    safeInit(() => getLocalPowerCutLogs(), [])
  );
  const [generatorLogs, setGeneratorLogs] = useState<GeneratorLog[]>(() =>
    safeInit(() => getLocalGeneratorLogs(), [])
  );
  const [sopProductionLogs, setSopProductionLogs] = useState<SopProductionRecord[]>(() =>
    safeInit(() => getLocalSopProductionLogs(), [])
  );
  const [sopQcChecks, setSopQcChecks] = useState<SopQcRecord[]>(() =>
    safeInit(() => getLocalSopQcChecks(), [])
  );
  const [sopScrapPipeline, setSopScrapPipeline] = useState<SopScrapRecord[]>(() =>
    safeInit(() => getLocalSopScrapRecords(), [])
  );
  const [sopMixingReports, setSopMixingReports] = useState<SopMixingReport[]>(() =>
    safeInit(() => getLocalSopMixingReports(), [])
  );
  const [sopHandovers, setSopHandovers] = useState<SopShiftHandoverRecord[]>(() =>
    safeInit(() => getLocalSopHandovers(), [])
  );
  const [attendanceBatch, setAttendanceBatch] = useState<ParsedAttendanceMessage[]>(() =>
    safeInit(() => getLocalAttendanceBatch(), [])
  );
  const [qcLogs, setQcLogs] = useState<QCInspectionRecord[]>(() =>
    safeInit(() => getLocalQCLogs(), [])
  );
  const [scrapSalesInvoices, setScrapSalesInvoices] = useState<ScrapSalesInvoice[]>(() =>
    safeInit(() => getLocalScrapSalesInvoices(), [])
  );
  const [tqmCapas, setTqmCapas] = useState<TqmCapaRecord[]>(() =>
    safeInit(() => getLocalTqmCapas(), [])
  );
  const [ackedPopupKeys, setAckedPopupKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('lgplast_acked_popups_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [snoozedPopupMap, setSnoozedPopupMap] = useState<Record<string, number>>({});
  const [popupClockNow, setPopupClockNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setPopupClockNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const dismissedPopupKeys = useMemo(
    () => [
      ...ackedPopupKeys,
      ...Object.entries(snoozedPopupMap)
        .filter(([, until]) => until > popupClockNow)
        .map(([k]) => k),
    ],
    [ackedPopupKeys, snoozedPopupMap, popupClockNow]
  );

  const snoozePopupKey = (key: string) => {
    if (key.startsWith('ACK_')) {
      setAckedPopupKeys((prev) => {
        if (prev.includes(key)) return prev;
        const next = [...prev, key].slice(-400);
        try {
          localStorage.setItem('lgplast_acked_popups_v1', JSON.stringify(next));
        } catch {}
        return next;
      });
      return;
    }
    const until = Date.now() + 5 * 60 * 1000;
    setSnoozedPopupMap((prev) => ({ ...prev, [key]: until }));
  };

  const allDispatchesWithBackground = useMemo(
    () =>
      safeInit(
        () => mergeAllDispatchesWithBackground(dispatchEntries, uploadedBackgroundDispatches),
        dispatchEntries
      ),
    [dispatchEntries, uploadedBackgroundDispatches]
  );

  const [currentReporter, setCurrentReporter] = useState<string>(() =>
    safeInit(() => {
      const s = getActiveSessionUser();
      return s?.displayName || getCurrentReporterName();
    }, 'OPERATOR')
  );
  const [prefilledMachine, setPrefilledMachine] = useState<string>('');

  // Firebase Sync Status & Pending Queue (Across ALL App Modules)
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline' | 'error'>('synced');
  const [syncStatusMsg, setSyncStatusMsg] = useState<string>('Sync initialized');
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    safeInit(() => {
      repairAllPendingSyncQueues();
      return getUnifiedPendingQueueBreakdown().totalPending;
    }, 0)
  );

  // Modals & Message Box
  const [isMessageBoxOpen, setIsMessageBoxOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [certificateEntry, setCertificateEntry] = useState<DowntimeEntry | null>(null);
  const [isCertificateModalOpen, setIsCertificateModalOpen] = useState(false);
  const [manualWeightCheckSlot, setManualWeightCheckSlot] = useState<ActiveScheduleSlot | null>(
    null
  );

  // Link copy toast
  const [copiedLink, setCopiedLink] = useState(false);

  // Phone OS Push Notification State
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getPushPermissionStatus()
  );
  const [pushSoundOn, setPushSoundOn] = useState<boolean>(() => isPushSoundEnabled());
  const [pushBannerDismissed, setPushBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem('lgplast_push_banner_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [pushClockTick, setPushClockTick] = useState<number>(() => Date.now());
  const [pushTestStatus, setPushTestStatus] = useState<string | null>(null);

  // Formal Display Background Theme Selector (Default: Formal White; changeable via dropdown)
  const DISPLAY_THEMES = [
    {
      id: 'white',
      label: 'Formal White',
      swatchClass: 'bg-slate-50 border-slate-300',
      bgClass: 'bg-[#F8FAFC] text-slate-900',
      isDarkCanvas: false,
      headerBg: 'bg-[#E8EEF6]/95 border-[#C4D4E6] text-slate-900',
      headerTitleText: 'text-[#0F1E36]',
      headerSubtleText: 'text-slate-600',
      headerDivider: 'border-[#B4C6DC]',
      headerBtnClass: 'border-[#B4C6DC] bg-[#DCE6F3] hover:bg-[#D0DDEE] text-slate-800',
      headerLogoutBtnClass: 'text-slate-700 hover:bg-[#D3DFEE] hover:text-rose-700',
      displayBarClass: 'border-[#BDD0E4] bg-[#E8EEF6]/95 text-slate-800',
      displayLabelText: 'text-slate-700',
      selectClass: 'border-[#B4C6DC] bg-[#F4F7FB] text-slate-900 focus:border-[#0F1E36] focus:ring-[#0F1E36]',
      mobileNavIdleClass: 'border-[#B4C6DC] bg-[#E8EEF6] text-slate-800 hover:bg-[#DCE6F3]',
      bannerClass: 'border-[#BDD0E4] bg-[#E8EEF6]/95 text-slate-900',
      bannerSubText: 'text-slate-700',
      sidebarBg: 'bg-[#E2EAF4] border-[#BDD0E4] text-slate-900',
      sidebarCard: 'border-[#B4C6DC] bg-[#D3DFEE]',
      sidebarGroupText: 'text-slate-700',
      sidebarItemIdle: 'border-transparent text-slate-900 hover:bg-[#D3DFEE]',
      sidebarIconIdle: 'bg-[#D3DFEE] text-[#0F1E36]',
      sidebarItemActive: 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs',
      sidebarSubtleText: 'text-slate-700',
      sidebarBorderTop: 'border-[#BDD0E4]',
      dividerClass: 'bg-[#C4D4E6] border-x border-[#A8BCD4]',
    },
    {
      id: 'cream',
      label: 'Formal Cream',
      swatchClass: 'bg-[#FAF6EE] border-amber-200',
      bgClass: 'bg-[#FAF6EE] text-slate-900',
      isDarkCanvas: false,
      headerBg: 'bg-[#EFE5D2]/95 border-[#D2C19E] text-stone-900',
      headerTitleText: 'text-[#1C160C]',
      headerSubtleText: 'text-stone-700',
      headerDivider: 'border-[#C2AE85]',
      headerBtnClass: 'border-[#C2AE85] bg-[#E6DAC0] hover:bg-[#DDD0B2] text-stone-900',
      headerLogoutBtnClass: 'text-stone-700 hover:bg-[#DFD0B2] hover:text-rose-700',
      displayBarClass: 'border-[#CBB994] bg-[#EFE5D2]/95 text-stone-900',
      displayLabelText: 'text-stone-700',
      selectClass: 'border-[#C2AE85] bg-[#F7F1E4] text-stone-900 focus:border-[#0F1E36] focus:ring-[#0F1E36]',
      mobileNavIdleClass: 'border-[#C2AE85] bg-[#EFE5D2] text-stone-900 hover:bg-[#E6DAC0]',
      bannerClass: 'border-[#CBB994] bg-[#EFE5D2]/95 text-stone-900',
      bannerSubText: 'text-stone-700',
      sidebarBg: 'bg-[#EBE0C9] border-[#CBB994] text-slate-900',
      sidebarCard: 'border-[#C2AE85] bg-[#DFD0B2]',
      sidebarGroupText: 'text-slate-800',
      sidebarItemIdle: 'border-transparent text-slate-900 hover:bg-[#DFD0B2]',
      sidebarIconIdle: 'bg-[#DFD0B2] text-[#0F1E36]',
      sidebarItemActive: 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs',
      sidebarSubtleText: 'text-slate-700',
      sidebarBorderTop: 'border-[#CBB994]',
      dividerClass: 'bg-[#D7C4A0] border-x border-[#BEA87D]',
    },
    {
      id: 'pearl',
      label: 'Executive Pearl',
      swatchClass: 'bg-slate-200 border-slate-300',
      bgClass: 'bg-[#E2E8F0] text-slate-900',
      isDarkCanvas: false,
      headerBg: 'bg-[#D2DCE9]/95 border-[#ACBBD0] text-slate-900',
      headerTitleText: 'text-[#0F1E36]',
      headerSubtleText: 'text-slate-700',
      headerDivider: 'border-[#9BB0C7]',
      headerBtnClass: 'border-[#9BB0C7] bg-[#C5D2E2] hover:bg-[#B8C7DA] text-slate-900',
      headerLogoutBtnClass: 'text-slate-700 hover:bg-[#BCC9DA] hover:text-rose-700',
      displayBarClass: 'border-[#A6B7CC] bg-[#D2DCE9]/95 text-slate-900',
      displayLabelText: 'text-slate-700',
      selectClass: 'border-[#9BB0C7] bg-[#E8EEF5] text-slate-900 focus:border-[#0F1E36] focus:ring-[#0F1E36]',
      mobileNavIdleClass: 'border-[#9BB0C7] bg-[#D2DCE9] text-slate-900 hover:bg-[#C5D2E2]',
      bannerClass: 'border-[#A6B7CC] bg-[#D2DCE9]/95 text-slate-900',
      bannerSubText: 'text-slate-700',
      sidebarBg: 'bg-[#CAD5E3] border-[#A6B7CC] text-slate-900',
      sidebarCard: 'border-[#9BB0C7] bg-[#BCC9DA]',
      sidebarGroupText: 'text-slate-700',
      sidebarItemIdle: 'border-transparent text-slate-900 hover:bg-[#BCC9DA]',
      sidebarIconIdle: 'bg-[#BCC9DA] text-[#0F1E36]',
      sidebarItemActive: 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs',
      sidebarSubtleText: 'text-slate-700',
      sidebarBorderTop: 'border-[#A6B7CC]',
      dividerClass: 'bg-[#B3C2D6] border-x border-[#99ACC4]',
    },
    {
      id: 'formal_slate',
      label: 'Formal Slate',
      swatchClass: 'bg-[#D8E1EC] border-slate-400',
      bgClass: 'bg-[#D8E1EC] text-slate-900',
      isDarkCanvas: false,
      headerBg: 'bg-[#C6D3E4]/95 border-[#A0B4CE] text-slate-900',
      headerTitleText: 'text-[#0F1E36]',
      headerSubtleText: 'text-slate-700',
      headerDivider: 'border-[#8FA5C2]',
      headerBtnClass: 'border-[#8FA5C2] bg-[#B9C8DC] hover:bg-[#ACC0D7] text-slate-900',
      headerLogoutBtnClass: 'text-slate-800 hover:bg-[#B1C1D7] hover:text-rose-700',
      displayBarClass: 'border-[#9BB0CA] bg-[#C6D3E4]/95 text-slate-900',
      displayLabelText: 'text-slate-800',
      selectClass: 'border-[#8FA5C2] bg-[#DCE4F0] text-slate-900 focus:border-[#0F1E36] focus:ring-[#0F1E36]',
      mobileNavIdleClass: 'border-[#8FA5C2] bg-[#C6D3E4] text-slate-900 hover:bg-[#B9C8DC]',
      bannerClass: 'border-[#9BB0CA] bg-[#C6D3E4]/95 text-slate-900',
      bannerSubText: 'text-slate-800',
      sidebarBg: 'bg-[#C0CDE0] border-[#9BB0CA] text-slate-900',
      sidebarCard: 'border-[#8FA5C2] bg-[#B1C1D7]',
      sidebarGroupText: 'text-slate-800',
      sidebarItemIdle: 'border-transparent text-slate-900 hover:bg-[#B1C1D7]',
      sidebarIconIdle: 'bg-[#B1C1D7] text-[#0F1E36]',
      sidebarItemActive: 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs',
      sidebarSubtleText: 'text-slate-800',
      sidebarBorderTop: 'border-[#9BB0CA]',
      dividerClass: 'bg-[#A7B9D2] border-x border-[#8B9FB9]',
    },
    {
      id: 'steel_slate',
      label: 'Steel Slate',
      swatchClass: 'bg-[#CBD5E1] border-slate-400',
      bgClass: 'bg-[#CBD5E1] text-slate-900',
      isDarkCanvas: false,
      headerBg: 'bg-[#BAC7D8]/95 border-[#93A6BD] text-slate-900',
      headerTitleText: 'text-[#0F1E36]',
      headerSubtleText: 'text-slate-800',
      headerDivider: 'border-[#8297B0]',
      headerBtnClass: 'border-[#8297B0] bg-[#ACBBD0] hover:bg-[#9FB0C7] text-slate-900',
      headerLogoutBtnClass: 'text-slate-800 hover:bg-[#A3B3C7] hover:text-rose-700',
      displayBarClass: 'border-[#8EA1B8] bg-[#BAC7D8]/95 text-slate-900',
      displayLabelText: 'text-slate-800',
      selectClass: 'border-[#8297B0] bg-[#D1DBE7] text-slate-900 focus:border-[#0F1E36] focus:ring-[#0F1E36]',
      mobileNavIdleClass: 'border-[#8297B0] bg-[#BAC7D8] text-slate-900 hover:bg-[#ACBBD0]',
      bannerClass: 'border-[#8EA1B8] bg-[#BAC7D8]/95 text-slate-900',
      bannerSubText: 'text-slate-800',
      sidebarBg: 'bg-[#B2C0D2] border-[#8EA1B8] text-slate-900',
      sidebarCard: 'border-[#8297B0] bg-[#A3B3C7]',
      sidebarGroupText: 'text-slate-800',
      sidebarItemIdle: 'border-transparent text-slate-900 hover:bg-[#A3B3C7]',
      sidebarIconIdle: 'bg-[#A3B3C7] text-[#0F1E36]',
      sidebarItemActive: 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs',
      sidebarSubtleText: 'text-slate-800',
      sidebarBorderTop: 'border-[#8EA1B8]',
      dividerClass: 'bg-[#99ABC1] border-x border-[#7E92AB]',
    },
    {
      id: 'linen',
      label: 'Warm Linen',
      swatchClass: 'bg-[#F5F1E8] border-stone-300',
      bgClass: 'bg-[#F5F1E8] text-slate-900',
      isDarkCanvas: false,
      headerBg: 'bg-[#E8E1D3]/95 border-[#C7BCA6] text-stone-900',
      headerTitleText: 'text-[#1C160C]',
      headerSubtleText: 'text-stone-700',
      headerDivider: 'border-[#B6A98F]',
      headerBtnClass: 'border-[#B6A98F] bg-[#DED5C4] hover:bg-[#D3C9B5] text-stone-900',
      headerLogoutBtnClass: 'text-stone-700 hover:bg-[#D6CCB8] hover:text-rose-700',
      displayBarClass: 'border-[#C1B69F] bg-[#E8E1D3]/95 text-stone-900',
      displayLabelText: 'text-stone-700',
      selectClass: 'border-[#B6A98F] bg-[#F2ECE0] text-stone-900 focus:border-[#0F1E36] focus:ring-[#0F1E36]',
      mobileNavIdleClass: 'border-[#B6A98F] bg-[#E8E1D3] text-stone-900 hover:bg-[#DED5C4]',
      bannerClass: 'border-[#C1B69F] bg-[#E8E1D3]/95 text-stone-900',
      bannerSubText: 'text-stone-700',
      sidebarBg: 'bg-[#E2DACA] border-[#C1B69F] text-slate-900',
      sidebarCard: 'border-[#B6A98F] bg-[#D6CCB8]',
      sidebarGroupText: 'text-slate-800',
      sidebarItemIdle: 'border-transparent text-slate-900 hover:bg-[#D6CCB8]',
      sidebarIconIdle: 'bg-[#D6CCB8] text-[#0F1E36]',
      sidebarItemActive: 'bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs',
      sidebarSubtleText: 'text-slate-700',
      sidebarBorderTop: 'border-[#C1B69F]',
      dividerClass: 'bg-[#CBC0A8] border-x border-[#B3A58A]',
    },
    {
      id: 'navy',
      label: 'Executive Navy',
      swatchClass: 'bg-[#0F1E36] border-slate-600',
      bgClass: 'bg-[#0F172A] text-slate-100',
      isDarkCanvas: true,
      headerBg: 'bg-[#0A1426]/95 border-[#1E3A5F] text-slate-100',
      headerTitleText: 'text-white',
      headerSubtleText: 'text-slate-300',
      headerDivider: 'border-[#1E3A5F]',
      headerBtnClass: 'border-[#264673] bg-[#122442] hover:bg-[#193054] text-slate-100',
      headerLogoutBtnClass: 'text-slate-300 hover:bg-[#162947] hover:text-rose-400',
      displayBarClass: 'border-[#1E3A5F] bg-[#0A1426]/95 text-slate-100',
      displayLabelText: 'text-slate-300',
      selectClass: 'border-[#264673] bg-[#060D1B] text-slate-100 focus:border-sky-400 focus:ring-sky-400',
      mobileNavIdleClass: 'border-[#1E3A5F] bg-[#0A1426] text-slate-200 hover:bg-[#122442]',
      bannerClass: 'border-[#1E3A5F] bg-[#0A1426]/95 text-slate-100',
      bannerSubText: 'text-slate-300',
      sidebarBg: 'bg-[#0A1426] border-[#1E3A5F] text-slate-100',
      sidebarCard: 'border-[#1E3A5F] bg-[#122442]',
      sidebarGroupText: 'text-slate-400',
      sidebarItemIdle: 'border-transparent text-slate-200 hover:bg-[#162947] hover:text-white',
      sidebarIconIdle: 'bg-[#162947] text-slate-300',
      sidebarItemActive: 'bg-[#1E3A5F] text-white border-[#3E6396] shadow-2xs',
      sidebarSubtleText: 'text-slate-300',
      sidebarBorderTop: 'border-[#1E3A5F]',
      dividerClass: 'bg-gradient-to-b from-[#1E3A5F] via-[#0A1426] to-[#1E3A5F] border-x border-[#2B4B78]',
    },
    {
      id: 'charcoal',
      label: 'Charcoal Slate',
      swatchClass: 'bg-zinc-900 border-zinc-600',
      bgClass: 'bg-[#18181B] text-slate-100',
      isDarkCanvas: true,
      headerBg: 'bg-[#111114]/95 border-zinc-800 text-slate-100',
      headerTitleText: 'text-white',
      headerSubtleText: 'text-zinc-300',
      headerDivider: 'border-zinc-700',
      headerBtnClass: 'border-zinc-700 bg-[#1A1A20] hover:bg-zinc-800 text-zinc-100',
      headerLogoutBtnClass: 'text-zinc-300 hover:bg-zinc-800 hover:text-rose-400',
      displayBarClass: 'border-zinc-800 bg-[#111114]/95 text-zinc-100',
      displayLabelText: 'text-zinc-300',
      selectClass: 'border-zinc-700 bg-[#09090C] text-zinc-100 focus:border-sky-400 focus:ring-sky-400',
      mobileNavIdleClass: 'border-zinc-800 bg-[#111114] text-zinc-200 hover:bg-[#1A1A20]',
      bannerClass: 'border-zinc-800 bg-[#111114]/95 text-zinc-100',
      bannerSubText: 'text-zinc-300',
      sidebarBg: 'bg-[#111114] border-zinc-800 text-slate-100',
      sidebarCard: 'border-zinc-700 bg-[#1A1A20]',
      sidebarGroupText: 'text-zinc-400',
      sidebarItemIdle: 'border-transparent text-zinc-200 hover:bg-[#1C1C22] hover:text-white',
      sidebarIconIdle: 'bg-[#1C1C22] text-zinc-300',
      sidebarItemActive: 'bg-zinc-800 text-white border-zinc-600 shadow-2xs',
      sidebarSubtleText: 'text-zinc-300',
      sidebarBorderTop: 'border-zinc-800',
      dividerClass: 'bg-gradient-to-b from-zinc-800 via-[#111114] to-zinc-800 border-x border-zinc-700',
    },
  ] as const;

  const [displayTheme, setDisplayTheme] = useState<string>(() => {
    try {
      const saved =
        localStorage.getItem('lgplast_display_theme') ||
        localStorage.getItem('lgplast_display_theme_v2');
      if (saved && DISPLAY_THEMES.some((t) => t.id === saved)) return saved;
    } catch {}
    return 'white';
  });

  // Always-Live Screen Wake Lock & Heartbeat state (Enabled by default for continuous APK uptime)
  const [keepAwakeEnabled, setKeepAwakeEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lgplast_keep_awake') !== '0';
    } catch {
      return true;
    }
  });
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [lastLiveHeartbeat, setLastLiveHeartbeat] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const handleSelectDisplayTheme = (theme: string) => {
    setDisplayTheme(theme);
    try {
      localStorage.setItem('lgplast_display_theme', theme);
    } catch {}
  };

  const activeDisplayTheme =
    DISPLAY_THEMES.find((t) => t.id === displayTheme) || DISPLAY_THEMES[0];

  const directAppUrl = getCanonicalSharedAppUrl();

  // Refresh machines and local entries
  const refreshLocalState = () => {
    repairAllPendingSyncQueues();
    setMachines(getActiveMachines());
    setEntries(getStoredEntries());
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
  };

  // 1. Auth Initialization & Listener (completes auth hydration BEFORE opening Firestore WatchStreams)
  useEffect(() => {
    let mounted = true;
    const bootFailsafeTimer = setTimeout(() => {
      if (!mounted) return;
      setFirebaseReady(true);
      setAuthLoading(false);
    }, 3500);

    const safeNameFromSession = (s: { displayName?: string | null; email?: string | null }) =>
      s.displayName || (s.email ? s.email.split('@')[0].toUpperCase() : '') || 'OPERATOR';

    const initFirebaseSession = async () => {
      try {
        const session = getActiveSessionUser();
        let authHydrationSettled = Boolean(auth.currentUser);

        const [redirectUser] = await Promise.all([
          withTimeout(completeGoogleRedirectSignIn(), 2500, 'Redirect timed out').catch(
            () => null
          ),
          withTimeout(
            reconnectFirestoreNetwork(true).then((ok) => {
              authHydrationSettled = true;
              return ok;
            }),
            3000,
            'Auth hydration timed out'
          ).catch(() => false),
        ]);

        if (!mounted) return;

        const effectiveSession = redirectUser || getActiveSessionUser() || session;
        const hasFirebaseUser = Boolean(auth.currentUser);

        if (effectiveSession && (hasFirebaseUser || !authHydrationSettled || typeof navigator !== 'undefined' && navigator.onLine === false)) {
          setUser(effectiveSession);
          setPlantUsers(getLocalPlantUsers());
          const namePart = safeNameFromSession(effectiveSession);
          setCurrentReporter(namePart);
          setCurrentReporterName(namePart);
        } else if (effectiveSession && authHydrationSettled && !hasFirebaseUser) {
          setActiveSessionUser(null);
          setUser(null);
        }

        if (auth.currentUser) {
          withTimeout(fetchPlantUsersDirectory(), 4500, 'Directory check timed out')
            .then((users) => {
              if (mounted && Array.isArray(users)) {
                setPlantUsers(users);
              }
            })
            .catch(() => {});
        }
      } catch {
        // Fallback cleanly to local/offline state
      } finally {
        clearTimeout(bootFailsafeTimer);
        if (mounted) {
          try {
            repairAllPendingSyncQueues();
            setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
          } catch {}
          setFirebaseReady(true);
          setAuthLoading(false);
        }
      }
    };

    initFirebaseSession();

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      const localSession = getActiveSessionUser();
      const isCurrentlyOnline =
        typeof navigator === 'undefined' || navigator.onLine !== false;
      if (currentUser) {
        const isPrimaryEmail = isPrimaryAdminEmail(currentUser.email);
        const normEmail = (currentUser.email || '').trim().toLowerCase();
        const dirMatch = !localSession
          ? getLocalPlantUsers().find(
              (u) => u?.uid === currentUser.uid || (u?.email || '').trim().toLowerCase() === normEmail
            )
          : null;
        const resolvedUser = localSession
          ? {
              uid: currentUser.uid,
              email: localSession.email || currentUser.email,
              displayName:
                localSession.displayName ||
                currentUser.displayName ||
                (isPrimaryEmail ? 'PLANT ADMINISTRATOR' : null),
              role: isPrimaryEmail ? 'Plant Administrator' : localSession.role,
            }
          : isPrimaryEmail
          ? {
              uid: currentUser.uid,
              email: normEmail || PRIMARY_ADMIN_EMAIL,
              displayName: currentUser.displayName || 'PLANT ADMINISTRATOR',
              role: 'Plant Administrator',
            }
          : {
              uid: currentUser.uid,
              email: currentUser.email,
              displayName: dirMatch?.displayName || currentUser.displayName || null,
              role: dirMatch?.role || 'Machine Operator',
            };
        setUser(resolvedUser);
        setAuthLoading(false);
        const namePart = safeNameFromSession(resolvedUser);
        setCurrentReporter(namePart);
        setCurrentReporterName(namePart);
        if (isCurrentlyOnline) {
          ensureActiveStaffCloudClaim()
            .then(() => fetchPlantUsersDirectory())
            .then((users) => {
              if (mounted && Array.isArray(users)) {
                setPlantUsers(users);
              }
            })
            .catch(() => {});
        }
      } else if (localSession && !isCurrentlyOnline) {
        setUser(localSession);
        const namePart = safeNameFromSession(localSession);
        setCurrentReporter(namePart);
        setCurrentReporterName(namePart);
        setAuthLoading(false);
      } else {
        setUser(null);
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      clearTimeout(bootFailsafeTimer);
      unsubAuth();
    };
  }, []);

  // 2. Real-time Firestore Subscriptions (Users Clearance separated so suspension locks operational streams immediately)
  const isUserSignedIn = Boolean(user);
  const isSuspendedNow = Boolean(
    user?.email &&
      !isPrimaryAdminEmail(user.email) &&
      plantUsers.some(
        (u) =>
          (u?.email || '').trim().toLowerCase() === user.email!.trim().toLowerCase() &&
          (u.status === 'suspended' || u.revoked)
      )
  );

  useEffect(() => {
    if (!isUserSignedIn || !firebaseReady) return;
    const unsubUsers = subscribePlantUsers((usersList) => {
      setPlantUsers(usersList);
    });
    return () => {
      unsubUsers();
    };
  }, [isUserSignedIn, firebaseReady, user?.uid, user?.email]);

  useEffect(() => {
    if (!isUserSignedIn || !firebaseReady || isSuspendedNow) return;

    testConnection().catch(() => {});

    const unsubEntries = subscribeFirebaseEntries(
      (newEntries) => {
        setEntries(newEntries);
        setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
      },
      (status, msg) => {
        setSyncStatus(status);
        if (msg) setSyncStatusMsg(msg);
        setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
      }
    );

    const unsubMachinery = subscribeMachineryConfig((newMachines) => {
      setMachines(newMachines);
    });
    const unsubProducts = subscribeProductsConfig();
    const unsubStaff = subscribeStaffConfig();

    const unsubDispatch = subscribeDispatchEntries((dispatches) => {
      setDispatchEntries(dispatches);
    });

    const unsubAttendance = subscribeAttendanceBatches((batches) => {
      setAttendanceBatch(batches);
    });
    const unsubQcLogs = subscribeQCLogs((rows) => {
      setQcLogs(rows);
    });

    const unsubSopProd = subscribeSopProduction((rows) => {
      setSopProductionLogs(rows);
    });
    const unsubSopQc = subscribeSopQc((rows) => {
      setSopQcChecks(rows);
    });
    const unsubSopScrap = subscribeSopScrap((rows) => {
      setSopScrapPipeline(rows);
    });
    const unsubSopMixing = subscribeSopMixing((rows) => {
      setSopMixingReports(rows);
    });
    const unsubSopHandovers = subscribeSopHandovers((rows) => {
      setSopHandovers(rows);
    });
    const unsubHistBg = subscribeUploadedBackgroundDispatches((rows) => {
      setUploadedBackgroundDispatches(rows);
    });
    const unsubPlans = subscribeProductionPlans((rows) => {
      setMonthlyPlans(rows);
    });
    const unsubTank = subscribeDieselTank((t) => {
      setDieselTank(t);
    });
    const unsubDieselReqs = subscribeDieselRequests((reqs) => {
      setDieselRequests(reqs);
    });
    const unsubDieselGrns = subscribeDieselGrns((grns) => {
      setDieselGrns(grns);
    });
    const unsubPowerCuts = subscribePowerCutLogs((rows) => {
      setPowerCutLogs(rows);
    });
    const unsubGenLogs = subscribeGeneratorLogs((rows) => {
      setGeneratorLogs(rows);
    });
    const unsubSpecialOrders = subscribeSpecialOrders((rows) => {
      setSpecialOrders(rows);
    });
    const unsubSpecialOrderProd = subscribeSpecialOrderProductions((rows) => {
      setSpecialOrderProductions(rows);
    });
    const unsubSpecialOrderWh = subscribeSpecialOrderWhDispatches((rows) => {
      setSpecialOrderWhDispatches(rows);
    });
    const unsubQualityTrials = subscribeQualityTrials((rows) => {
      setQualityTrials(rows);
    });
    const unsubScrapSales = subscribeScrapSalesInvoices((rows) => {
      setScrapSalesInvoices(rows);
    });
    const unsubTqmCapas = subscribeTqmCapas((rows) => {
      setTqmCapas(rows);
    });

    let tickCount = 0;
    const pendingTimer = setInterval(() => {
      const breakdown = getUnifiedPendingQueueBreakdown();
      const pendingTotal = breakdown.totalPending;
      setPendingSyncCount(pendingTotal);
      tickCount++;
      if (
        typeof navigator !== 'undefined' &&
        navigator.onLine !== false &&
        (pendingTotal > 0 || (breakdown.ruleBlockedPending > 0 && tickCount % 5 === 0))
      ) {
        void runLightweightHeartbeat();
      }
      const err = getLastSyncError();
      if (!err) {
        setSyncStatus((prev) => (prev === 'error' ? 'synced' : prev));
      }
    }, 4000);

    // Trigger React state updates whenever collection size, order, or any row's upd/status/deleted changes
    const listSig = <T extends Record<string, any>>(arr: T[] | undefined): string => {
      if (!arr || arr.length === 0) return '0';
      let hash = 2166136261;
      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        const token = `${item?.id || item?.uid || i}|${item?.upd || ''}|${item?.sy || ''}|${item?.status || ''}|${item?.deleted ? 1 : 0}|${item?.updatedAt || item?.createdAt || ''}`;
        for (let c = 0; c < token.length; c++) {
          hash ^= token.charCodeAt(c);
          hash = Math.imul(hash, 16777619);
        }
      }
      return `${arr.length}:${hash >>> 0}`;
    };

    const setListIfChanged = <T extends Record<string, any>>(
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      next: T[]
    ) => {
      const nextSig = listSig(next);
      setter((prev) => (listSig(prev) === nextSig ? prev : next));
    };

    const applySyncDataIfChanged = (data: CloudSyncDiagnosticsResult['data']) => {
      setListIfChanged(setEntries, data.entries);
      setMachines((prev) =>
        prev.length === data.machines.length && prev.every((m, idx) => m === data.machines[idx])
          ? prev
          : data.machines
      );
      setListIfChanged(setDispatchEntries, data.dispatches);
      setListIfChanged(setSopProductionLogs, data.sopProduction);
      setListIfChanged(setSopQcChecks, data.sopQc);
      setListIfChanged(setSopScrapPipeline, data.sopScrap);
      setListIfChanged(setSopMixingReports, data.sopMixing);
      setListIfChanged(setSopHandovers, data.sopHandovers);
      setListIfChanged(setUploadedBackgroundDispatches, data.histDispatches);
      setListIfChanged(setMonthlyPlans, data.plans);
      if (data.dieselTank && typeof data.dieselTank === 'object') {
        setDieselTank((prev) =>
          prev.currentLevelLitres === data.dieselTank.currentLevelLitres &&
          prev.currentMeterReading === data.dieselTank.currentMeterReading &&
          prev.totalReceivedLitres === data.dieselTank.totalReceivedLitres &&
          prev.totalIssuedLitres === data.dieselTank.totalIssuedLitres &&
          prev.lastUpdatedAt === data.dieselTank.lastUpdatedAt &&
          prev.upd === data.dieselTank.upd
            ? prev
            : data.dieselTank
        );
      }
      setListIfChanged(setDieselRequests, data.dieselRequests);
      setListIfChanged(setDieselGrns, data.dieselGrns);
      setListIfChanged(setPowerCutLogs, data.powerCutLogs);
      setListIfChanged(setGeneratorLogs, data.generatorLogs);
      setListIfChanged(setSpecialOrders, data.specialOrders);
      setListIfChanged(setSpecialOrderProductions, data.specialOrderProductions);
      setListIfChanged(setSpecialOrderWhDispatches, data.specialOrderWhDispatches);
      setListIfChanged(setQualityTrials, data.qualityTrials);
      setListIfChanged(setScrapSalesInvoices, data.scrapSalesInvoices);
      setListIfChanged(setTqmCapas, data.tqmCapas);
      setListIfChanged(setAttendanceBatch, data.attendanceBatches);
      setListIfChanged(setQcLogs, data.qcLogs);
      setListIfChanged(setPlantUsers, data.plantUsers);
    };

    // 24/7 Live Keep-Alive: lightweight 30s heartbeat/outbox flush + staggered 3-min reconciliation
    let keepAliveInFlight = false;
    let lastFullSyncAt = 0;

    const runFullReconciliation = async (forceRefresh = false) => {
      if (keepAliveInFlight) return;
      keepAliveInFlight = true;
      lastFullSyncAt = Date.now();
      try {
        await reconnectFirestoreNetwork(forceRefresh).catch(() => false);
        const res = await withTimeout(
          runFullCloudSyncNow(forceRefresh),
          16000,
          'Sync cycle timed out'
        );
        applySyncDataIfChanged(res.data);
        setPendingSyncCount(res.pendingAfter.totalPending);
        if (res.ok) {
          setSyncStatus('synced');
          setSyncStatusMsg(`Live synced (${res.latencyMs} ms)`);
        }
        setLastLiveHeartbeat(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => {
              regs.forEach((r) => r.update().catch(() => {}));
            })
            .catch(() => {});
        }
        checkForLiveServerUpdate({ autoReloadIfDifferent: true }).catch(() => {});
      } catch {} finally {
        keepAliveInFlight = false;
      }
    };

    const runLightweightHeartbeat = async () => {
      if (keepAliveInFlight) return;
      keepAliveInFlight = true;
      try {
        const breakdown = getUnifiedPendingQueueBreakdown();
        if (breakdown.totalPending > 0 || breakdown.ruleBlockedPending > 0) {
          const out = await flushAllPendingOutboxesWithAutoHeal(
            breakdown.totalPending === 0 && breakdown.ruleBlockedPending > 0
          );
          setPendingSyncCount(out.pendingAfter.totalPending);
        }
        const health = await probeFirestoreCloudHealth().catch(() => ({ ok: false, latencyMs: 0 }));
        if (health.ok) {
          setSyncStatus('synced');
          setLastLiveHeartbeat(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          );
        } else {
          await reconnectFirestoreNetwork(true).catch(() => false);
        }
      } catch {} finally {
        keepAliveInFlight = false;
      }
    };

    // Repair stale queues & flush any pending outbox immediately on Always-Online startup
    repairAllPendingSyncQueues();
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
    flushAllPendingOutboxesWithAutoHeal(true)
      .then((out) => setPendingSyncCount(out.pendingAfter.totalPending))
      .catch(() => {});
    const initialPullTimer = setTimeout(() => {
      void runFullReconciliation(true);
    }, 1000);

    // Refresh pending badge instantaneously and schedule background auto-upload when any store queues items
    const unsubSyncBus = subscribeCloudSyncBus(() => {
      const breakdown = getUnifiedPendingQueueBreakdown();
      setPendingSyncCount(breakdown.totalPending);
      if (breakdown.totalPending > 0 || breakdown.ruleBlockedPending > 0) {
        scheduleAutoOutboxRetry(1500);
      }
    });

    const handleOnlineNow = () => {
      void runFullReconciliation(true);
    };

    let lastResumeCheckAt = 0;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastResumeCheckAt < 2500) return;
        lastResumeCheckAt = now;
        const elapsed = now - lastFullSyncAt;
        if (elapsed > 60000) {
          void runFullReconciliation(false);
        } else {
          void runLightweightHeartbeat();
        }
      }
    };

    const handlePageHide = () => {
      if (getUnifiedPendingQueueBreakdown().totalPending > 0) {
        void flushAllPendingOutboxesFast();
      }
    };

    const heartbeatTimer = setInterval(() => {
      if (Date.now() - lastFullSyncAt >= 180000) {
        void runFullReconciliation(false);
      } else {
        void runLightweightHeartbeat();
      }
    }, 30000);
    const keepAliveTimer = heartbeatTimer;
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnlineNow);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      unsubEntries();
      unsubMachinery();
      unsubProducts();
      unsubStaff();
      unsubDispatch();
      unsubAttendance();
      unsubQcLogs();
      unsubSopProd();
      unsubSopQc();
      unsubSopScrap();
      unsubSopMixing();
      unsubSopHandovers();
      unsubHistBg();
      unsubPlans();
      unsubTank();
      unsubDieselReqs();
      unsubDieselGrns();
      unsubPowerCuts();
      unsubGenLogs();
      unsubSpecialOrders();
      unsubSpecialOrderProd();
      unsubSpecialOrderWh();
      unsubQualityTrials();
      unsubScrapSales();
      unsubTqmCapas();
      unsubSyncBus();
      clearTimeout(initialPullTimer);
      clearInterval(pendingTimer);
      clearInterval(keepAliveTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnlineNow);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isUserSignedIn, firebaseReady, isSuspendedNow, user?.uid, user?.email]);

  // Screen Wake Lock Manager (Keeps shop-floor tablets/phones awake & live when toggled)
  useEffect(() => {
    let sentinel: { release?: () => Promise<void> } | null = null;
    let cancelled = false;

    const requestWakeLock = async () => {
      if (!keepAwakeEnabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
        setWakeLockActive(false);
        return;
      }
      try {
        const wl = await (navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        }).wakeLock.request('screen');
        if (!cancelled) {
          sentinel = wl;
          setWakeLockActive(true);
        } else {
          wl.release().catch(() => {});
        }
      } catch {
        if (!cancelled) setWakeLockActive(false);
      }
    };

    requestWakeLock();

    const handleVis = () => {
      if (document.visibilityState === 'visible' && keepAwakeEnabled) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVis);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVis);
      if (sentinel && sentinel.release) {
        sentinel.release().catch(() => {});
      }
      setWakeLockActive(false);
    };
  }, [keepAwakeEnabled]);

  // 3. Resolve Effective Confidentiality Permissions Live
  const matchedUserRecord = useMemo(() => {
    if (!user?.email) return undefined;
    return plantUsers.find(
      (u) => u.email.trim().toLowerCase() === user.email!.trim().toLowerCase()
    );
  }, [plantUsers, user?.email]);

  const isPrimaryAdmin = isPrimaryAdminEmail(user?.email);

  const isSuspendedAccount = Boolean(
    matchedUserRecord && !isPrimaryAdmin && (matchedUserRecord.status === 'suspended' || matchedUserRecord.revoked)
  );

  const isAdmin =
    !isSuspendedAccount &&
    (isPrimaryAdmin ||
      Boolean(
        matchedUserRecord &&
          (matchedUserRecord.role === 'Plant Administrator' ||
            matchedUserRecord.role === 'Production HOD')
      ));

  // Background Excel Compilation Engine (Admin Only — runs asynchronously in Web Worker)
  useEffect(() => {
    if (!user || !isAdmin || isSuspendedAccount) {
      updateBackgroundExcelDataset(false, null);
      return;
    }
    updateBackgroundExcelDataset(true, {
      machines,
      downtimeEntries: entries,
      dispatches: allDispatchesWithBackground,
      dieselRequests,
      dieselGrns,
      dieselTank,
      powerCutLogs,
      generatorLogs,
      scrapSalesInvoices,
      attendanceBatch,
      qcLogs,
      qualityTrials,
      sopProductionLogs,
      sopQcChecks,
      sopScrapPipeline,
      sopMixingReports,
      sopHandovers,
      monthlyPlans,
      specialOrders,
      specialOrderProductions,
      specialOrderWhDispatches,
      tqmCapas,
      supervisorName: user.displayName || currentReporter || 'Plant Admin',
    });
  }, [
    user?.email,
    user?.displayName,
    currentReporter,
    isAdmin,
    isSuspendedAccount,
    machines,
    entries,
    allDispatchesWithBackground,
    dieselRequests,
    dieselGrns,
    dieselTank,
    powerCutLogs,
    generatorLogs,
    scrapSalesInvoices,
    attendanceBatch,
    qcLogs,
    qualityTrials,
    sopProductionLogs,
    sopQcChecks,
    sopScrapPipeline,
    sopMixingReports,
    sopHandovers,
    monthlyPlans,
    specialOrders,
    specialOrderProductions,
    specialOrderWhDispatches,
    tqmCapas,
  ]);

  const effectivePermissions = useMemo(() => {
    if (isSuspendedAccount) {
      return { ...ZERO_PERMISSIONS };
    }
    return resolveUserPermissions(
      user?.email,
      matchedUserRecord?.role || user?.role,
      plantUsers,
      matchedUserRecord?.displayName || user?.displayName
    );
  }, [
    isSuspendedAccount,
    user?.email,
    user?.displayName,
    matchedUserRecord?.displayName,
    matchedUserRecord?.role,
    user?.role,
    plantUsers,
  ]);

  // Keep local session synced with live Firestore user role / permission / suspension changes
  useEffect(() => {
    if (!user?.email) return;
    if (isSuspendedAccount) {
      setActiveSessionUser(null);
      updateAppBadgeCount(0);
      return;
    }
    if (matchedUserRecord) {
      const currentSession = getActiveSessionUser();
      const resolvedDisplay =
        matchedUserRecord.displayName ||
        user.displayName ||
        (user.email ? user.email.split('@')[0].toUpperCase() : '') ||
        'OPERATOR';
      const resolvedRole = isPrimaryAdmin
        ? 'Plant Administrator'
        : matchedUserRecord.role;
      const nextUid = user.uid || matchedUserRecord.uid;
      const sessionUnchanged =
        currentSession &&
        currentSession.uid === nextUid &&
        currentSession.email === user.email &&
        currentSession.displayName === resolvedDisplay &&
        currentSession.role === resolvedRole &&
        currentSession.isAdmin === isAdmin &&
        JSON.stringify(currentSession.permissions || {}) === JSON.stringify(effectivePermissions);
      if (!sessionUnchanged) {
        setActiveSessionUser({
          uid: nextUid,
          email: user.email,
          displayName: resolvedDisplay,
          role: resolvedRole,
          isAdmin,
          permissions: effectivePermissions,
        });
      }
      if (currentSession && currentSession.role !== resolvedRole) {
        setUser((prev) =>
          prev ? { ...prev, role: resolvedRole, displayName: resolvedDisplay } : prev
        );
      }
    }
  }, [
    user?.email,
    user?.uid,
    user?.displayName,
    matchedUserRecord,
    isPrimaryAdmin,
    isAdmin,
    isSuspendedAccount,
    effectivePermissions,
  ]);

  const effectiveRoleLabel = isSuspendedAccount
    ? 'Account Suspended'
    : matchedUserRecord?.role === 'Production HOD' || user?.role === 'Production HOD'
    ? 'Production HOD (Admin)'
    : isAdmin
    ? 'Plant Administrator'
    : matchedUserRecord?.role || user?.role || 'Operator';

  // Count of pending dispatches actionable by current user
  const actionableDispatchCount = useMemo(() => {
    if (isSuspendedAccount) return 0;
    let count = 0;
    if (effectivePermissions.dispatchWHConfirm) {
      count += dispatchEntries.filter((e) => e.status === 'PENDING_WH').length;
    }
    if (effectivePermissions.dispatchHODConfirm) {
      count += dispatchEntries.filter((e) => e.status === 'PENDING_HOD').length;
    }
    return count;
  }, [dispatchEntries, effectivePermissions, isSuspendedAccount]);

  // Pending counts for spread SOP APKs
  const sopRecyclingBadgeCount = useMemo(() => {
    if (isSuspendedAccount) return 0;
    if (!isAdmin && !effectivePermissions.sopRecyclingConfirm) return 0;
    return sopScrapPipeline.filter((s) => s.status === 'SENT_TO_RECYCLING').length;
  }, [sopScrapPipeline, effectivePermissions.sopRecyclingConfirm, isAdmin, isSuspendedAccount]);

  const sopMixingBadgeCount = useMemo(() => {
    if (isSuspendedAccount) return 0;
    let count = 0;
    if (isAdmin || effectivePermissions.sopMixingAccess) {
      count += sopScrapPipeline.filter((s) => s.status === 'PROCESSED_FOR_MIXER').length;
    }
    if (isAdmin || (effectivePermissions.sopMixingAccess && effectivePermissions.dispatchHODConfirm)) {
      count += sopMixingReports.filter((m) => m.status === 'PENDING_HOD').length;
    }
    return count;
  }, [sopScrapPipeline, sopMixingReports, effectivePermissions, isAdmin, isSuspendedAccount]);

  const activeUserRole = matchedUserRecord?.role || user?.role;
  const isShiftInChargeWeightCheckUser =
    !isSuspendedAccount &&
    (activeUserRole === 'Shift In Charge' ||
      (Boolean(effectivePermissions.dispatchShiftEntry) &&
        Boolean(effectivePermissions.logDowntime)));

  const hasDispatchAccess =
    !isSuspendedAccount &&
    (isAdmin ||
      Boolean(effectivePermissions.dispatchShiftEntry) ||
      Boolean(effectivePermissions.dispatchWHConfirm) ||
      Boolean(effectivePermissions.dispatchHODConfirm));

  const hasDieselAccess =
    !isSuspendedAccount &&
    (isAdmin ||
      Boolean(effectivePermissions.dieselFuelRequest) ||
      Boolean(effectivePermissions.dieselHODApprove) ||
      Boolean(effectivePermissions.dieselGRN));

  const dieselBadgeCount = useMemo(() => {
    if (isSuspendedAccount) return 0;
    let count = 0;
    if (isAdmin || effectivePermissions.dieselHODApprove) {
      count += dieselRequests.filter((r) => r.status === 'PENDING_HOD').length;
    }
    if (isAdmin || effectivePermissions.dieselFuelRequest) {
      count += dieselRequests.filter(
        (r) => r.status === 'APPROVED_FOR_DISPENSE' && r.pdfUnlockedDispense
      ).length;
    }
    return count;
  }, [dieselRequests, effectivePermissions, isAdmin, isSuspendedAccount]);

  const allowedTabsRef = useRef<DowntimeTab[]>([]);

  // 4. Phone OS Push Notification Engine + Deep-Link Tap Handling
  useEffect(() => {
    if (!user) return;

    const navigateFromPushPayload = (payload: Partial<OsPushNavigationPayload> | null | undefined) => {
      if (!payload) return;
      const target = payload.targetTab as DowntimeTab | undefined;
      if (target && allowedTabsRef.current.includes(target)) {
        setActiveDowntimeTab(target);
      }
      if (payload.dispatchStage && allowedTabsRef.current.includes('dispatch')) {
        setRequestedDispatchStage(payload.dispatchStage);
      }
      if (payload.dieselSubTab && allowedTabsRef.current.includes('diesel')) {
        setRequestedDieselSubTab(payload.dieselSubTab);
      }
      if (payload.specialOrderSubTab && allowedTabsRef.current.includes('special_orders')) {
        setRequestedSpecialOrderSubTab(payload.specialOrderSubTab);
      }
      if (payload.powerGenSubTab && allowedTabsRef.current.includes('power_gen')) {
        setRequestedPowerGenSubTab(payload.powerGenSubTab);
      }
      if (payload.qualityTrialSubTab && allowedTabsRef.current.includes('quality_trials')) {
        setRequestedQualityTrialSubTab(payload.qualityTrialSubTab);
      }
      if (payload.tqmSubTab && allowedTabsRef.current.includes('tqm')) {
        setRequestedTqmSubTab(payload.tqmSubTab);
      }
      if (payload.openWeightCheck && allowedTabsRef.current.includes('status')) {
        const now = new Date();
        const active = getActiveWeightOutputSlot(now);
        if (active) {
          setManualWeightCheckSlot(active);
        }
      }
    };

    // Check URL query params when opened fresh from OS notification click
    try {
      const params = new URLSearchParams(window.location.search);
      const openTab = params.get('openTab');
      if (openTab) {
        navigateFromPushPayload({
          targetTab: openTab,
          dispatchStage: (params.get('dispatchStage') as DispatchSubStage) || undefined,
          dieselSubTab: (params.get('dieselSubTab') as DieselSubTab) || undefined,
          specialOrderSubTab:
            (params.get('specialOrderSubTab') as SpecialOrderSubTab) || undefined,
          powerGenSubTab:
            (params.get('powerGenSubTab') as 'power_cuts' | 'generator') || undefined,
          qualityTrialSubTab:
            (params.get('qualityTrialSubTab') as QualityTrialSubTab) || undefined,
          tqmSubTab: (params.get('tqmSubTab') as TqmSubTab) || undefined,
          openWeightCheck: params.get('weightCheck') === '1',
        });
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {}

    const handleWindowPushNav = (ev: Event) => {
      const customEv = ev as CustomEvent<OsPushNavigationPayload>;
      navigateFromPushPayload(customEv.detail);
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'LGPLAST_NOTIFICATION_CLICK') {
        navigateFromPushPayload(event.data.payload);
      }
    };

    window.addEventListener('lgplast-nav-from-push', handleWindowPushNav);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    if (getPushPermissionStatus() === 'granted') {
      ensurePushServiceWorkerRegistration().catch(() => {});
    }

    const syncPermAndClock = () => {
      setPushPermission(getPushPermissionStatus());
      setPushClockTick(Date.now());
    };
    const timer = setInterval(syncPermAndClock, 15000);
    window.addEventListener('focus', syncPermAndClock);
    document.addEventListener('visibilitychange', syncPermAndClock);

    return () => {
      window.removeEventListener('lgplast-nav-from-push', handleWindowPushNav);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      clearInterval(timer);
      window.removeEventListener('focus', syncPermAndClock);
      document.removeEventListener('visibilitychange', syncPermAndClock);
    };
  }, [user?.uid, user?.email]);

  useEffect(() => {
    if (!user?.email) return;
    if (isSuspendedAccount) {
      updateAppBadgeCount(0);
      return;
    }
    evaluateAndDispatchPushNotifications({
      userEmail: user.email,
      isAdmin,
      isOnline,
      permissions: effectivePermissions,
      isShiftInChargeWeightCheckUser,
      dispatchEntries,
      sopScrapPipeline,
      sopMixingReports,
      dieselRequests,
      dieselGrns,
      powerCutLogs,
      scrapSalesInvoices,
      qualityTrials,
      tqmCapas,
      qcLogs,
      sopQcChecks,
      specialOrderProductions,
      specialOrderWhDispatches,
      entries,
      now: new Date(pushClockTick),
    }).catch(() => {});
  }, [
    user?.email,
    isAdmin,
    isSuspendedAccount,
    isOnline,
    effectivePermissions,
    isShiftInChargeWeightCheckUser,
    dispatchEntries,
    sopScrapPipeline,
    sopMixingReports,
    dieselRequests,
    dieselGrns,
    powerCutLogs,
    scrapSalesInvoices,
    qualityTrials,
    tqmCapas,
    qcLogs,
    sopQcChecks,
    specialOrderProductions,
    specialOrderWhDispatches,
    entries,
    pushClockTick,
    pushPermission,
  ]);

  const handleEnablePhonePush = async () => {
    const res = await requestPhonePushPermission();
    setPushPermission(res);
    if (res === 'granted') {
      setPushBannerDismissed(true);
      try {
        localStorage.setItem('lgplast_push_banner_dismissed_v1', '1');
      } catch {}
      setPushTestStatus('Phone Alerts Active');
      setTimeout(() => setPushTestStatus(null), 3500);
    } else if (res === 'denied') {
      setPushBannerDismissed(true);
      try {
        localStorage.setItem('lgplast_push_banner_dismissed_v1', '1');
      } catch {}
    }
  };

  const handleTogglePushSound = () => {
    const next = !pushSoundOn;
    setPushSoundOn(next);
    setPushSoundEnabled(next);
  };

  const handleTestPhonePush = async () => {
    if (pushPermission !== 'granted') {
      await handleEnablePhonePush();
      return;
    }
    const ok = await sendTestPhonePushNotification();
    setPushTestStatus(ok ? 'Test Alert Sent!' : 'Check Browser Permission');
    setTimeout(() => setPushTestStatus(null), 3000);
  };

  const specialOrderBadgeCount = useMemo(() => {
    let count = 0;
    if (isAdmin || effectivePermissions.dispatchHODConfirm) {
      count += specialOrderProductions.filter((p) => p.status === 'PENDING_HOD_FACTORY').length;
      count += specialOrderWhDispatches.filter((w) => w.status === 'PENDING_HOD').length;
    }
    if (isAdmin || effectivePermissions.dispatchWHConfirm) {
      count += specialOrderWhDispatches.filter((w) => w.status === 'PENDING_WH').length;
    }
    return count;
  }, [specialOrderProductions, specialOrderWhDispatches, effectivePermissions, isAdmin]);

  const hasSpecialOrderAccess =
    !isSuspendedAccount && (isAdmin || Boolean(effectivePermissions.specialOrdersAccess));

  const hasQualityTrialAccess =
    !isSuspendedAccount && (isAdmin || Boolean(effectivePermissions.qualityTrialsAccess));

  const hasScrapSalesAccess =
    !isSuspendedAccount && (isAdmin || Boolean(effectivePermissions.scrapSalesAccess));

  const hasTqmAccess =
    !isSuspendedAccount && (isAdmin || Boolean(effectivePermissions.tqmAccess));

  const messageBoxCount = useMemo(() => {
    if (isSuspendedAccount) return 0;
    const nowDate = new Date(popupClockNow);
    const todayStr = ymd(nowDate);
    let count = 0;

    // 1. Dispatch alerts
    if (hasDispatchAccess) {
      if (effectivePermissions.dispatchWHConfirm) {
        count += dispatchEntries.filter(
          (e) => e.status === 'PENDING_WH' && !dismissedPopupKeys.includes(`${e.id}_PENDING_WH`)
        ).length;
      }
      if (effectivePermissions.dispatchHODConfirm) {
        count += dispatchEntries.filter(
          (e) => e.status === 'PENDING_HOD' && !dismissedPopupKeys.includes(`${e.id}_PENDING_HOD`)
        ).length;
      }
      const canDispatchSched =
        effectivePermissions.dispatchShiftEntry ||
        effectivePermissions.dispatchWHConfirm ||
        effectivePermissions.dispatchHODConfirm;
      if (canDispatchSched) {
        const slot = getActiveDispatchScheduleSlot(nowDate);
        if (slot && !getCompletedDispatchSchedSlots().includes(slot.slotKey)) {
          count += 1;
        }
      }
    }

    // 2. SOP Floor notices
    if (
      isAdmin ||
      Boolean(effectivePermissions.sopRecyclingConfirm) ||
      Boolean(effectivePermissions.sopMixingAccess)
    ) {
      if (effectivePermissions.sopRecyclingConfirm) {
        count += sopScrapPipeline.filter(
          (s) =>
            s.status === 'SENT_TO_RECYCLING' &&
            !dismissedPopupKeys.includes(`SOP_${s.id}_SENT_TO_RECYCLING`)
        ).length;
      }
      if (effectivePermissions.sopMixingAccess) {
        count += sopScrapPipeline.filter(
          (s) =>
            s.status === 'PROCESSED_FOR_MIXER' &&
            !dismissedPopupKeys.includes(`SOP_${s.id}_PROCESSED_FOR_MIXER`)
        ).length;
      }
      if (isAdmin || (Boolean(effectivePermissions.sopMixingAccess) && Boolean(effectivePermissions.dispatchHODConfirm))) {
        count += sopMixingReports.filter(
          (m) =>
            m.status === 'PENDING_HOD' &&
            !dismissedPopupKeys.includes(`SOP_MIX_${m.id}_PENDING_HOD`)
        ).length;
      }
    }

    // 3. Diesel Bowser notices
    if (hasDieselAccess) {
      const canApproveHod = isAdmin || Boolean(effectivePermissions.dieselHODApprove);
      const canReqOrDisp = isAdmin || Boolean(effectivePermissions.dieselFuelRequest);
      const canSeeGrn =
        isAdmin ||
        Boolean(effectivePermissions.dieselHODApprove) ||
        Boolean(effectivePermissions.dieselGRN) ||
        Boolean(effectivePermissions.dieselFuelRequest);
      const safeReqs = (Array.isArray(dieselRequests) ? dieselRequests : [])
        .map((r) => normalizeDieselRequest(r))
        .filter((r): r is DieselFuelRequest => Boolean(r));
      const safeGrnsList = (Array.isArray(dieselGrns) ? dieselGrns : [])
        .map((g) => normalizeDieselGrn(g))
        .filter((g): g is DieselGrnRecord => Boolean(g));
      if (canApproveHod) {
        count += safeReqs.filter(
          (r) => r.status === 'PENDING_HOD' && !dismissedPopupKeys.includes(`DIESEL_${r.id}_PENDING_HOD`)
        ).length;
        count += safeReqs.filter(
          (r) =>
            !r.isHistoricalCsv &&
            r.status === 'DISPENSED' &&
            (r.date === todayStr || (typeof r.upd === 'number' && popupClockNow - r.upd <= 24 * 3600 * 1000)) &&
            !dismissedPopupKeys.includes(`ACK_DIESEL_DISP_${r.id}`)
        ).length;
      }
      if (canReqOrDisp) {
        count += safeReqs.filter(
          (r) =>
            r.status === 'APPROVED_FOR_DISPENSE' &&
            r.pdfUnlockedDispense &&
            !dismissedPopupKeys.includes(`DIESEL_${r.id}_APPROVED_FOR_DISPENSE`)
        ).length;
        count += safeReqs.filter(
          (r) =>
            !r.isHistoricalCsv &&
            r.status === 'REJECTED' &&
            (r.date === todayStr || (typeof r.upd === 'number' && popupClockNow - r.upd <= 24 * 3600 * 1000)) &&
            !dismissedPopupKeys.includes(`ACK_DIESEL_REJ_${r.id}`)
        ).length;
      }
      if (canSeeGrn) {
        count += safeGrnsList.filter(
          (g) =>
            !g.isHistoricalCsv &&
            (g.date === todayStr || (typeof g.upd === 'number' && popupClockNow - g.upd <= 48 * 3600 * 1000)) &&
            !dismissedPopupKeys.includes(`ACK_DIESEL_GRN_${g.id}`)
        ).length;
      }
    }

    // 4. Special Orders notices
    if (hasSpecialOrderAccess) {
      const canHod =
        isAdmin ||
        (Boolean(effectivePermissions.specialOrdersAccess) && Boolean(effectivePermissions.dispatchHODConfirm));
      const canWh =
        isAdmin ||
        (Boolean(effectivePermissions.specialOrdersAccess) && Boolean(effectivePermissions.dispatchWHConfirm));
      if (canHod) {
        count += specialOrderProductions.filter(
          (p) => !p.deleted && p.status === 'PENDING_HOD_FACTORY' && !dismissedPopupKeys.includes(`SO_FAC_${p.id}`)
        ).length;
        count += specialOrderWhDispatches.filter(
          (w) => !w.deleted && w.status === 'PENDING_HOD' && !dismissedPopupKeys.includes(`SO_HOD_${w.id}`)
        ).length;
      }
      if (canWh) {
        count += specialOrderWhDispatches.filter(
          (w) => !w.deleted && w.status === 'PENDING_WH' && !dismissedPopupKeys.includes(`SO_WH_${w.id}`)
        ).length;
      }
    }

    // 5. Operations notices (Power cut, Scrap Sales, Quality Trials, CAPAs, QC Fails)
    if (isAdmin || effectivePermissions.powerGenAccess) {
      count += powerCutLogs.filter(
        (p) => (p.status === 'ONGOING' || !p.timeBack) && !dismissedPopupKeys.includes(`OP_PWR_${p.id}`)
      ).length;
    }
    if (isAdmin || (Boolean(effectivePermissions.scrapSalesAccess) && Boolean(effectivePermissions.dispatchHODConfirm))) {
      count += (Array.isArray(scrapSalesInvoices) ? scrapSalesInvoices : [])
        .map((inv) => normalizeScrapSalesInvoice(inv))
        .filter((inv): inv is ScrapSalesInvoice => Boolean(inv))
        .filter((inv) => inv.status === 'ISSUED' && !dismissedPopupKeys.includes(`OP_SCRAP_${inv.id}`)).length;
    }
    if (isAdmin || (Boolean(effectivePermissions.qualityTrialsAccess) && Boolean(effectivePermissions.dispatchHODConfirm))) {
      count += qualityTrials.filter(
        (t) =>
          !t.hodSignature &&
          !t.trialApprovals?.productionHod?.signature &&
          !dismissedPopupKeys.includes(`OP_TRL_${t.id}`)
      ).length;
    }
    if (isAdmin || effectivePermissions.tqmAccess) {
      count += tqmCapas.filter(
        (c) =>
          c.status !== 'VERIFIED_CLOSED' &&
          (c.severity === 'CRITICAL' || c.severity === 'HIGH' || isAdmin || Boolean(effectivePermissions.dispatchHODConfirm)) &&
          !dismissedPopupKeys.includes(`OP_CAPA_${c.id}`)
      ).length;
    }
    if (isAdmin || effectivePermissions.sopFloorAccess || effectivePermissions.tqmAccess) {
      count += sopQcChecks.filter(
        (c) =>
          c.date === todayStr &&
          (c.dropBend === 'Fail' || c.fitting === 'Fail' || c.color === 'Fail') &&
          !dismissedPopupKeys.includes(`OP_SOPQC_${c.id}`)
      ).length;
      count += qcLogs.filter(
        (q) =>
          q.date === todayStr &&
          (q.status === 'Rejected' || q.status === 'Hold') &&
          !dismissedPopupKeys.includes(`OP_QC_${q.id}`)
      ).length;
    }

    // 6. Scheduled Shift Weight & Output Check
    if (isShiftInChargeWeightCheckUser) {
      const slot = getActiveWeightOutputSlot(nowDate);
      if (slot && !getCompletedWeightSlots().includes(slot.slotKey)) {
        count += 1;
      }
    }

    return count;
  }, [
    isSuspendedAccount,
    popupClockNow,
    hasDispatchAccess,
    effectivePermissions,
    dispatchEntries,
    dismissedPopupKeys,
    isAdmin,
    sopScrapPipeline,
    sopMixingReports,
    hasDieselAccess,
    dieselRequests,
    dieselGrns,
    hasSpecialOrderAccess,
    specialOrderProductions,
    specialOrderWhDispatches,
    powerCutLogs,
    scrapSalesInvoices,
    qualityTrials,
    tqmCapas,
    sopQcChecks,
    qcLogs,
    isShiftInChargeWeightCheckUser,
  ]);

  // Compute allowed sidebar navigation tabs strictly from effectivePermissions
  const allowedTabs = useMemo<DowntimeTab[]>(() => {
    if (isSuspendedAccount) return [];
    const tabs: DowntimeTab[] = [];
    if (isAdmin || effectivePermissions.viewMachineStatus) tabs.push('status');
    if (isAdmin || effectivePermissions.logDowntime) tabs.push('log');
    if (isAdmin || effectivePermissions.viewDailyHours) tabs.push('daily');
    if (hasDispatchAccess) tabs.push('dispatch');
    if (hasSpecialOrderAccess) tabs.push('special_orders');
    if (isAdmin || effectivePermissions.productionPlanningAccess) {
      tabs.push('prod_planning');
    }
    if (hasDieselAccess) tabs.push('diesel');
    if (isAdmin || effectivePermissions.powerGenAccess) {
      tabs.push('power_gen');
    }
    if (isAdmin || effectivePermissions.sopFloorAccess) {
      tabs.push('sop_overview', 'sop_production', 'sop_qc');
    }
    if (hasQualityTrialAccess) tabs.push('quality_trials');
    if (hasTqmAccess) tabs.push('tqm');
    if (isAdmin || effectivePermissions.sopScrapSend) {
      tabs.push('sop_scrap');
    }
    if (isAdmin || effectivePermissions.sopRecyclingConfirm) {
      tabs.push('sop_recycling');
    }
    if (hasScrapSalesAccess) {
      tabs.push('scrap_sales');
    }
    if (isAdmin || effectivePermissions.sopMixingAccess) {
      tabs.push('sop_mixing');
    }
    if (isAdmin || effectivePermissions.sopHandoverAccess) {
      tabs.push('sop_handover');
    }
    if (isAdmin || effectivePermissions.attendanceLogger) tabs.push('attendance');
    if (isAdmin) tabs.push('prod_report');
    if (isAdmin) tabs.push('rep');
    if (isAdmin || effectivePermissions.manageMachinesAndSync) tabs.push('data');
    return tabs;
  }, [
    isSuspendedAccount,
    effectivePermissions,
    hasDispatchAccess,
    hasSpecialOrderAccess,
    hasQualityTrialAccess,
    hasTqmAccess,
    hasScrapSalesAccess,
    hasDieselAccess,
    isAdmin,
  ]);
  allowedTabsRef.current = allowedTabs;

  // Automatically switch active view to the first permitted tab whenever permissions change
  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeDowntimeTab)) {
      setActiveDowntimeTab(allowedTabs[0]);
    }
  }, [allowedTabs, activeDowntimeTab]);

  // Handlers for Downtime Entries
  const handleSaveEntry = async (entry: DowntimeEntry) => {
    const current = getStoredEntries();
    const existingIdx = current.findIndex((e) => e.id === entry.id);
    let updated: DowntimeEntry[];
    if (existingIdx >= 0) {
      updated = [...current];
      updated[existingIdx] = entry;
    } else {
      updated = [entry, ...current];
    }
    saveStoredEntries(updated);
    setEntries(updated);
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);

    await syncEntryToFirebase(entry);
    setEntries(getStoredEntries());
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
  };

  const handleSaveEntriesBatch = async (newEntries: DowntimeEntry[]) => {
    if (!newEntries.length) return;
    const current = getStoredEntries();
    const incomingIds = new Set(newEntries.map((e) => e.id));
    const filtered = current.filter((e) => !incomingIds.has(e.id));
    const updated = [...newEntries, ...filtered];
    saveStoredEntries(updated);
    setEntries(updated);
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);

    await Promise.all(newEntries.map((entry) => syncEntryToFirebase(entry)));
    setEntries(getStoredEntries());
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
  };

  const handleDeleteEntry = async (_id: string) => {
    // Posted entries are permanent audit records and cannot be deleted by anyone.
    return;
  };

  const handleRestoreRunning = async (entryId: string, _machineName: string) => {
    if (!effectivePermissions.logDowntime && !isAdmin) return;
    const current = getStoredEntries();
    const existing = current.find((e) => e.id === entryId);
    if (!existing) return;

    existing.end = dtl(new Date());
    existing.upd = Date.now();
    saveStoredEntries(current);
    setEntries([...current]);
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);

    await syncEntryToFirebase(existing);
    setEntries(getStoredEntries());
    setPendingSyncCount(getUnifiedPendingQueueBreakdown().totalPending);
  };

  const handleLogStoppageFromBoard = (machineName: string) => {
    if (!effectivePermissions.logDowntime && !isAdmin) return;
    setPrefilledMachine(machineName);
    setActiveDowntimeTab('log');
  };

  const handleReporterChange = (name: string) => {
    setCurrentReporter(name);
    setCurrentReporterName(name);
  };

  const handleCopyDirectLink = () => {
    navigator.clipboard.writeText(directAppUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleLogout = async () => {
    updateAppBadgeCount(0);
    await flushOutboxesAndLogout();
    setUser(null);
    setPlantUsers([]);
  };

  const handleManualSyncNow = async () => {
    try {
      const res = await runFullCloudSyncNow(true);
      setEntries(res.data.entries);
      setMachines(res.data.machines);
      setDispatchEntries(res.data.dispatches);
      setSopProductionLogs(res.data.sopProduction);
      setSopQcChecks(res.data.sopQc);
      setSopScrapPipeline(res.data.sopScrap);
      setSopMixingReports(res.data.sopMixing);
      setSopHandovers(res.data.sopHandovers);
      setUploadedBackgroundDispatches(res.data.histDispatches);
      setMonthlyPlans(res.data.plans);
      setDieselTank(res.data.dieselTank);
      setDieselRequests(res.data.dieselRequests);
      setDieselGrns(res.data.dieselGrns);
      setPowerCutLogs(res.data.powerCutLogs);
      setGeneratorLogs(res.data.generatorLogs);
      setSpecialOrders(res.data.specialOrders);
      setSpecialOrderProductions(res.data.specialOrderProductions);
      setSpecialOrderWhDispatches(res.data.specialOrderWhDispatches);
      setQualityTrials(res.data.qualityTrials);
      setScrapSalesInvoices(res.data.scrapSalesInvoices);
      setTqmCapas(res.data.tqmCapas);
      setAttendanceBatch(res.data.attendanceBatches);
      setQcLogs(res.data.qcLogs);
      setPlantUsers(res.data.plantUsers);
      setPendingSyncCount(res.pendingAfter.totalPending);
      setLastLiveHeartbeat(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      if (res.ok) {
        setSyncStatus('synced');
        setSyncStatusMsg(
          `Always Online Verified (${res.latencyMs} ms · ${res.counts.downtime} downtime, ${res.counts.dispatch} dispatch, ${res.counts.specialOrderProd + res.counts.specialOrderWh} special order)`
        );
      } else {
        setSyncStatus('synced');
        setSyncStatusMsg('Always Online · Background sync active');
      }
    } catch {
      setSyncStatus('synced');
    }
  };

  const handleSelectNavTab = (tab: DowntimeTab) => {
    setActiveDowntimeTab(tab);
    setMobileMenuOpen(false);
  };

  const handleDieselSubTabHandled = useCallback(() => {
    setRequestedDieselSubTab(null);
  }, []);

  // 1. Initial Auth Loading Screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center text-slate-700 gap-3 font-sans">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F1E36] text-white shadow-sm">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
          Initializing LG PLAST Operations System
        </div>
      </div>
    );
  }

  // 2. MANDATORY LOGIN GATE
  if (!user) {
    return (
      <LoginGate
        onLoginSuccess={() => {
          const session = getActiveSessionUser();
          setPlantUsers(getLocalPlantUsers());
          if (session) {
            setUser(session);
            const namePart =
              session.displayName ||
              (session.email ? session.email.split('@')[0].toUpperCase() : '') ||
              'OPERATOR';
            setCurrentReporter(namePart);
            setCurrentReporterName(namePart);
          }
          setAuthLoading(false);
        }}
      />
    );
  }

  // 2C. LIVE CROSS-DEVICE REVOCATION / SUSPENSION LOCKOUT
  if (isSuspendedAccount) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4 text-slate-800 font-sans">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 text-center space-y-4 shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 border border-rose-200 text-rose-600">
            <Lock className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900">Account Access Suspended</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Access for <span className="font-mono font-semibold text-slate-800">{user.email}</span> has been revoked or suspended by the Plant Administrator.
            </p>
            <p className="text-[11px] text-slate-500">
              Ask <span className="font-mono font-semibold text-[#0F1E36]">{PRIMARY_ADMIN_EMAIL}</span> or <span className="font-mono font-semibold text-[#0F1E36]">farooq@lg.com</span> to tap <b>Unblock &amp; Create All in APK</b> under Admin Access &amp; Sync, then tap Retry below.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={async () => {
                resetFirestorePathAccessCache();
                await auth.currentUser?.reload().catch(() => {});
                await auth.currentUser?.getIdToken(true).catch(() => {});
                await reconnectFirestoreNetwork(true).catch(() => false);
                const latest = await fetchPlantUsersDirectory().catch(() => getLocalPlantUsers());
                setPlantUsers(latest);
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-800 transition"
            >
              <RefreshCw className="h-4 w-4 text-[#0F1E36]" />
              <span>Retry Clearance Check</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0F1E36] hover:bg-[#193054] px-4 py-2.5 text-xs font-bold text-white transition"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  type NavItemConfig = {
    id: DowntimeTab;
    group: '1. Live Floor Operations' | '2. Daily SOP Floor APKs' | '3. Reports, Attendance & Admin';
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    badge?: number;
    adminTag?: boolean;
  };

  // Arranged strictly by floor operational importance
  const allNavItems: NavItemConfig[] = [
    // Priority 1: Live Floor Operations
    {
      id: 'status',
      group: '1. Live Floor Operations',
      label: 'Machine Status',
      subtitle: 'Live Floor Board & Weight',
      icon: <Activity className="h-4 w-4" />,
    },
    {
      id: 'log',
      group: '1. Live Floor Operations',
      label: 'Log Downtime',
      subtitle: 'Single & All Machines',
      icon: <Plus className="h-4 w-4" />,
    },
    {
      id: 'dispatch',
      group: '1. Live Floor Operations',
      label: 'Dispatch System',
      subtitle: 'Shift → WH → HOD',
      icon: <Truck className="h-4 w-4" />,
      badge: actionableDispatchCount,
    },
    {
      id: 'special_orders',
      group: '1. Live Floor Operations',
      label: 'Special Orders (39–46)',
      subtitle: 'Factory Stock · WH Dispatch',
      icon: <Layers className="h-4 w-4" />,
      badge: specialOrderBadgeCount,
    },
    {
      id: 'prod_planning',
      group: '1. Live Floor Operations',
      label: 'Production Planning',
      subtitle: 'Monthly Plan & Uploads',
      icon: <ClipboardList className="h-4 w-4" />,
    },
    {
      id: 'diesel',
      group: '1. Live Floor Operations',
      label: 'Diesel Bowser & GRN',
      subtitle: 'Fuel Issue · Meter · Tank',
      icon: <Fuel className="h-4 w-4" />,
      badge: dieselBadgeCount,
    },
    {
      id: 'power_gen',
      group: '1. Live Floor Operations',
      label: 'Power Cut & Generator',
      subtitle: 'Outages · Gen Fuel (L)',
      icon: <Zap className="h-4 w-4" />,
      badge: powerCutLogs.filter((p) => p?.status === 'ONGOING' || !p?.timeBack).length,
    },
    // Priority 2: Daily SOP Floor APKs
    {
      id: 'sop_production',
      group: '2. Daily SOP Floor APKs',
      label: 'Production Logger',
      subtitle: 'Job Cards & WA Parser',
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      id: 'sop_qc',
      group: '2. Daily SOP Floor APKs',
      label: 'QC Check APK',
      subtitle: 'Inspections & WA Parser',
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: 'quality_trials',
      group: '2. Daily SOP Floor APKs',
      label: 'Quality Trial Reports',
      subtitle: 'ISO · QMS · ASTM · SAZ PDF',
      icon: <FlaskConical className="h-4 w-4" />,
      badge:
        isAdmin || effectivePermissions.dispatchHODConfirm
          ? qualityTrials.filter(
              (t) => t && !t.hodSignature && !t.trialApprovals?.productionHod?.signature
            ).length
          : 0,
    },
    {
      id: 'tqm',
      group: '2. Daily SOP Floor APKs',
      label: 'TQM Command Center',
      subtitle: 'COPQ · 360° Link · CAPA',
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: tqmCapas.filter((c) => c && c.status !== 'VERIFIED_CLOSED').length,
    },
    {
      id: 'sop_scrap',
      group: '2. Daily SOP Floor APKs',
      label: 'Scrap Send APK',
      subtitle: 'Operator → Recycling',
      icon: <Send className="h-4 w-4" />,
    },
    {
      id: 'sop_recycling',
      group: '2. Daily SOP Floor APKs',
      label: 'Recycling Team APK',
      subtitle: 'Process → Mixer Alert',
      icon: <Recycle className="h-4 w-4" />,
      badge: sopRecyclingBadgeCount,
    },
    {
      id: 'scrap_sales',
      group: '2. Daily SOP Floor APKs',
      label: 'Scrap Sales & Invoice',
      subtitle: 'Colour · White · Empty Bags PDF',
      icon: <FileSpreadsheet className="h-4 w-4" />,
      badge:
        isAdmin || effectivePermissions.dispatchHODConfirm
          ? scrapSalesInvoices.filter((s) => s?.status === 'ISSUED').length
          : 0,
    },
    {
      id: 'sop_mixing',
      group: '2. Daily SOP Floor APKs',
      label: 'Mixing & WH Stock',
      subtitle: 'Batches · Sweeping · HOD',
      icon: <FlaskConical className="h-4 w-4" />,
      badge: sopMixingBadgeCount,
    },
    {
      id: 'sop_handover',
      group: '2. Daily SOP Floor APKs',
      label: 'Shift Handover APK',
      subtitle: 'Supervisor Floor Log',
      icon: <Layers className="h-4 w-4" />,
    },
    {
      id: 'sop_overview',
      group: '2. Daily SOP Floor APKs',
      label: 'SOP Floor Overview',
      subtitle: 'KPIs & Downtime Pareto',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    // Priority 3: Reports, Attendance & Admin
    {
      id: 'daily',
      group: '3. Reports, Attendance & Admin',
      label: 'Daily Hours',
      subtitle: 'Shift Availability',
      icon: <Calendar className="h-4 w-4" />,
    },
    {
      id: 'attendance',
      group: '3. Reports, Attendance & Admin',
      label: 'Attendance Logger',
      subtitle: 'WhatsApp Roll & Excel',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'prod_report',
      group: '3. Reports, Attendance & Admin',
      label: 'Production Report',
      subtitle: 'Admin · Background 6-Sheet Excel',
      icon: <BarChart3 className="h-4 w-4" />,
      adminTag: true,
    },
    {
      id: 'rep',
      group: '3. Reports, Attendance & Admin',
      label: 'Downtime Excel',
      subtitle: 'Admin Only Excel Report',
      icon: <FileSpreadsheet className="h-4 w-4" />,
      adminTag: true,
    },
    {
      id: 'data',
      group: '3. Reports, Attendance & Admin',
      label: isAdmin ? 'Admin Access & Sync' : 'Machines & Sync',
      subtitle: isAdmin ? 'Roles & Confidentiality' : 'Cloud Sync & Backup',
      icon: <RefreshCw className="h-4 w-4" />,
      adminTag: isAdmin,
    },
  ];

  const navItems = allNavItems.filter((item) => allowedTabs.includes(item.id));
  const navGroups: Array<NavItemConfig['group']> = [
    '1. Live Floor Operations',
    '2. Daily SOP Floor APKs',
    '3. Reports, Attendance & Admin',
  ];

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${activeDisplayTheme.bgClass}`}>
      {/* Formal Corporate Header (Coordinated with Active Display Theme) */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200 ${activeDisplayTheme.headerBg}`}>
        <div className="flex items-center justify-between px-3 py-2 sm:px-5">
          <div className="flex items-center gap-2.5">
            {/* Mobile Left Drawer Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`md:hidden rounded-lg border p-2 transition ${activeDisplayTheme.headerBtnClass}`}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <LgplastLogo
              size="md"
              variant={activeDisplayTheme.isDarkCanvas ? 'dark' : 'light'}
              showSubtitle={false}
            />

            <div className={`border-l pl-2.5 ${activeDisplayTheme.headerDivider}`}>
              <div className="flex items-center gap-2">
                <span className={`text-sm sm:text-base font-bold tracking-tight ${activeDisplayTheme.headerTitleText}`}>
                  LG PLAST
                </span>
                <span className={`hidden sm:inline text-xs font-medium ${activeDisplayTheme.headerSubtleText}`}>
                  Plant Operations
                </span>
              </div>
              <div className={`flex items-center gap-2 text-[11px] tabular-nums ${activeDisplayTheme.headerSubtleText}`}>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>
                    {`Always Online · ${lastLiveHeartbeat}`}
                  </span>
                </span>

                {pendingSyncCount > 0 ? (
                  <span className={`text-[10px] font-medium ${activeDisplayTheme.isDarkCanvas ? 'text-sky-400' : 'text-sky-700'}`}>
                    · Auto-Syncing ({pendingSyncCount})
                  </span>
                ) : (
                  <span className={`hidden sm:inline text-[10px] font-medium ${activeDisplayTheme.isDarkCanvas ? 'text-emerald-400' : 'text-emerald-700'}`}>
                    · Live Stream
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Header Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">

            {!isSuspendedAccount && (
              <button
                type="button"
                onClick={() => setIsMessageBoxOpen((v) => !v)}
                className={`relative flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition tabular-nums ${
                  messageBoxCount > 0
                    ? 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
                    : activeDisplayTheme.headerBtnClass
                }`}
                title="Open Message Box — review all alerts & handovers without interrupting active work"
              >
                <Inbox
                  className={`h-3.5 w-3.5 ${
                    messageBoxCount > 0
                      ? 'text-amber-700'
                      : activeDisplayTheme.isDarkCanvas
                      ? 'text-sky-300'
                      : 'text-[#0F1E36]'
                  }`}
                />
                <span className="hidden sm:inline">Message Box</span>
                {messageBoxCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {messageBoxCount}
                  </span>
                )}
              </button>
            )}

            {actionableDispatchCount > 0 && hasDispatchAccess && (
              <button
                type="button"
                onClick={() => {
                  setActiveDowntimeTab('dispatch');
                  setRequestedDispatchStage(
                    effectivePermissions.dispatchWHConfirm ? 'wh' : 'hod'
                  );
                }}
                className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition tabular-nums"
              >
                <Bell className="h-3.5 w-3.5 text-amber-700" />
                <span className="hidden sm:inline">Pending Dispatch:</span>
                <span>{actionableDispatchCount}</span>
              </button>
            )}

            {(isAdmin || effectivePermissions.powerGenAccess) &&
              powerCutLogs.some((p) => p && (p.status === 'ONGOING' || !p.timeBack)) && (
                <button
                  type="button"
                  onClick={() => {
                    setRequestedPowerGenSubTab('power_cuts');
                    setActiveDowntimeTab('power_gen');
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 transition tabular-nums"
                >
                  <Zap className="h-3.5 w-3.5 text-rose-600" />
                  <span className="hidden md:inline">Power Outage:</span>
                  <span>
                    {powerCutLogs.filter((p) => p && (p.status === 'ONGOING' || !p.timeBack)).length}
                  </span>
                </button>
              )}

            {/* Phone OS Push Notification Controls */}
            {pushPermission !== 'unsupported' && pushPermission !== 'denied' && (
              <div className="flex items-center gap-1">
                {pushPermission === 'granted' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleTestPhonePush}
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${activeDisplayTheme.headerBtnClass}`}
                      title="Device push notifications active — click to send test alert"
                    >
                      <BellRing className={`h-3.5 w-3.5 ${activeDisplayTheme.isDarkCanvas ? 'text-emerald-400' : 'text-emerald-700'}`} />
                      <span className="hidden md:inline">
                        {pushTestStatus || 'Push Active'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePushSound}
                      className={`rounded-lg border p-1.5 transition ${activeDisplayTheme.headerBtnClass}`}
                      title={pushSoundOn ? 'Mute alert tone' : 'Unmute alert tone'}
                    >
                      {pushSoundOn ? (
                        <Volume2 className={`h-3.5 w-3.5 ${activeDisplayTheme.isDarkCanvas ? 'text-sky-300' : 'text-[#0F1E36]'}`} />
                      ) : (
                        <VolumeX className={`h-3.5 w-3.5 ${activeDisplayTheme.isDarkCanvas ? 'text-slate-400' : 'text-slate-500'}`} />
                      )}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnablePhonePush}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition border ${
                      activeDisplayTheme.isDarkCanvas
                        ? 'border-sky-400/35 bg-[#193054] text-white hover:bg-[#224172]'
                        : 'border-[#0F1E36] bg-[#0F1E36] text-white hover:bg-[#193054]'
                    }`}
                    title="Enable live device push notifications"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {pushTestStatus || 'Enable Alerts'}
                    </span>
                  </button>
                )}
              </div>
            )}

            <button
              onClick={handleCopyDirectLink}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${activeDisplayTheme.headerBtnClass}`}
              title="Copy Application Link"
            >
              <Share2 className={`h-3.5 w-3.5 ${activeDisplayTheme.isDarkCanvas ? 'text-sky-300' : 'text-[#0F1E36]'}`} />
              <span className="hidden lg:inline">{copiedLink ? 'Link Copied' : 'Share'}</span>
            </button>

            {isInstallable && !isInstalled ? (
              <button
                onClick={() => install()}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition shadow-2xs border ${
                  activeDisplayTheme.isDarkCanvas
                    ? 'border-sky-400/35 bg-[#193054] hover:bg-[#224172]'
                    : 'border-[#0F1E36] bg-[#0F1E36] hover:bg-[#193054]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            ) : (
              <button
                onClick={() => setIsInstallModalOpen(true)}
                className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${activeDisplayTheme.headerBtnClass}`}
              >
                <Smartphone className={`h-3.5 w-3.5 ${activeDisplayTheme.isDarkCanvas ? 'text-sky-300' : 'text-[#0F1E36]'}`} />
                <span className="hidden lg:inline">Install App</span>
              </button>
            )}

            <div className={`flex items-center gap-2 pl-2 border-l ${activeDisplayTheme.headerDivider}`}>
              <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white uppercase border ${
                activeDisplayTheme.isDarkCanvas
                  ? 'bg-[#193054] border-sky-400/35'
                  : 'bg-[#0F1E36] border-[#0F1E36]'
              }`}>
                {user.displayName?.slice(0, 1) || user.email?.slice(0, 1) || 'U'}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className={`text-[11px] font-semibold leading-tight truncate max-w-[130px] ${activeDisplayTheme.headerTitleText}`}>
                  {user.displayName || user.email?.split('@')[0]}
                </span>
                <span className={`text-[9px] font-medium uppercase leading-none ${activeDisplayTheme.headerSubtleText}`}>
                  {effectiveRoleLabel}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className={`rounded-lg p-1.5 transition ${activeDisplayTheme.headerLogoutBtnClass}`}
                title="Sign Out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* FORMAL CORPORATE WORKSPACE: Executive Navy Sidebar + 0.2cm Divider + White/Cream Polymer Watermarked Canvas */}
      <div className="flex flex-1 min-h-0 relative">
        {/* Mobile Overlay Backdrop */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs md:hidden"
          />
        )}

        {/* LEFT NAVIGATION PANEL (Matches Selected Display Theme — Slightly Darker Formal Shade) */}
        <aside
          className={`${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          } fixed md:static inset-y-0 left-0 z-30 w-64 md:w-60 shrink-0 border-r flex flex-col justify-between transition-all duration-200 pt-16 md:pt-4 pb-4 px-3 overflow-y-auto print:hidden ${activeDisplayTheme.sidebarBg}`}
        >
          <div className="space-y-4">
            {/* Official LG PLAST Factory Brand Card */}
            <div className={`rounded-lg border p-2.5 flex items-center justify-center shadow-2xs bg-white ${
              activeDisplayTheme.isDarkCanvas ? 'border-white/15' : 'border-slate-300/80'
            }`}>
              <LgplastLogo size="md" variant="light" />
            </div>

            {/* Confidentiality Clearance Card */}
            <div className={`rounded-lg border p-3 space-y-1 transition-colors ${activeDisplayTheme.sidebarCard}`}>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-semibold uppercase tracking-wider ${activeDisplayTheme.sidebarSubtleText}`}>
                  Access Clearance
                </span>
                <Lock className={`h-3 w-3 ${activeDisplayTheme.sidebarSubtleText}`} />
              </div>
              <div className={`text-xs font-semibold truncate ${activeDisplayTheme.isDarkCanvas ? 'text-white' : 'text-slate-900'}`}>
                {effectiveRoleLabel}
              </div>
              <div className={`text-[10px] truncate ${activeDisplayTheme.sidebarSubtleText}`}>{user.email}</div>
            </div>

            {/* Section Menu Buttons (Arranged by Floor Operational Importance) */}
            <nav className="space-y-3">
              {navGroups.map((groupTitle) => {
                const groupItems = navItems.filter((item) => item.group === groupTitle);
                if (groupItems.length === 0) return null;
                return (
                  <div key={groupTitle} className="space-y-1">
                    <div className={`px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider ${activeDisplayTheme.sidebarGroupText}`}>
                      {groupTitle}
                    </div>
                    {groupItems.map((item) => {
                      const isActive = activeDowntimeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectNavTab(item.id)}
                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left border transition ${
                            isActive
                              ? activeDisplayTheme.sidebarItemActive
                              : activeDisplayTheme.sidebarItemIdle
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                                isActive ? 'bg-white/15 text-white' : activeDisplayTheme.sidebarIconIdle
                              }`}
                            >
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                                <span>{item.label}</span>
                                {item.adminTag && (
                                  <span
                                    className={`rounded px-1 py-0.5 text-[8px] font-semibold border ${
                                      isActive || activeDisplayTheme.isDarkCanvas
                                        ? 'bg-white/15 text-slate-200 border-white/20'
                                        : 'bg-[#0F1E36]/10 text-[#0F1E36] border-[#0F1E36]/25'
                                    }`}
                                  >
                                    ADMIN
                                  </span>
                                )}
                              </div>
                              <div
                                className={`text-[10px] truncate ${
                                  isActive
                                    ? 'text-slate-200'
                                    : activeDisplayTheme.sidebarSubtleText
                                }`}
                              >
                                {item.subtitle}
                              </div>
                            </div>
                          </div>

                          {typeof item.badge === 'number' && item.badge > 0 && (
                            <span className="shrink-0 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          <div className={`pt-4 mt-4 border-t px-2 text-[10px] space-y-1 ${activeDisplayTheme.sidebarBorderTop} ${activeDisplayTheme.sidebarSubtleText}`}>
            <div className={`font-semibold ${activeDisplayTheme.isDarkCanvas ? 'text-slate-300' : 'text-slate-900'}`}>
              Audit Record Policy
            </div>
            <div>Submitted production and dispatch entries are locked for compliance.</div>
          </div>
        </aside>

        {/* EXACT 0.2CM VERTICAL DIVIDING BAR (Theme-Matched Formal Divider) */}
        <div
          aria-hidden="true"
          className={`w-[0.2cm] shrink-0 transition-colors duration-200 print:hidden ${activeDisplayTheme.dividerClass}`}
          title="LG PLAST Workspace Divider"
        />

        {/* RIGHT WIDER DISPLAY INTERFACE (Formal Slate Default + Polymer Structure Watermark) */}
        <main
          className={`relative flex-1 min-w-0 px-3 py-4 sm:px-6 overflow-y-auto transition-colors duration-300 ${activeDisplayTheme.bgClass}`}
        >
          {/* 3D Polymer Molecular Structure Background Watermark (APK Workspace Only — Excluded from Reports) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-0 right-0 left-0 md:left-[calc(15rem+0.2cm)] z-0 overflow-hidden select-none print:hidden"
          >
            <img
              src={polymerWatermarkImg}
              alt=""
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover transition-opacity duration-300 ${
                activeDisplayTheme.isDarkCanvas
                  ? 'opacity-[0.09] invert'
                  : 'opacity-[0.12] mix-blend-multiply'
              }`}
            />
          </div>

          <div className="relative z-10 mx-auto max-w-6xl space-y-4">
            {/* Compact Display Bar: Formal Dropdown Colour Selector Only + Screen Awake Toggle */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[11px] shadow-2xs print:hidden transition-colors ${activeDisplayTheme.displayBarClass}`}
            >
              <div className="flex items-center gap-2 font-medium">
                <span className={`inline-block h-3 w-3 rounded border ${activeDisplayTheme.swatchClass}`} />
                <label
                  htmlFor="lgplast-theme-select"
                  className={`font-semibold ${activeDisplayTheme.displayLabelText}`}
                >
                  Display Theme:
                </label>
                <select
                  id="lgplast-theme-select"
                  aria-label="Select display background colour"
                  value={activeDisplayTheme.id}
                  onChange={(e) => handleSelectDisplayTheme(e.target.value)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold focus:outline-none focus:ring-1 ${activeDisplayTheme.selectClass}`}
                >
                  {DISPLAY_THEMES.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !keepAwakeEnabled;
                  setKeepAwakeEnabled(next);
                  try {
                    localStorage.setItem('lgplast_keep_awake', next ? '1' : '0');
                  } catch {}
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                  keepAwakeEnabled
                    ? activeDisplayTheme.isDarkCanvas
                      ? 'bg-[#193054] text-white border-sky-400/35 hover:bg-[#224172]'
                      : 'bg-[#0F1E36] text-white border-[#0F1E36] hover:bg-[#193054]'
                    : activeDisplayTheme.headerBtnClass
                }`}
                title="Prevents device screen from sleeping so dashboard stays active continuously"
              >
                {keepAwakeEnabled
                  ? wakeLockActive
                    ? 'Screen Awake: Active'
                    : 'Keep Screen On: Enabled'
                  : 'Keep Screen On: Off'}
              </button>
            </div>

            {/* One-Tap Phone Push Notification Opt-In Banner */}
            {pushPermission === 'default' && !pushBannerDismissed && (
              <div className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-2xs print:hidden transition-colors ${activeDisplayTheme.bannerClass}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${
                    activeDisplayTheme.isDarkCanvas ? 'bg-[#193054] border border-sky-400/30' : 'bg-[#0F1E36]'
                  }`}>
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className={`font-semibold ${activeDisplayTheme.headerTitleText}`}>
                      Enable Device Push Notifications
                    </div>
                    <div className={`text-[11px] ${activeDisplayTheme.bannerSubText}`}>
                      Receive instant phone and desktop notifications for Dispatch, Diesel approvals, SOP handovers, shift weight updates, and stoppages.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleEnablePhonePush}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition ${
                      activeDisplayTheme.isDarkCanvas
                        ? 'bg-[#193054] border border-sky-400/35 hover:bg-[#224172]'
                        : 'bg-[#0F1E36] hover:bg-[#193054]'
                    }`}
                  >
                    Enable Notifications
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPushBannerDismissed(true);
                      try {
                        localStorage.setItem('lgplast_push_banner_dismissed_v1', '1');
                      } catch {}
                    }}
                    className={`rounded-lg p-1 transition ${activeDisplayTheme.headerLogoutBtnClass}`}
                    title="Dismiss banner"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Quick Mobile Navigation Bar */}
            <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none print:hidden">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNavTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    activeDowntimeTab === item.id
                      ? activeDisplayTheme.isDarkCanvas
                        ? 'bg-[#1E3A5F] text-white border border-[#3E6396]'
                        : 'bg-[#0F1E36] text-white border border-[#0F1E36]'
                      : `border ${activeDisplayTheme.mobileNavIdleClass}`
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {allowedTabs.length === 0 ? (
              <div className={`rounded-xl border p-8 text-center space-y-2 shadow-xs ${activeDisplayTheme.displayBarClass}`}>
                <Lock className="h-9 w-9 text-rose-500 mx-auto" />
                <h3 className={`text-base font-semibold ${activeDisplayTheme.headerTitleText}`}>Account Access Restricted</h3>
                <p className={`text-xs max-w-md mx-auto ${activeDisplayTheme.bannerSubText}`}>
                  Your account is currently restricted or has no modules assigned. Contact the Plant Administrator (<span className={`font-mono font-semibold ${activeDisplayTheme.headerTitleText}`}>h250862h@hit.ac.zw</span> / <span className={`font-mono font-semibold ${activeDisplayTheme.headerTitleText}`}>farooq@lg.com</span>).
                </p>
              </div>
            ) : (
              <ErrorBoundary
                inline
                scopeLabel={
                  allNavItems.find((item) => item.id === activeDowntimeTab)?.label || 'this module'
                }
                resetKey={activeDowntimeTab}
              >
                <Suspense
                  fallback={
                    <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 p-8 text-sm font-medium text-slate-600 shadow-sm">
                      Loading module…
                    </div>
                  }
                >
                {activeDowntimeTab === 'status' &&
                  (isAdmin || effectivePermissions.viewMachineStatus) && (
                    <MachineStatusBoard
                      machines={machines}
                      entries={entries}
                      dispatchEntries={dispatchEntries}
                      sopProductionLogs={sopProductionLogs}
                      sopScrapPipeline={sopScrapPipeline}
                      generatorLogs={generatorLogs}
                      powerCutLogs={powerCutLogs}
                      onOpenPowerGenTab={
                        isAdmin || effectivePermissions.powerGenAccess
                          ? (sub) => {
                              setRequestedPowerGenSubTab(sub || 'generator');
                              setActiveDowntimeTab('power_gen');
                            }
                          : undefined
                      }
                      onLogStoppage={handleLogStoppageFromBoard}
                      onRestoreRunning={handleRestoreRunning}
                      onSaveEntry={handleSaveEntry}
                      onOpenWeightOutputSchedule={
                        isShiftInChargeWeightCheckUser || isAdmin
                          ? () => {
                              const now = new Date();
                              const active = getActiveWeightOutputSlot(now);
                              if (active) {
                                setManualWeightCheckSlot(active);
                              } else {
                                const next = getNextWeightOutputSlot(now);
                                const todayLocal = ymd(now);
                                setManualWeightCheckSlot({
                                  slot: next.slot,
                                  slotKey: `${todayLocal}_MANUAL_${next.slot}`,
                                  slotDateStr: todayLocal,
                                  shiftLabel:
                                    now.getHours() >= 7 && now.getHours() < 19 ? 'Day' : 'Night',
                                  elapsedMins: 0,
                                });
                              }
                            }
                          : undefined
                      }
                      canQuickLog={isAdmin || Boolean(effectivePermissions.sopFloorAccess)}
                      canLogDowntime={isAdmin || Boolean(effectivePermissions.logDowntime)}
                      currentUserName={user.displayName || currentReporter}
                      currentUserEmail={user.email || ''}
                      displayTheme={activeDisplayTheme.id}
                    />
                  )}

                {activeDowntimeTab !== 'status' && (
                  <div
                    className="lgplast-section-shell space-y-4"
                    data-section-theme={activeDisplayTheme.id}
                    data-section-mode={activeDisplayTheme.isDarkCanvas ? 'dark' : 'light'}
                  >
                {activeDowntimeTab === 'log' && (isAdmin || effectivePermissions.logDowntime) && (
                  <LogDowntimeView
                    machines={machines}
                    entries={entries}
                    selectedMachineDefault={prefilledMachine}
                    onSaveEntry={handleSaveEntry}
                    onSaveEntriesBatch={handleSaveEntriesBatch}
                    onDeleteEntry={handleDeleteEntry}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                    onViewCertificate={(entry) => {
                      setCertificateEntry(entry);
                      setIsCertificateModalOpen(true);
                    }}
                  />
                )}

                {activeDowntimeTab === 'daily' &&
                  (isAdmin || effectivePermissions.viewDailyHours) && (
                    <DailyHoursView
                      machines={machines}
                      entries={entries}
                      isAdmin={isAdmin}
                    />
                  )}

                {activeDowntimeTab === 'dispatch' && hasDispatchAccess && (
                  <DispatchSystemView
                    machines={machines}
                    dispatchEntries={dispatchEntries}
                    allDispatchesWithBackground={allDispatchesWithBackground}
                    monthlyPlans={monthlyPlans}
                    sopProductionLogs={sopProductionLogs}
                    permissions={effectivePermissions}
                    isAdmin={isAdmin}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                    requestedStage={requestedDispatchStage}
                    onStageHandled={() => setRequestedDispatchStage(null)}
                  />
                )}

                {activeDowntimeTab === 'special_orders' && hasSpecialOrderAccess && (
                  <SpecialOrdersView
                    machines={machines}
                    orders={specialOrders}
                    prodEntries={specialOrderProductions}
                    whDispatches={specialOrderWhDispatches}
                    monthlyPlans={monthlyPlans}
                    permissions={effectivePermissions}
                    isAdmin={isAdmin}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                    requestedSubTab={requestedSpecialOrderSubTab}
                    onSubTabHandled={() => setRequestedSpecialOrderSubTab(null)}
                    onDataChanged={() => {
                      setSpecialOrders(getLocalSpecialOrders());
                      setSpecialOrderProductions(getLocalSpecialOrderProductions());
                      setSpecialOrderWhDispatches(getLocalSpecialOrderWhDispatches());
                      setDispatchEntries(getStoredDispatches());
                    }}
                  />
                )}

                {activeDowntimeTab === 'prod_planning' &&
                  (isAdmin || effectivePermissions.productionPlanningAccess) && (
                    <ProductionPlanningView
                      machines={machines}
                      allDispatches={allDispatchesWithBackground}
                      uploadedBackgroundDispatches={uploadedBackgroundDispatches}
                      monthlyPlans={monthlyPlans}
                      currentUserName={user.displayName || currentReporter}
                      isAdmin={isAdmin}
                    />
                  )}

                {activeDowntimeTab === 'diesel' && hasDieselAccess && (
                  <DieselBowserView
                    tank={dieselTank}
                    requests={dieselRequests}
                    grns={dieselGrns}
                    permissions={effectivePermissions}
                    isAdmin={isAdmin}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                    requestedSubTab={requestedDieselSubTab}
                    onSubTabHandled={handleDieselSubTabHandled}
                  />
                )}

                {activeDowntimeTab === 'power_gen' &&
                  (isAdmin || effectivePermissions.powerGenAccess) && (
                    <PowerCutAndGeneratorView
                      powerCutLogs={powerCutLogs}
                      generatorLogs={generatorLogs}
                      downtimeEntries={entries}
                      isAdmin={isAdmin}
                      currentUserName={user.displayName || currentReporter}
                      currentUserEmail={user.email || ''}
                      initialSubTab={requestedPowerGenSubTab}
                      onDataChanged={() => {
                        setEntries(getStoredEntries());
                        setPowerCutLogs(getLocalPowerCutLogs());
                        setGeneratorLogs(getLocalGeneratorLogs());
                      }}
                    />
                  )}

                {activeDowntimeTab === 'quality_trials' && hasQualityTrialAccess && (
                  <QualityTrialView
                    machines={machines}
                    trials={qualityTrials}
                    isAdmin={isAdmin}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                    requestedSubTab={requestedQualityTrialSubTab}
                    onSubTabHandled={() => setRequestedQualityTrialSubTab(null)}
                  />
                )}

                {activeDowntimeTab === 'tqm' && hasTqmAccess && (
                  <TqmSystemView
                    machines={machines}
                    downtimeEntries={entries}
                    dispatches={allDispatchesWithBackground}
                    monthlyPlans={monthlyPlans}
                    specialOrders={specialOrders}
                    specialOrderProductions={specialOrderProductions}
                    specialOrderWhDispatches={specialOrderWhDispatches}
                    qualityTrials={qualityTrials}
                    sopProductionLogs={sopProductionLogs}
                    sopQcChecks={sopQcChecks}
                    sopScrapPipeline={sopScrapPipeline}
                    sopMixingReports={sopMixingReports}
                    sopHandovers={sopHandovers}
                    scrapSalesInvoices={scrapSalesInvoices}
                    dieselRequests={dieselRequests}
                    dieselGrns={dieselGrns}
                    dieselTank={dieselTank}
                    powerCutLogs={powerCutLogs}
                    generatorLogs={generatorLogs}
                    attendanceBatch={attendanceBatch}
                    qcLogs={qcLogs}
                    tqmCapas={tqmCapas}
                    permissions={effectivePermissions}
                    isAdmin={isAdmin}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                    requestedSubTab={requestedTqmSubTab}
                    onSubTabHandled={() => setRequestedTqmSubTab(null)}
                  />
                )}

                {SOP_TAB_TO_SUBTAB[activeDowntimeTab] &&
                  allowedTabs.includes(activeDowntimeTab) && (
                    <SopFloorApkView
                      machines={machines}
                      downtimeEntries={entries}
                      productionLogs={sopProductionLogs}
                      qcChecks={sopQcChecks}
                      scrapPipeline={sopScrapPipeline}
                      mixingReports={sopMixingReports}
                      handovers={sopHandovers}
                      attendanceBatch={attendanceBatch}
                      permissions={effectivePermissions}
                      isAdmin={isAdmin}
                      currentUserName={user.displayName || currentReporter}
                      currentUserEmail={user.email || ''}
                      forcedSubTab={SOP_TAB_TO_SUBTAB[activeDowntimeTab]}
                      standaloneMode
                    />
                  )}

                {activeDowntimeTab === 'scrap_sales' && hasScrapSalesAccess && (
                  <ScrapSalesView
                    invoices={scrapSalesInvoices}
                    isAdmin={isAdmin}
                    currentUserName={user.displayName || currentReporter}
                    currentUserEmail={user.email || ''}
                  />
                )}

                {activeDowntimeTab === 'attendance' &&
                  (effectivePermissions.attendanceLogger || isAdmin) && (
                    <AttendanceLoggerApp
                      batch={attendanceBatch}
                      onUpdateBatch={setAttendanceBatch}
                      userEmail={user.email || ''}
                      isAdmin={isAdmin}
                    />
                  )}

                {activeDowntimeTab === 'prod_report' && isAdmin && (
                  <PeriodProductionReportView
                    machines={machines}
                    downtimeEntries={entries}
                    allDispatches={allDispatchesWithBackground}
                    sopProductionLogs={sopProductionLogs}
                    sopQcChecks={sopQcChecks}
                    dieselRequests={dieselRequests}
                    dieselGrns={dieselGrns}
                    dieselTank={dieselTank}
                    generatorLogs={generatorLogs}
                    powerCutLogs={powerCutLogs}
                    currentUserName={user.displayName || currentReporter}
                    isAdmin={isAdmin}
                  />
                )}

                {activeDowntimeTab === 'rep' && isAdmin && (
                  <PeriodReportView
                    machines={machines}
                    entries={entries}
                    isAdmin={isAdmin}
                  />
                )}

                {activeDowntimeTab === 'data' &&
                  (isAdmin || effectivePermissions.manageMachinesAndSync) && (
                    <SyncAndMachinesView
                      machines={machines}
                      entries={entries}
                      currentReporter={currentReporter}
                      isOnline={isOnline}
                      syncStatus={syncStatus}
                      syncStatusMessage={syncStatusMsg}
                      totalPendingCount={pendingSyncCount}
                      isAdmin={isAdmin}
                      onReporterChange={handleReporterChange}
                      onRefreshData={refreshLocalState}
                      onFullCloudSync={handleManualSyncNow}
                      onOpenAuthModal={() => setIsAuthModalOpen(true)}
                      onOpenInstallModal={() => setIsInstallModalOpen(true)}
                    />
                  )}
                  </div>
                )}
                </Suspense>
              </ErrorBoundary>
            )}
          </div>
        </main>
      </div>

      {/* Non-Disturbing Message Box Drawer (Opened ONLY on operator click — never interrupts APK workflow) */}
      {isMessageBoxOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex justify-end print:hidden"
          onClick={() => setIsMessageBoxOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-slate-100 text-slate-900 shadow-2xl border-l border-slate-200 flex flex-col h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-[#0F1E36] text-white border-b border-slate-700">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 border border-white/15">
                  <Inbox className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold tracking-tight text-white">
                      Message Box
                    </h2>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                      {messageBoxCount} active
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    All department alerts &amp; handover notices — review without interrupting work
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMessageBoxOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                title="Close Message Box"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messageBoxCount === 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
                  <Inbox className="h-8 w-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">Message Box is Clear</p>
                  <p className="text-xs text-slate-500">
                    No pending approvals, handovers, or operational alerts right now.
                  </p>
                </div>
              )}

              {hasDispatchAccess && (
                <DispatchPopupAlert
                  entries={dispatchEntries}
                  permissions={effectivePermissions}
                  dismissedKeys={dismissedPopupKeys}
                  onDismissKey={snoozePopupKey}
                  onNavigateToStage={(stage) => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('dispatch');
                    setRequestedDispatchStage(stage);
                  }}
                />
              )}

              {!isSuspendedAccount &&
                (isAdmin ||
                  Boolean(effectivePermissions.sopRecyclingConfirm) ||
                  Boolean(effectivePermissions.sopMixingAccess)) && (
                  <SopPopupAlert
                    scrapRecords={sopScrapPipeline}
                    mixingReports={sopMixingReports}
                    permissions={effectivePermissions}
                    isAdmin={isAdmin}
                    dismissedKeys={dismissedPopupKeys}
                    onDismissKey={snoozePopupKey}
                    onNavigateToSopTab={(subTab) => {
                      setIsMessageBoxOpen(false);
                      setActiveDowntimeTab(SUBTAB_TO_SOP_TAB[subTab]);
                    }}
                  />
                )}

              {hasDieselAccess && (
                <DieselPopupAlert
                  requests={dieselRequests}
                  grns={dieselGrns}
                  permissions={effectivePermissions}
                  isAdmin={isAdmin}
                  currentUserEmail={user.email || ''}
                  dismissedKeys={dismissedPopupKeys}
                  onDismissKey={snoozePopupKey}
                  onNavigateToDieselTab={(subTab) => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('diesel');
                    setRequestedDieselSubTab(subTab);
                  }}
                />
              )}

              {hasSpecialOrderAccess && (
                <SpecialOrderPopupAlert
                  prodEntries={specialOrderProductions}
                  whDispatches={specialOrderWhDispatches}
                  permissions={effectivePermissions}
                  isAdmin={isAdmin}
                  dismissedKeys={dismissedPopupKeys}
                  onDismissKey={snoozePopupKey}
                  onNavigateToSpecialOrders={(subTab) => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('special_orders');
                    setRequestedSpecialOrderSubTab(subTab);
                  }}
                />
              )}

              {!isSuspendedAccount && (
                <OperationsPopupAlert
                  powerCutLogs={powerCutLogs}
                  scrapSalesInvoices={scrapSalesInvoices}
                  qualityTrials={qualityTrials}
                  tqmCapas={tqmCapas}
                  qcLogs={qcLogs}
                  sopQcChecks={sopQcChecks}
                  permissions={effectivePermissions}
                  isAdmin={isAdmin}
                  dismissedKeys={dismissedPopupKeys}
                  onDismissKey={snoozePopupKey}
                  onNavigateToPowerGen={(subTab) => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('power_gen');
                    setRequestedPowerGenSubTab(subTab);
                  }}
                  onNavigateToScrapSales={() => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('scrap_sales');
                  }}
                  onNavigateToQualityTrials={(subTab) => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('quality_trials');
                    setRequestedQualityTrialSubTab(subTab);
                  }}
                  onNavigateToTqm={(subTab) => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('tqm');
                    setRequestedTqmSubTab(subTab);
                  }}
                  onNavigateToSopQc={() => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('sop_qc');
                  }}
                />
              )}

              {isShiftInChargeWeightCheckUser && (
                <ShiftWeightOutputPopupAlert
                  inMessageBox={true}
                  machines={machines}
                  entries={entries}
                  isEligibleUser={isShiftInChargeWeightCheckUser}
                  onSaveEntry={handleSaveEntry}
                  onOpenMachinesBoard={() => {
                    setIsMessageBoxOpen(false);
                    setActiveDowntimeTab('status');
                  }}
                  currentUserName={user.displayName || currentReporter}
                  currentUserEmail={user.email || ''}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Scheduled Weight Check Modal (Only opens when user explicitly clicks Weight Check on Machine Board) */}
      {manualWeightCheckSlot && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:hidden"
          onClick={() => setManualWeightCheckSlot(null)}
        >
          <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <ShiftWeightOutputPopupAlert
              machines={machines}
              entries={entries}
              isEligibleUser={true}
              manualOpenSlot={manualWeightCheckSlot}
              onCloseManual={() => setManualWeightCheckSlot(null)}
              onSaveEntry={handleSaveEntry}
              onOpenMachinesBoard={() => {
                setManualWeightCheckSlot(null);
                setActiveDowntimeTab('status');
              }}
              currentUserName={user.displayName || currentReporter}
              currentUserEmail={user.email || ''}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <PWAInstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        onInstallPrompt={install}
        isInstalled={isInstalled}
        isInstallable={isInstallable}
        isIOS={isIOS}
        isAndroid={isAndroid}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          const session = getActiveSessionUser();
          setPlantUsers(getLocalPlantUsers());
          if (session) {
            setUser(session);
            const namePart =
              session.displayName ||
              (session.email ? session.email.split('@')[0].toUpperCase() : '') ||
              'OPERATOR';
            setCurrentReporter(namePart);
            setCurrentReporterName(namePart);
          }
          setIsAuthModalOpen(false);
        }}
      />

      <SignedCertificateModal
        isOpen={isCertificateModalOpen}
        onClose={() => {
          setIsCertificateModalOpen(false);
          setCertificateEntry(null);
        }}
        entry={certificateEntry}
      />
    </div>
  );
}
