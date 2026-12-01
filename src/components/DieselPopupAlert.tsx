import React from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Fuel,
  PackagePlus,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { ymd } from '../services/downtimeCalc';
import { DieselFuelRequest, DieselGrnRecord, UserPermissions } from '../types';

export type DieselSubTab = 'request' | 'hod_approve' | 'dispense' | 'grn' | 'ledger';

interface DieselPopupAlertProps {
  requests: DieselFuelRequest[];
  grns: DieselGrnRecord[];
  permissions: UserPermissions;
  isAdmin: boolean;
  currentUserEmail: string;
  hasBlockingPopup?: boolean;
  dismissedKeys: string[];
  onDismissKey: (key: string) => void;
  onNavigateToDieselTab: (subTab: DieselSubTab) => void;
}

export const DieselPopupAlert: React.FC<DieselPopupAlertProps> = ({
  requests,
  grns,
  permissions,
  isAdmin,
  dismissedKeys,
  onDismissKey,
  onNavigateToDieselTab,
}) => {
  const nowMs = Date.now();
  const todayStr = ymd(new Date());

  const canApproveHod = isAdmin || Boolean(permissions.dieselHODApprove);
  const canRequestOrDispense = isAdmin || Boolean(permissions.dieselFuelRequest);
  const canSeeGrnNotice =
    isAdmin ||
    Boolean(permissions.dieselHODApprove) ||
    Boolean(permissions.dieselGRN) ||
    Boolean(permissions.dieselFuelRequest);

  // Alert 1: Production HOD receives live cross-device pop-up when any Fuel Request is submitted
  const pendingHodRequests = canApproveHod
    ? requests.filter(
        (r) =>
          r.status === 'PENDING_HOD' &&
          !dismissedKeys.includes(`DIESEL_${r.id}_PENDING_HOD`)
      )
    : [];

  // Alert 2: Diesel / Forklift / Bowser staff receive live pop-up once HOD approves & unlocks Stage 3
  const unlockedForDriver = canRequestOrDispense
    ? requests.filter(
        (r) =>
          r.status === 'APPROVED_FOR_DISPENSE' &&
          r.pdfUnlockedDispense &&
          !dismissedKeys.includes(`DIESEL_${r.id}_APPROVED_FOR_DISPENSE`)
      )
    : [];

  // Alert 3: Newly added OR updated non-historical Fuel GRNs (within 48h or today)
  const recentGrns = canSeeGrnNotice
    ? grns.filter((g) => {
        if (g.isHistoricalCsv) return false;
        const isFresh =
          g.date === todayStr || (typeof g.upd === 'number' && nowMs - g.upd <= 48 * 3600 * 1000);
        if (!isFresh) return false;
        return !dismissedKeys.includes(`DIESEL_GRN_${g.id}_${g.upd || 0}`);
      })
    : [];

  // Alert 4: Recently Dispensed vouchers (cross-device confirmation for HOD / Admin)
  const recentDispensed = canApproveHod
    ? requests.filter((r) => {
        if (r.isHistoricalCsv || r.status !== 'DISPENSED') return false;
        const isFresh =
          r.date === todayStr || (typeof r.upd === 'number' && nowMs - r.upd <= 24 * 3600 * 1000);
        if (!isFresh) return false;
        return !dismissedKeys.includes(`DIESEL_DISP_${r.id}_${r.upd || 0}`);
      })
    : [];

  if (
    pendingHodRequests.length === 0 &&
    unlockedForDriver.length === 0 &&
    recentGrns.length === 0 &&
    recentDispensed.length === 0
  ) {
    return null;
  }

  // Render Priority 1 & 2: Pending HOD or Approved for Meter Dispense
  if (pendingHodRequests.length > 0 || unlockedForDriver.length > 0) {
    const isHodMode = pendingHodRequests.length > 0;
    const activeList = isHodMode ? pendingHodRequests : unlockedForDriver;
    const latest = activeList[0];
    const targetSubTab: DieselSubTab = isHodMode ? 'hod_approve' : 'dispense';

    const handleOpen = () => {
      activeList.forEach((r) => onDismissKey(`DIESEL_${r.id}_${r.status}`));
      onNavigateToDieselTab(targetSubTab);
    };

    const handleSnooze = () => {
      activeList.forEach((r) => onDismissKey(`DIESEL_${r.id}_${r.status}`));
    };

    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white border border-white/15">
              {isHodMode ? <BellRing className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                {isHodMode
                  ? 'Diesel Request — HOD Approval Required'
                  : 'Diesel Approved — Bowser Meter Entry Open'}
              </h3>
              <p className="text-[11px] text-slate-300">
                {activeList.length}{' '}
                {isHodMode
                  ? 'fuel request(s) awaiting Production HOD approval'
                  : 'approved voucher(s) ready for meter reading entry'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDismissKey(`DIESEL_${latest.id}_${latest.status}`)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
            title="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F1E36] font-mono">
                <Fuel className="h-4 w-4 text-slate-600" />
                {latest.requestNo}
              </span>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                {latest.date} · {latest.shift} Shift
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  Vehicle / Forklift
                </div>
                <div className="font-semibold text-slate-900">{latest.vehicleOrForklift}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">Driver</div>
                <div className="font-semibold text-[#0F1E36]">{latest.driverName}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  {isHodMode ? 'Requested Volume' : 'Approved Volume'}
                </div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {isHodMode
                    ? `${latest.requestedLitres} L`
                    : `${latest.hodApprovedLitres ?? latest.requestedLitres} L`}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  {isHodMode ? 'Purpose' : 'Approved By'}
                </div>
                <div className="font-semibold text-slate-800 truncate">
                  {isHodMode
                    ? latest.purpose || 'Forklift Operations'
                    : latest.hodApprovedBy || 'Production HOD'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleSnooze}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
            >
              Remind Later
            </button>
            <button
              type="button"
              onClick={handleOpen}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-5 py-2 text-xs font-bold text-white shadow-xs transition"
            >
              {isHodMode ? (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Review &amp; Issue Fuel PDF</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Enter Meter Readings</span>
                </>
              )}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 3: Fuel GRN Added / Updated Online Across Devices
  if (recentGrns.length > 0) {
    const latest = recentGrns[0];
    const key = `DIESEL_GRN_${latest.id}_${latest.upd || 0}`;
    const isUpdated = Boolean(
      latest.upd &&
        latest.createdAt &&
        latest.upd - Date.parse(latest.createdAt) > 15000
    );

    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                {isUpdated ? 'Diesel GRN Updated Online' : 'Diesel GRN Logged Online'} (
                {recentGrns.length})
              </h3>
              <p className="text-[11px] text-slate-300">
                Synced live across all devices — Bowser tank level updated
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
            title="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between font-bold text-[#0F1E36] border-b border-emerald-200/80 pb-2">
              <span className="font-mono">
                {latest.grnNo} · {latest.supplierName}
              </span>
              <span className="tabular-nums text-slate-600">
                {latest.date} ({latest.shift})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-slate-500">Added Volume</div>
                <div className="text-base font-bold text-emerald-700 tabular-nums">
                  +{Number(latest.litresAdded || 0).toFixed(1)} L
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Tank Level After</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {Number(latest.tankLevelAfter || 0).toLocaleString()} L
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Received By</div>
                <div className="font-semibold text-[#0F1E36]">{latest.receiverName}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Verified / Updated By</div>
                <div className="font-semibold text-slate-800">
                  {latest.hodVerifiedBy || latest.receiverName}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => recentGrns.forEach((g) => onDismissKey(`DIESEL_GRN_${g.id}_${g.upd || 0}`))}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
            >
              Acknowledge
            </button>
            <button
              type="button"
              onClick={() => {
                recentGrns.forEach((g) => onDismissKey(`DIESEL_GRN_${g.id}_${g.upd || 0}`));
                onNavigateToDieselTab('ledger');
              }}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-5 py-2 text-xs font-bold text-white shadow-xs transition"
            >
              <Fuel className="h-4 w-4" />
              <span>Open Fuel GRN Ledger</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 4: Recently Dispensed Diesel Issue Completion
  const latestDisp = recentDispensed[0];
  const dispKey = `DIESEL_DISP_${latestDisp.id}_${latestDisp.upd || 0}`;
  return (
    <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/20 text-sky-200 border border-sky-400/30">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-white">
              Diesel Dispensed Online ({recentDispensed.length})
            </h3>
            <p className="text-[11px] text-slate-300">
              Bowser meter readings committed &amp; tank deducted
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDismissKey(dispKey)}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          title="Dismiss notice"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between font-bold text-[#0F1E36] border-b border-slate-200 pb-2">
            <span className="font-mono">
              {latestDisp.requestNo} · {latestDisp.vehicleOrForklift}
            </span>
            <span className="tabular-nums text-slate-500">{latestDisp.date}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] text-slate-500">Driver</div>
              <div className="font-semibold text-[#0F1E36]">{latestDisp.driverName}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Dispensed Volume</div>
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {latestDisp.actualLitresTaken ?? latestDisp.requestedLitres} L
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
          <button
            type="button"
            onClick={() =>
              recentDispensed.forEach((r) => onDismissKey(`DIESEL_DISP_${r.id}_${r.upd || 0}`))
            }
            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
          >
            Acknowledge
          </button>
          <button
            type="button"
            onClick={() => {
              recentDispensed.forEach((r) => onDismissKey(`DIESEL_DISP_${r.id}_${r.upd || 0}`));
              onNavigateToDieselTab('ledger');
            }}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-5 py-2 text-xs font-bold text-white shadow-xs transition"
          >
            <Fuel className="h-4 w-4" />
            <span>View Diesel Ledger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
