import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Fuel,
  Receipt,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { ymd } from '../services/downtimeCalc';
import {
  DieselGrnRecord,
  PowerCutLog,
  QualityTrialReport,
  ScrapSalesInvoice,
  SopQcRecord,
  TqmCapaRecord,
  UserPermissions,
  normalizeMachineName,
} from '../types';
import { QCInspectionRecord } from '../types/attendance';
import { DieselSubTab } from './DieselPopupAlert';
import type { TqmSubTab } from './TqmSystemView';

interface OperationsPopupAlertProps {
  powerCutLogs: PowerCutLog[];
  scrapSalesInvoices: ScrapSalesInvoice[];
  qualityTrials: QualityTrialReport[];
  tqmCapas: TqmCapaRecord[];
  dieselGrns: DieselGrnRecord[];
  qcLogs: QCInspectionRecord[];
  sopQcChecks: SopQcRecord[];
  permissions: UserPermissions;
  isAdmin: boolean;
  dismissedKeys: string[];
  onDismissKey: (key: string) => void;
  onNavigateToPowerGen: (subTab: 'power_cuts' | 'generator') => void;
  onNavigateToScrapSales: () => void;
  onNavigateToQualityTrials: (subTab: 'conduct' | 'register') => void;
  onNavigateToTqm: (subTab: TqmSubTab) => void;
  onNavigateToDiesel: (subTab: DieselSubTab) => void;
  onNavigateToSopQc: () => void;
}

export const OperationsPopupAlert: React.FC<OperationsPopupAlertProps> = ({
  powerCutLogs,
  scrapSalesInvoices,
  qualityTrials,
  tqmCapas,
  dieselGrns,
  qcLogs,
  sopQcChecks,
  permissions,
  isAdmin,
  dismissedKeys,
  onDismissKey,
  onNavigateToPowerGen,
  onNavigateToScrapSales,
  onNavigateToQualityTrials,
  onNavigateToTqm,
  onNavigateToDiesel,
  onNavigateToSopQc,
}) => {
  const todayStr = ymd(new Date());

  // 1. Ongoing Power Cut
  const canViewPower = isAdmin || Boolean(permissions.powerGenAccess);
  const ongoingPowerCuts = canViewPower
    ? powerCutLogs.filter(
        (p) =>
          (p.status === 'ONGOING' || !p.timeBack) &&
          !dismissedKeys.includes(`OP_PWR_${p.id}`)
      )
    : [];

  // 2. Recycling Scrap Sale Issued — awaiting Production HOD confirmation & payment receipt
  const canConfirmScrapSale =
    isAdmin ||
    (Boolean(permissions.scrapSalesAccess) && Boolean(permissions.dispatchHODConfirm));
  const pendingScrapSales = canConfirmScrapSale
    ? scrapSalesInvoices.filter(
        (inv) => inv.status === 'ISSUED' && !dismissedKeys.includes(`OP_SCRAP_${inv.id}`)
      )
    : [];

  // 3. Quality Trial Report awaiting HOD review signature
  const canHodReviewTrial =
    isAdmin ||
    (Boolean(permissions.qualityTrialsAccess) && Boolean(permissions.dispatchHODConfirm));
  const pendingTrials = canHodReviewTrial
    ? qualityTrials.filter(
        (t) =>
          !t.hodSignature &&
          !t.trialApprovals?.productionHod?.signature &&
          !dismissedKeys.includes(`OP_TRL_${t.id}`)
      )
    : [];

  // 4. Open / Critical / High TQM CAPA needing action or HOD closure
  const canAccessTqm = isAdmin || Boolean(permissions.tqmAccess);
  const openUrgentCapas = canAccessTqm
    ? tqmCapas.filter(
        (c) =>
          c.status !== 'VERIFIED_CLOSED' &&
          (c.severity === 'CRITICAL' || c.severity === 'HIGH' || isAdmin || Boolean(permissions.dispatchHODConfirm)) &&
          !dismissedKeys.includes(`OP_CAPA_${c.id}`)
      )
    : [];

  // 5. Today's Diesel GRN deliveries (notifies HOD & Diesel GRN/Admin devices in real time)
  const canSeeGrnNotice =
    isAdmin || Boolean(permissions.dieselHODApprove) || Boolean(permissions.dieselGRN);
  const recentGrns = canSeeGrnNotice
    ? dieselGrns.filter(
        (g) =>
          !g.isHistoricalCsv &&
          g.date === todayStr &&
          !dismissedKeys.includes(`OP_GRN_${g.id}_${g.upd || 0}`)
      )
    : [];

  // 6. Today's QC Reject / Hold / SOP QC Fail
  const canSeeQcAlerts =
    isAdmin || Boolean(permissions.sopFloorAccess) || Boolean(permissions.tqmAccess);
  const sopQcFails = canSeeQcAlerts
    ? sopQcChecks.filter(
        (c) =>
          c.date === todayStr &&
          (c.dropBend === 'Fail' || c.fitting === 'Fail' || c.color === 'Fail') &&
          !dismissedKeys.includes(`OP_SOPQC_${c.id}`)
      )
    : [];
  const legacyQcFails = canSeeQcAlerts
    ? qcLogs.filter(
        (q) =>
          q.date === todayStr &&
          (q.status === 'Rejected' || q.status === 'Hold') &&
          !dismissedKeys.includes(`OP_QC_${q.id}`)
      )
    : [];

  // Render Priority 1: Ongoing Power Cut
  if (ongoingPowerCuts.length > 0) {
    const latest = ongoingPowerCuts[0];
    const key = `OP_PWR_${latest.id}`;
    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/20 text-rose-200 border border-rose-400/30">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                Active Power Cut Notice ({ongoingPowerCuts.length})
              </h3>
              <p className="text-[11px] text-slate-300">
                Real-time outage broadcast across all devices
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-[#0F1E36]">
              <span>Area: {latest.affectedArea}</span>
              <span className="tabular-nums text-rose-700">
                Out since {latest.timeOut?.slice(11, 16) || latest.date} ({latest.shift})
              </span>
            </div>
            <div className="text-slate-700">
              Generator Used: <b>{latest.generatorUsed ? 'Yes' : 'No'}</b>
              {latest.reason ? ` · ${latest.reason}` : ''}
            </div>
            <div className="text-[11px] text-slate-500">
              Logged by: <b>{latest.loggedBy}</b>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onDismissKey(key)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 font-semibold text-slate-700"
            >
              Remind Later
            </button>
            <button
              type="button"
              onClick={() => {
                ongoingPowerCuts.forEach((p) => onDismissKey(`OP_PWR_${p.id}`));
                onNavigateToPowerGen('power_cuts');
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 font-bold text-white"
            >
              <Zap className="h-4 w-4" />
              <span>Open Power Cut Log</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 2: Issued Recycling Scrap Sale -> HOD Confirmation
  if (pendingScrapSales.length > 0) {
    const latest = pendingScrapSales[0];
    const key = `OP_SCRAP_${latest.id}`;
    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-amber-200 border border-white/15">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                Scrap Sale Invoice — HOD Payment Confirm
              </h3>
              <p className="text-[11px] text-slate-300">
                {pendingScrapSales.length} issued invoice{pendingScrapSales.length === 1 ? '' : 's'} awaiting HOD sign-off
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-[#0F1E36]">
              <span>
                {latest.invoiceNo}
                {latest.receiptNo ? ` (${latest.receiptNo})` : ''}
              </span>
              <span className="tabular-nums">{latest.date}</span>
            </div>
            <div className="text-slate-700 font-medium">
              Buyer: <b>{latest.buyerName}</b>
              {latest.vehicleReg ? ` · Reg ${latest.vehicleReg}` : ''}
            </div>
            <div className="text-slate-800 tabular-nums">
              Chargeable Net: <b>{latest.totalNetKg.toFixed(1)} kg</b> · Total Cost:{' '}
              <b className="text-emerald-700">${latest.totalCost.toFixed(2)}</b>
            </div>
            <div className="text-[11px] text-slate-500">
              Prepared by: <b>{latest.preparedByName}</b>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onDismissKey(key)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 font-semibold text-slate-700"
            >
              Remind Later
            </button>
            <button
              type="button"
              onClick={() => {
                pendingScrapSales.forEach((s) => onDismissKey(`OP_SCRAP_${s.id}`));
                onNavigateToScrapSales();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 font-bold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>HOD Confirm Payment</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 3: Quality Trial Report Pending HOD Sign-Off
  if (pendingTrials.length > 0) {
    const latest = pendingTrials[0];
    const key = `OP_TRL_${latest.id}`;
    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-sky-200 border border-white/15">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                Quality Trial Pending HOD Sign-Off ({pendingTrials.length})
              </h3>
              <p className="text-[11px] text-slate-300">
                ISO / QMS / SAZ qualification awaiting Production HOD review
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-[#0F1E36]">
              <span>
                {latest.trialNo} · {normalizeMachineName(latest.machine)}
              </span>
              <span className="tabular-nums">{latest.date}</span>
            </div>
            <div className="text-slate-700 font-medium">
              {latest.product} ({latest.trialCategory})
            </div>
            <div className="text-[11px] text-slate-500">
              Conducted by: <b>{latest.conductedByName}</b> · Status: <b>{latest.status}</b>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onDismissKey(key)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 font-semibold text-slate-700"
            >
              Remind Later
            </button>
            <button
              type="button"
              onClick={() => {
                pendingTrials.forEach((t) => onDismissKey(`OP_TRL_${t.id}`));
                onNavigateToQualityTrials('register');
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 font-bold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Review Trial Register</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 4: TQM CAPA Action Notice
  if (openUrgentCapas.length > 0) {
    const sorted = [...openUrgentCapas].sort((a, b) => {
      const rank = (sev: string) =>
        sev === 'CRITICAL' ? 4 : sev === 'HIGH' ? 3 : sev === 'MEDIUM' ? 2 : 1;
      return rank(b.severity) - rank(a.severity);
    });
    const latest = sorted[0];
    const key = `OP_CAPA_${latest.id}`;
    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/30">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                TQM CAPA Action Pending ({openUrgentCapas.length})
              </h3>
              <p className="text-[11px] text-slate-300">
                Open corrective/preventive action requiring team follow-up or HOD closure
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-[#0F1E36]">
              <span>
                {latest.capaNo} · {latest.severity}
              </span>
              <span className="tabular-nums">Due: {latest.targetDueDate}</span>
            </div>
            <div className="text-slate-800 font-semibold">{latest.title}</div>
            <div className="text-slate-700">
              {normalizeMachineName(latest.machine)} · Owner: <b>{latest.ownerName || 'Assigned'}</b>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onDismissKey(key)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 font-semibold text-slate-700"
            >
              Remind Later
            </button>
            <button
              type="button"
              onClick={() => {
                openUrgentCapas.forEach((c) => onDismissKey(`OP_CAPA_${c.id}`));
                onNavigateToTqm('capa');
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 font-bold text-white"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>Open TQM CAPA Tracker</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 5: Today's Diesel GRN Sync Notice
  if (recentGrns.length > 0) {
    const latest = recentGrns[0];
    const key = `OP_GRN_${latest.id}_${latest.upd || 0}`;
    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
              <Fuel className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                Diesel GRN Received Online ({recentGrns.length})
              </h3>
              <p className="text-[11px] text-slate-300">
                Synced live across all devices — Bowser tank balance updated
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between font-bold text-[#0F1E36]">
              <span>
                {latest.grnNo} · {latest.supplierName}
              </span>
              <span className="tabular-nums">{latest.date}</span>
            </div>
            <div className="text-slate-800 tabular-nums">
              Added: <b className="text-emerald-700">+{latest.litresAdded.toFixed(1)} L</b> · Tank
              Level After: <b>{latest.tankLevelAfter.toFixed(1)} L</b>
            </div>
            <div className="text-[11px] text-slate-500">
              Received by: <b>{latest.receiverName}</b>
              {latest.hodVerifiedBy ? ` · HOD: ${latest.hodVerifiedBy}` : ''}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onDismissKey(key)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 font-semibold text-slate-700"
            >
              Acknowledge
            </button>
            <button
              type="button"
              onClick={() => {
                recentGrns.forEach((g) => onDismissKey(`OP_GRN_${g.id}_${g.upd || 0}`));
                onNavigateToDiesel('grn');
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 font-bold text-white"
            >
              <Fuel className="h-4 w-4" />
              <span>View Diesel GRN</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Priority 6: Today's QC Hold / Fail Notice
  if (sopQcFails.length > 0 || legacyQcFails.length > 0) {
    const isSop = sopQcFails.length > 0;
    const key = isSop ? `OP_SOPQC_${sopQcFails[0].id}` : `OP_QC_${legacyQcFails[0].id}`;
    const totalFails = sopQcFails.length + legacyQcFails.length;
    const titleLine = isSop
      ? `${normalizeMachineName(sopQcFails[0].machine)} — ${sopQcFails[0].product}`
      : `${normalizeMachineName(legacyQcFails[0].machineOrLine)} — ${legacyQcFails[0].product}`;
    const detailLine = isSop
      ? `Drop/Bend: ${sopQcFails[0].dropBend} · Fitting: ${sopQcFails[0].fitting} · Colour: ${sopQcFails[0].color}`
      : `Status: ${legacyQcFails[0].status} · Reason: ${legacyQcFails[0].defectReason || 'Inspection Hold'}`;

    return (
      <div className="pointer-events-auto w-full max-w-lg rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#0F1E36] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/20 text-rose-200 border border-rose-400/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                QC Inspection Alert ({totalFails} Today)
              </h3>
              <p className="text-[11px] text-slate-300">
                Quality hold or test fail flagged for immediate line attention
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissKey(key)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 space-y-1.5">
            <div className="font-bold text-[#0F1E36]">{titleLine}</div>
            <div className="text-rose-800 font-medium">{detailLine}</div>
            <div className="text-[11px] text-slate-500">Date: {todayStr}</div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onDismissKey(key)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 font-semibold text-slate-700"
            >
              Remind Later
            </button>
            <button
              type="button"
              onClick={() => {
                sopQcFails.forEach((c) => onDismissKey(`OP_SOPQC_${c.id}`));
                legacyQcFails.forEach((q) => onDismissKey(`OP_QC_${q.id}`));
                if (permissions.sopFloorAccess || isAdmin) {
                  onNavigateToSopQc();
                } else {
                  onNavigateToTqm('executive');
                }
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-4 py-2 font-bold text-white"
            >
              <Sparkles className="h-4 w-4" />
              <span>Review QC Checks</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
