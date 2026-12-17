import React from 'react';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  X,
} from 'lucide-react';
import {
  SpecialOrderFactoryProduction,
  SpecialOrderWhDispatch,
  UserPermissions,
} from '../types';
import { SpecialOrderSubTab } from './SpecialOrdersView';

interface SpecialOrderPopupAlertProps {
  prodEntries: SpecialOrderFactoryProduction[];
  whDispatches: SpecialOrderWhDispatch[];
  permissions: UserPermissions;
  isAdmin: boolean;
  dismissedKeys: string[];
  onDismissKey: (key: string) => void;
  onNavigateToSpecialOrders: (subTab: SpecialOrderSubTab) => void;
}

export const SpecialOrderPopupAlert: React.FC<SpecialOrderPopupAlertProps> = ({
  prodEntries,
  whDispatches,
  permissions,
  isAdmin,
  dismissedKeys,
  onDismissKey,
  onNavigateToSpecialOrders,
}) => {
  const canHod =
    isAdmin || (Boolean(permissions.specialOrdersAccess) && Boolean(permissions.dispatchHODConfirm));
  const canWh =
    isAdmin || (Boolean(permissions.specialOrdersAccess) && Boolean(permissions.dispatchWHConfirm));

  const pendingFactoryHod = canHod
    ? prodEntries.filter(
        (p) =>
          !p.deleted &&
          p.status === 'PENDING_HOD_FACTORY' &&
          !dismissedKeys.includes(`SO_FAC_${p.id}`)
      )
    : [];

  const pendingWh = canWh
    ? whDispatches.filter(
        (w) =>
          !w.deleted &&
          w.status === 'PENDING_WH' &&
          !dismissedKeys.includes(`SO_WH_${w.id}`)
      )
    : [];

  const pendingHodWh = canHod
    ? whDispatches.filter(
        (w) =>
          !w.deleted &&
          w.status === 'PENDING_HOD' &&
          !dismissedKeys.includes(`SO_HOD_${w.id}`)
      )
    : [];

  if (
    pendingFactoryHod.length === 0 &&
    pendingWh.length === 0 &&
    pendingHodWh.length === 0
  ) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 w-full">
      {pendingWh.length > 0 && (() => {
        const latest = pendingWh[0];
        const dismissKey = `SO_WH_${latest.id}`;
        return (
          <div className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-[#0F1E36] text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white border border-white/15">
                  <Boxes className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold tracking-tight text-white">
                    Special Order Ready — WH Receipt Required
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {pendingWh.length} pending movement{pendingWh.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismissKey(dismissKey)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-[#0F1E36]">
                  <span>
                    {latest.orderNo} · {latest.dispatchRef}
                  </span>
                  <span className="tabular-nums">
                    {latest.date} ({latest.shift})
                  </span>
                </div>
                <div className="text-slate-700 font-medium">{latest.orderTitle}</div>
                <div className="text-slate-800">
                  Total:{' '}
                  <b className="tabular-nums">
                    {latest.totalWhReceivedQty ?? latest.totalRecordedQty} units
                  </b>{' '}
                  — {(latest.whReceivedItems || latest.items || []).map((i) => `${i.sizeLabel}: ${i.qty}`).join(' | ')}
                </div>
                <div className="text-[11px] text-slate-500">
                  Submitted by: <b>{latest.shiftInChargeName}</b>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onDismissKey(dismissKey)}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 font-semibold text-slate-700"
                >
                  Remind Later
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingWh.forEach((item) => onDismissKey(`SO_WH_${item.id}`));
                    onNavigateToSpecialOrders('wh_dispatch');
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-3.5 py-1.5 font-bold text-white"
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  <span>Review &amp; Confirm WH</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {pendingHodWh.length > 0 && (() => {
        const latest = pendingHodWh[0];
        const dismissKey = `SO_HOD_${latest.id}`;
        return (
          <div className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-[#0F1E36] text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white border border-white/15">
                  <Boxes className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold tracking-tight text-white">
                    Special Order Dispatch — HOD Final Approval
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {pendingHodWh.length} pending movement{pendingHodWh.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismissKey(dismissKey)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-[#0F1E36]">
                  <span>
                    {latest.orderNo} · {latest.dispatchRef}
                  </span>
                  <span className="tabular-nums">
                    {latest.date} ({latest.shift})
                  </span>
                </div>
                <div className="text-slate-700 font-medium">{latest.orderTitle}</div>
                <div className="text-slate-800">
                  Total:{' '}
                  <b className="tabular-nums">
                    {latest.totalWhReceivedQty ?? latest.totalRecordedQty} units
                  </b>{' '}
                  — {(latest.whReceivedItems || latest.items || []).map((i) => `${i.sizeLabel}: ${i.qty}`).join(' | ')}
                </div>
                <div className="text-[11px] text-slate-500">
                  Submitted by: <b>{latest.shiftInChargeName}</b>
                  {latest.whPersonnelName && (
                    <>
                      {' '}
                      · WH: <b className="text-emerald-700">{latest.whPersonnelName}</b>
                    </>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onDismissKey(dismissKey)}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 font-semibold text-slate-700"
                >
                  Remind Later
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingHodWh.forEach((item) => onDismissKey(`SO_HOD_${item.id}`));
                    onNavigateToSpecialOrders('wh_dispatch');
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-3.5 py-1.5 font-bold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>HOD Final Confirm</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {pendingFactoryHod.length > 0 && (() => {
        const latestProd = pendingFactoryHod[0];
        const prodKey = `SO_FAC_${latestProd.id}`;
        return (
          <div className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-[#0F1E36] text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white border border-white/15">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold tracking-tight text-white">
                    Special Order Factory Stock — HOD Confirmation
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {pendingFactoryHod.length} daily batch{pendingFactoryHod.length === 1 ? '' : 'es'} awaiting HOD verification
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismissKey(prodKey)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-[#0F1E36]">
                  <span>
                    {latestProd.orderNo} · {latestProd.batchNo}
                  </span>
                  <span className="tabular-nums">
                    {latestProd.date} ({latestProd.shift})
                  </span>
                </div>
                <div className="text-slate-700 font-medium">{latestProd.orderTitle}</div>
                <div className="text-slate-800">
                  Produced Total: <b className="tabular-nums">{latestProd.totalQty} units</b> —{' '}
                  {(latestProd.items || []).map((i) => `${i.sizeLabel}: ${i.qty}`).join(' | ')}
                </div>
                <div className="text-[11px] text-slate-500">
                  Shift In Charge: <b>{latestProd.shiftInChargeName}</b> · Rack {latestProd.rackOrTrolleyNo}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onDismissKey(prodKey)}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 font-semibold text-slate-700"
                >
                  Remind Later
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingFactoryHod.forEach((p) => onDismissKey(`SO_FAC_${p.id}`));
                    onNavigateToSpecialOrders('factory_prod');
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#193054] px-3.5 py-1.5 font-bold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Confirm Factory Stock</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
