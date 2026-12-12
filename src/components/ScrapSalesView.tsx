import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  PenTool,
  Plus,
  Recycle,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  SCRAP_SALES_CATEGORIES,
  ScrapSalesCategoryKey,
  ScrapSalesInvoice,
  ScrapSalesSignatureSlot,
} from '../types';
import { ymd } from '../services/downtimeCalc';
import { generateScrapSalesInvoicePdf } from '../services/scrapSalesPdf';
import {
  calculateScrapSalesInvoiceValues,
  exportScrapSalesExcelWorkbook,
  generateNextScrapReceiptNo,
  hasHodScrapSalesSignature,
  isScrapSaleConfirmedForExcel,
  normalizeScrapSalesInvoice,
  pollScrapSalesInvoices,
  flushPendingScrapSalesInvoices,
  saveScrapSalesInvoiceToFirebase,
} from '../services/scrapSalesStore';
import { DigitalSignaturePad } from './DigitalSignaturePad';
import { LgplastLogo } from './LgplastLogo';

interface ScrapSalesViewProps {
  invoices: ScrapSalesInvoice[];
  isAdmin: boolean;
  currentUserName: string;
  currentUserEmail: string;
}

const EMPTY_SLOT = (): ScrapSalesSignatureSlot => ({
  name: '',
  signature: undefined,
  signedAt: '',
});

function hasSig(sig?: string): boolean {
  return typeof sig === 'string' && sig.trim().length > 10;
}

export const ScrapSalesView: React.FC<ScrapSalesViewProps> = ({
  invoices,
  isAdmin,
  currentUserName,
  currentUserEmail,
}) => {
  const [date, setDate] = useState<string>(ymd(new Date()));
  const [buyerName, setBuyerName] = useState<string>('');
  const [buyerPhone, setBuyerPhone] = useState<string>('');
  const [vehicleReg, setVehicleReg] = useState<string>('');
  const [status, setStatus] = useState<'ISSUED' | 'PAID'>('ISSUED');
  const [notes, setNotes] = useState<string>('');

  // User enters weight input for each scrap category (Net Sale & Total Cost computed live)
  const [quantities, setQuantities] = useState<
    Record<Exclude<ScrapSalesCategoryKey, 'other_scrap'>, string>
  >({
    colour_scrap: '',
    white_scrap: '',
    empty_bags: '',
    cut_dust: '',
  });

  // Single Digital Signature in APK: Production HOD confirms & logs payment
  const [showHodSigPad, setShowHodSigPad] = useState<boolean>(false);
  const [hodSigName, setHodSigName] = useState<string>(currentUserName || '');
  const [hodSigData, setHodSigData] = useState<string>('');
  const [hodSigAt, setHodSigAt] = useState<string>('');
  const [capturingFormHodSig, setCapturingFormHodSig] = useState<boolean>(false);

  // Saved Receipt "HOD Sign & Confirm Payment" modal state
  const [confirmModalInv, setConfirmModalInv] = useState<ScrapSalesInvoice | null>(null);
  const [modalHodName, setModalHodName] = useState<string>('');
  const [modalHodData, setModalHodData] = useState<string>('');
  const [modalHodAt, setModalHodAt] = useState<string>('');
  const [capturingModalHodSig, setCapturingModalHodSig] = useState<boolean>(false);
  const [savingConfirmModal, setSavingConfirmModal] = useState<boolean>(false);

  const [saving, setSaving] = useState<boolean>(false);
  const [refreshingCloud, setRefreshingCloud] = useState<boolean>(false);
  const [exportingExcel, setExportingExcel] = useState<boolean>(false);
  const [banner, setBanner] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const safeInvoices = useMemo(
    () =>
      (Array.isArray(invoices) ? invoices : [])
        .map((inv) => normalizeScrapSalesInvoice(inv))
        .filter((inv): inv is ScrapSalesInvoice => Boolean(inv)),
    [invoices]
  );

  const nextReceiptNo = useMemo(
    () => generateNextScrapReceiptNo(safeInvoices, date),
    [safeInvoices, date]
  );

  // Auto-calculate Net Sale and Total Cost strictly using pricing table
  const calculation = useMemo(
    () =>
      calculateScrapSalesInvoiceValues({
        colour_scrap: Number(quantities.colour_scrap) || 0,
        white_scrap: Number(quantities.white_scrap) || 0,
        empty_bags: Number(quantities.empty_bags) || 0,
        cut_dust: Number(quantities.cut_dust) || 0,
      }),
    [quantities]
  );

  const formHodSigned = hasSig(hodSigData);
  const modalHodSigned = hasSig(modalHodData);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...safeInvoices]
      .filter((inv) => {
        if (!q) return true;
        const ref = String(inv.receiptNo || inv.invoiceNo || '').toLowerCase();
        return (
          ref.includes(q) ||
          String(inv.buyerName || '').toLowerCase().includes(q) ||
          String(inv.vehicleReg || '').toLowerCase().includes(q) ||
          String(inv.notes || '').toLowerCase().includes(q) ||
          String(inv.date || '').includes(q)
        );
      })
      .sort(
        (a, b) =>
          String(b.date || '').localeCompare(String(a.date || '')) ||
          String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
  }, [safeInvoices, searchQuery]);

  const confirmedAllInvoices = useMemo(
    () => safeInvoices.filter(isScrapSaleConfirmedForExcel),
    [safeInvoices]
  );
  const heldAllInvoices = useMemo(
    () => safeInvoices.filter((inv) => !isScrapSaleConfirmedForExcel(inv)),
    [safeInvoices]
  );
  const confirmedFilteredInvoices = useMemo(
    () => filteredInvoices.filter(isScrapSaleConfirmedForExcel),
    [filteredInvoices]
  );

  const confirmedRevenueUsd = useMemo(
    () => confirmedAllInvoices.reduce((acc, inv) => acc + (Number(inv.totalCost) || 0), 0),
    [confirmedAllInvoices]
  );
  const totalBilledRevenueUsd = useMemo(
    () => safeInvoices.reduce((acc, inv) => acc + (Number(inv.totalCost) || 0), 0),
    [safeInvoices]
  );

  const categoryTotals = useMemo(() => {
    return SCRAP_SALES_CATEGORIES.map((cfg) => {
      let confirmedNetKg = 0;
      let confirmedCostUsd = 0;
      let totalNetKg = 0;
      let totalCostUsd = 0;

      safeInvoices.forEach((inv) => {
        const line = (inv.items || []).find((i) => i.key === cfg.key);
        if (!line) return;
        const nKg = Number(line.totalKg) || 0;
        const cUsd = Number(line.totalCost) || 0;
        totalNetKg += nKg;
        totalCostUsd += cUsd;
        if (isScrapSaleConfirmedForExcel(inv)) {
          confirmedNetKg += nKg;
          confirmedCostUsd += cUsd;
        }
      });

      return {
        key: cfg.key,
        name: cfg.name,
        costPerKg: cfg.costPerKg,
        confirmedNetKg,
        confirmedCostUsd,
        totalNetKg,
        totalCostUsd,
      };
    });
  }, [safeInvoices]);

  const otherCategoryTotals = useMemo(() => {
    let confirmedNetKg = 0;
    let confirmedCostUsd = 0;
    let totalNetKg = 0;
    let totalCostUsd = 0;
    safeInvoices.forEach((inv) => {
      const line = (inv.items || []).find((i) => i.key === 'other_scrap');
      if (!line) return;
      const nKg = Number(line.totalKg) || 0;
      const cUsd = Number(line.totalCost) || 0;
      totalNetKg += nKg;
      totalCostUsd += cUsd;
      if (isScrapSaleConfirmedForExcel(inv)) {
        confirmedNetKg += nKg;
        confirmedCostUsd += cUsd;
      }
    });
    return { confirmedNetKg, confirmedCostUsd, totalNetKg, totalCostUsd };
  }, [safeInvoices]);

  const handleQtyChange = (
    key: Exclude<ScrapSalesCategoryKey, 'other_scrap'>,
    val: string
  ) => {
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
      setQuantities((prev) => ({ ...prev, [key]: val }));
    }
  };

  const clearFormHodSig = () => {
    setHodSigData('');
    setHodSigAt('');
    if (status === 'PAID') {
      setStatus('ISSUED');
    }
  };

  const resetForm = () => {
    setBuyerName('');
    setBuyerPhone('');
    setVehicleReg('');
    setNotes('');
    setStatus('ISSUED');
    setQuantities({ colour_scrap: '', white_scrap: '', empty_bags: '', cut_dust: '' });
    setHodSigData('');
    setHodSigAt('');
  };

  const handleRefreshCloud = async () => {
    setRefreshingCloud(true);
    try {
      await flushPendingScrapSalesInvoices().catch(() => 0);
      const list = await pollScrapSalesInvoices();
      setBanner({
        text: `Online Sync Complete: ${list.length} recycling sale receipt(s) loaded from Cloud Firestore.`,
      });
    } catch (err: any) {
      setBanner({
        text: err?.message || 'Could not refresh receipts from cloud.',
        isError: true,
      });
    } finally {
      setRefreshingCloud(false);
    }
  };

  const handleSaveAndPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (calculation.totalNetKg <= 0) {
      setBanner({
        text: 'Please enter scrap weight for at least one category (Colour Scrap, White Scrap, Empty Bags, or Cut Dust).',
        isError: true,
      });
      return;
    }

    if (status === 'PAID' && !formHodSigned) {
      setBanner({
        text: 'Production HOD signature is required inside the APK to confirm and log payment (PAID) before saving into Excel.',
        isError: true,
      });
      setShowHodSigPad(true);
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();
      const finalStatus: 'ISSUED' | 'PAID' =
        status === 'PAID' && formHodSigned ? 'PAID' : 'ISSUED';
      const generatedReceiptNo = generateNextScrapReceiptNo(safeInvoices, date || ymd(new Date()));

      const invoice: ScrapSalesInvoice = {
        id: `scrap_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        receiptNo: generatedReceiptNo,
        invoiceNo: generatedReceiptNo,
        date: date || ymd(new Date()),
        buyerName: buyerName.trim() || 'CASH / WALK-IN BUYER',
        buyerPhone: buyerPhone.trim() || undefined,
        vehicleReg: vehicleReg.trim().toUpperCase() || undefined,
        notes: notes.trim() || undefined,
        items: calculation.items,
        totalScrapQntyKg: calculation.totalScrapQntyKg,
        totalNetKg: calculation.totalNetKg,
        totalCost: calculation.totalCost,
        preparedByName: currentUserName || 'Plant Operator',
        preparedByEmail: currentUserEmail || '',
        signatures: {
          preparedBy: EMPTY_SLOT(),
          approvedBy: {
            ...EMPTY_SLOT(),
            name: hodSigData ? hodSigName.trim() || currentUserName || 'Production HOD' : '',
            signature: hodSigData || undefined,
            signedAt: hodSigData ? hodSigAt || nowIso : '',
          },
          buyer: {
            ...EMPTY_SLOT(),
            name: buyerName.trim() || 'Buyer',
          },
        },
        status: finalStatus,
        paidConfirmedAt: finalStatus === 'PAID' ? nowIso : undefined,
        paidConfirmedBy:
          finalStatus === 'PAID'
            ? hodSigName.trim() || currentUserName || currentUserEmail || 'Production HOD'
            : undefined,
        createdAt: nowIso,
        upd: nowMs,
      };

      const res = await saveScrapSalesInvoiceToFirebase(invoice);
      let pdfWarning = '';
      try {
        await generateScrapSalesInvoicePdf(invoice);
      } catch (pdfErr: any) {
        pdfWarning = pdfErr?.message || 'PDF download failed';
      }
      resetForm();

      const enteredExcel = isScrapSaleConfirmedForExcel(invoice);
      setBanner({
        text: res.ok
          ? pdfWarning
            ? `Receipt ${generatedReceiptNo} saved online to Cloud Firestore (${enteredExcel ? 'PAID + HOD Signed' : 'ISSUED'}), but PDF download failed (${pdfWarning}). Use "PDF Receipt" below to retry.`
            : `Receipt ${generatedReceiptNo} saved online to Cloud Firestore (${enteredExcel ? 'PAID + HOD Signed — Entered into Excel' : 'Saved as ISSUED — Awaiting Production HOD Sign & Payment Confirmation'}) and PDF Receipt generated.`
          : pdfWarning
          ? `Saved Receipt ${generatedReceiptNo} (${enteredExcel ? 'PAID + HOD Signed' : 'ISSUED'}). Online cloud sync retry queued (${res.error || 'offline'}); PDF download failed (${pdfWarning}).`
          : `Saved Receipt ${generatedReceiptNo} (${enteredExcel ? 'PAID + HOD Signed' : 'ISSUED'}) & generated PDF. Online cloud sync retry queued (${res.error || 'offline'}).`,
        isError: Boolean(pdfWarning && !res.ok),
      });
    } catch (err) {
      setBanner({
        text:
          err instanceof Error
            ? err.message
            : 'Failed to save scrap sales receipt.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const openSignAndConfirmModal = (inv: ScrapSalesInvoice) => {
    setConfirmModalInv(inv);
    setModalHodName(inv.signatures?.approvedBy?.name || currentUserName || '');
    setModalHodData(inv.signatures?.approvedBy?.signature || '');
    setModalHodAt(inv.signatures?.approvedBy?.signedAt || '');
  };

  const handleSaveModalUpdates = async (targetStatus: 'ISSUED' | 'PAID') => {
    if (!confirmModalInv) return;

    if (targetStatus === 'PAID' && !modalHodSigned) {
      setBanner({
        text: 'Production HOD signature is required inside the APK to confirm & log payment into Excel.',
        isError: true,
      });
      return;
    }

    setSavingConfirmModal(true);
    try {
      const nowIso = new Date().toISOString();
      const refNo = confirmModalInv.receiptNo || confirmModalInv.invoiceNo;
      const updated: ScrapSalesInvoice = {
        ...confirmModalInv,
        receiptNo: refNo,
        invoiceNo: refNo,
        signatures: {
          preparedBy: confirmModalInv.signatures?.preparedBy || EMPTY_SLOT(),
          approvedBy: {
            ...EMPTY_SLOT(),
            name: modalHodData ? modalHodName.trim() || currentUserName || 'Production HOD' : '',
            signature: modalHodData || undefined,
            signedAt: modalHodData ? modalHodAt || nowIso : '',
          },
          buyer: confirmModalInv.signatures?.buyer || {
            ...EMPTY_SLOT(),
            name: confirmModalInv.buyerName || '',
          },
        },
        status: targetStatus === 'PAID' && modalHodSigned ? 'PAID' : 'ISSUED',
        paidConfirmedAt:
          targetStatus === 'PAID' && modalHodSigned
            ? confirmModalInv.paidConfirmedAt || nowIso
            : undefined,
        paidConfirmedBy:
          targetStatus === 'PAID' && modalHodSigned
            ? modalHodName.trim() || currentUserName || currentUserEmail || 'Production HOD'
            : undefined,
        upd: Date.now(),
      };

      const res = await saveScrapSalesInvoiceToFirebase(updated);
      setConfirmModalInv(null);
      const enteredExcel = isScrapSaleConfirmedForExcel(updated);
      setBanner({
        text: enteredExcel
          ? `Receipt ${refNo} confirmed PAID with Production HOD signature — now unlocked online in Admin Excel & TQM reports${res.ok ? '' : ' (cloud retry queued)'}.`
          : `Receipt ${refNo} updated (Status: ${updated.status}) — remains held from Excel until Production HOD signs & confirms PAID.`,
      });
    } catch (err) {
      setBanner({
        text: err instanceof Error ? err.message : 'Failed to update Production HOD confirmation.',
        isError: true,
      });
    } finally {
      setSavingConfirmModal(false);
    }
  };

  const handleExportExcel = async () => {
    if (!isAdmin) {
      setBanner({
        text: 'Admin Only: Excel reports are generated in background and restricted strictly to Plant Administrators.',
        isError: true,
      });
      return;
    }
    if (confirmedFilteredInvoices.length === 0) {
      setBanner({
        text: 'No scrap sales receipts eligible for Excel yet. Only receipts with PAID confirmation and Production HOD signature enter Excel.',
        isError: true,
      });
      return;
    }
    setExportingExcel(true);
    try {
      const fileName = await exportScrapSalesExcelWorkbook(
        confirmedFilteredInvoices,
        date || 'Confirmed',
        isAdmin
      );
      if (fileName) {
        setBanner({
          text: `Background Excel (.xlsx) generated for ${confirmedFilteredInvoices.length} confirmed Paid + HOD-Signed receipt(s): ${fileName}`,
        });
      }
    } catch (err) {
      setBanner({
        text: err instanceof Error ? err.message : 'Failed to generate Excel workbook.',
        isError: true,
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const handleDownloadReceiptPdf = async (inv: ScrapSalesInvoice) => {
    try {
      await generateScrapSalesInvoicePdf(inv);
    } catch (err) {
      setBanner({
        text: err instanceof Error ? err.message : 'Could not generate PDF receipt.',
        isError: true,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/95 p-4 sm:p-5 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <LgplastLogo size="sm" showSubtitle={false} />
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
              <Recycle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                Recycling Scrap Sales &amp; Receipt System
              </h2>
              <p className="text-xs text-slate-400">
                Displays Net Sale (kg) &amp; Total Cost ($) per category. Auto-generates Receipt Numbers &amp; syncs online across all authorized devices.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300 tabular-nums">
              Next Receipt: {nextReceiptNo}
            </span>
            <button
              type="button"
              onClick={handleRefreshCloud}
              disabled={refreshingCloud}
              className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 px-3 py-2 text-xs font-bold text-sky-300 transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingCloud ? 'animate-spin' : ''}`} />
              <span>{refreshingCloud ? 'Syncing...' : 'Sync Online'}</span>
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exportingExcel || confirmedFilteredInvoices.length === 0}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3.5 py-2 text-xs font-black text-white shadow transition"
                title="Exports ONLY receipts confirmed PAID with Production HOD signature"
              >
                {exportingExcel ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                )}
                <span>
                  {exportingExcel
                    ? 'Generating in Background...'
                    : `Download Confirmed Excel (${confirmedFilteredInvoices.length})`}
                </span>
              </button>
            ) : (
              <span className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] font-bold text-slate-400">
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                <span>Excel Export: Admin Only</span>
              </span>
            )}
          </div>
        </div>

        {/* Summary KPI Cards — ONLY Net Sale & Total Cost */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-400">
              Confirmed vs Pending Receipts
            </div>
            <div className="text-2xl font-black text-white mt-0.5">
              {confirmedAllInvoices.length}{' '}
              <span className="text-xs font-semibold text-emerald-300">confirmed in Excel</span>
            </div>
            <div className="text-[11px] text-amber-300/90">
              {heldAllInvoices.length} awaiting HOD payment confirmation
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-400">
              Confirmed Net Sale (KG)
            </div>
            <div className="text-2xl font-black text-sky-300 mt-0.5">
              {confirmedAllInvoices
                .reduce((acc, inv) => acc + (Number(inv.totalNetKg) || 0), 0)
                .toFixed(2)}{' '}
              <span className="text-xs font-semibold text-slate-400">kg</span>
            </div>
            <div className="text-[11px] text-slate-400">
              All Receipts Net Sale:{' '}
              {safeInvoices
                .reduce((acc, inv) => acc + (Number(inv.totalNetKg) || 0), 0)
                .toFixed(2)}{' '}
              kg
            </div>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3.5">
            <div className="text-[11px] font-bold uppercase text-emerald-300">
              Confirmed Paid Total Cost (In Excel)
            </div>
            <div className="text-2xl font-black text-emerald-300 mt-0.5">
              ${confirmedRevenueUsd.toFixed(2)}
            </div>
            <div className="text-[11px] text-emerald-400/80">
              All Receipts Total Cost: ${totalBilledRevenueUsd.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Per-Category Totals: ONLY Net Sale KG & Total Cost per Category */}
        <div
          className={`mt-3 grid grid-cols-1 sm:grid-cols-2 ${
            otherCategoryTotals.totalCostUsd > 0 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
          } gap-3 tabular-nums`}
        >
          {categoryTotals.map((cat) => (
            <div
              key={cat.key}
              className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wide text-emerald-300">
                  {cat.name}
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  ${cat.costPerKg.toFixed(cat.key === 'empty_bags' ? 4 : 2)}/kg
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-0.5">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Net Sale (KG)</div>
                  <div className="text-base font-black text-white">
                    {cat.totalNetKg.toFixed(2)} kg
                  </div>
                  <div className="text-[10px] text-sky-300/90">
                    Confirmed Paid: {cat.confirmedNetKg.toFixed(2)} kg
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase text-slate-400">Total Cost</div>
                  <div className="text-base font-black text-emerald-300">
                    ${cat.totalCostUsd.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-emerald-400/80">
                    Confirmed: ${cat.confirmedCostUsd.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {otherCategoryTotals.totalCostUsd > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wide text-amber-300">
                  OTHER / MISC SCRAP
                </span>
                <span className="text-[10px] font-semibold text-slate-400">CSV Archive</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-0.5">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Net Qty (KG)</div>
                  <div className="text-base font-black text-white">
                    {otherCategoryTotals.totalNetKg.toFixed(2)} kg
                  </div>
                  <div className="text-[10px] text-sky-300/90">
                    Confirmed: {otherCategoryTotals.confirmedNetKg.toFixed(2)} kg
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase text-slate-400">Total Cost</div>
                  <div className="text-base font-black text-emerald-300">
                    ${otherCategoryTotals.totalCostUsd.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-emerald-400/80">
                    Confirmed: ${otherCategoryTotals.confirmedCostUsd.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            banner.isError
              ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
          }`}
        >
          {banner.isError ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Receipt Builder Form */}
      <form
        onSubmit={handleSaveAndPdf}
        className="rounded-2xl border border-slate-800 bg-slate-900/95 p-4 sm:p-6 shadow-lg space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-400" />
              <span>Create Recycling Scrap Sales Receipt ({nextReceiptNo})</span>
            </h3>
            <p className="text-xs text-slate-400">
              Receipt Number is auto-generated. APK displays Net Sale &amp; Total Cost only, with 1 Production HOD signature to confirm payment.
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
              formHodSigned
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {formHodSigned ? 'Production HOD Signed' : 'HOD Signature Pending'}
          </span>
        </div>

        {/* Receipt Metadata Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Receipt Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Person Buying / Customer Name
            </label>
            <input
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="e.g. Harare Recyclers / Cash Buyer"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Vehicle Reg / Delivery Ref
            </label>
            <input
              type="text"
              value={vehicleReg}
              onChange={(e) => setVehicleReg(e.target.value)}
              placeholder="e.g. AFX 4821"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white uppercase focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Payment Confirmation
            </label>
            <select
              value={status}
              onChange={(e) => {
                const next = e.target.value === 'PAID' ? 'PAID' : 'ISSUED';
                if (next === 'PAID' && !formHodSigned) {
                  setShowHodSigPad(true);
                  setBanner({
                    text: 'Capture Production HOD digital signature below to confirm and log payment (PAID).',
                    isError: true,
                  });
                  return;
                }
                setStatus(next);
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="ISSUED">ISSUED (Awaiting HOD Payment Confirm)</option>
              <option value="PAID" disabled={!formHodSigned}>
                {formHodSigned
                  ? 'PAID (HOD Signed -> Log & Enter Excel)'
                  : 'PAID (Locked — Needs HOD Signature)'}
              </option>
            </select>
          </div>
        </div>

        {/* Category Input Cards — Outputs Show ONLY Net Sale (kg) & Total Cost ($) */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SCRAP_SALES_CATEGORIES.map((cfg) => {
              const lineItem = calculation.items.find((it) => it.key === cfg.key);
              return (
                <div
                  key={cfg.key}
                  className="rounded-xl border border-slate-700 bg-slate-950/90 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-black uppercase tracking-wide text-emerald-300">
                      {cfg.name}
                    </label>
                    <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                      ${cfg.costPerKg.toFixed(cfg.key === 'empty_bags' ? 4 : 2)}/kg
                    </span>
                  </div>
                  <div className="relative">
                    <Scale className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400" />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={quantities[cfg.key]}
                      onChange={(e) => handleQtyChange(cfg.key, e.target.value)}
                      placeholder="Enter scale reading (kg)"
                      className="w-full rounded-xl border border-emerald-500/40 bg-slate-900 pl-9 pr-3 py-2 text-sm font-black text-white tabular-nums focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-900/75 px-2.5 py-2 text-[11px] tabular-nums">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Net Sale (kg)</div>
                      <div className="font-black text-sky-300">
                        {(lineItem?.totalKg || 0).toFixed(2)} kg
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase text-slate-400">Total Cost</div>
                      <div className="font-black text-emerald-300">
                        ${(lineItem?.totalCost || 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Clean Summary Strip — ONLY Net Sale (kg), Total Cost & Receipt Amount */}
          <div className="rounded-xl border border-emerald-500/35 bg-slate-950 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-400">NET SALE (KG)</span>
              <span className="text-base font-black text-sky-300">
                {calculation.totalNetKg.toFixed(2)} kg
              </span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-400">TOTAL COST</span>
              <span className="text-base font-black text-white">
                ${calculation.totalCost.toFixed(2)}
              </span>
            </div>
            <div className="rounded-lg border border-emerald-500/50 bg-[#0F1E36] px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-black uppercase text-emerald-300">
                TOTAL RECEIPT AMOUNT
              </span>
              <span className="text-lg font-black text-emerald-300">
                ${calculation.totalCost.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Notes & Buyer Contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Buyer Phone / Contact (Optional)
            </label>
            <input
              type="text"
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="e.g. +263 77 ..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Receipt Remarks / Scale Ref (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Weighbridge slip #..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Single Production HOD Digital Signature inside APK */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <PenTool className="h-4 w-4 text-emerald-400" />
                <span>
                  Production HOD Signature (Single APK Sign-Off to Confirm &amp; Log Payment)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                PDF Receipt automatically prints all 3 signature boxes (Person Buying, Production HOD, and Accounts Person Receiving Payment).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHodSigPad((prev) => !prev)}
              className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-emerald-300 transition"
            >
              {showHodSigPad
                ? 'Collapse HOD Signature'
                : formHodSigned
                ? 'View / Change HOD Signature'
                : 'Capture Production HOD Signature'}
            </button>
          </div>

          {showHodSigPad && (
            <div className="pt-2 border-t border-slate-800 max-w-md space-y-2 rounded-lg border bg-slate-900/60 p-3">
              <label className="block text-[11px] font-bold text-slate-300">
                Production HOD Name
              </label>
              <input
                type="text"
                value={hodSigName}
                onChange={(e) => setHodSigName(e.target.value)}
                placeholder="Production HOD Name"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              {hodSigData ? (
                <div className="rounded-lg border border-emerald-500/40 bg-white p-2 flex items-center justify-between gap-2">
                  <img src={hodSigData} alt="Production HOD signature" className="h-12 object-contain" />
                  <button
                    type="button"
                    onClick={clearFormHodSig}
                    className="text-[10px] font-bold text-rose-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCapturingFormHodSig(true)}
                  className="w-full rounded-lg border border-dashed border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 py-2.5 text-xs font-bold text-emerald-300 transition"
                >
                  + Capture Production HOD Signature
                </button>
              )}
            </div>
          )}
        </div>

        {/* Submit Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400">
            {formHodSigned && status === 'PAID' ? (
              <span className="text-emerald-300 font-bold">
                Ready: Production HOD signed &amp; PAID — saves online and enters Excel ledger.
              </span>
            ) : (
              <span>
                Will save online as <b className="text-slate-200">{status}</b> — Production HOD can sign &amp; confirm payment anytime below.
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-bold text-slate-200 transition"
            >
              Clear Entries
            </button>
            <button
              type="submit"
              disabled={saving || calculation.totalNetKg <= 0}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-5 py-2.5 text-xs font-black text-white shadow-lg transition"
            >
              <FileText className="h-4 w-4" />
              <span>
                {saving
                  ? 'Saving & Generating Receipt...'
                  : 'Save Online & Generate 3-Signature PDF Receipt'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Saved Scrap Sales Receipt Ledger */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/95 p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-emerald-400" />
              <span>Online Recycling Scrap Sales Receipt Register</span>
            </h3>
            <p className="text-xs text-slate-400">
              All records sync live across devices. Production HOD signature confirms payment (PAID) to unlock into Admin Excel &amp; TQM revenue.
            </p>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search receipt no., buyer, reg..."
              className="w-full sm:w-64 rounded-xl border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 tabular-nums">
          {filteredInvoices.length === 0 ? (
            <div className="md:col-span-2 rounded-xl border border-slate-800 bg-slate-950/60 py-8 text-center text-slate-500 text-xs">
              No recycling scrap sales receipts recorded yet.
            </div>
          ) : (
            filteredInvoices.map((inv) => {
              const hodSigned = hasHodScrapSalesSignature(inv);
              const inExcel = isScrapSaleConfirmedForExcel(inv);
              const displayRef = inv.receiptNo || inv.invoiceNo;

              return (
                <div
                  key={inv.id}
                  className={`rounded-xl border bg-slate-950/85 p-3.5 space-y-2.5 transition ${
                    inExcel
                      ? 'border-emerald-500/40 hover:border-emerald-400/60'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                    <div>
                      <span className="font-mono text-xs font-black text-emerald-300">
                        {displayRef}
                      </span>
                      <span className="ml-2 text-[11px] font-mono text-slate-400">
                        {inv.date}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          inv.isHistoricalCsv && inv.status === 'PAID'
                            ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                            : hodSigned
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {inv.isHistoricalCsv && inv.status === 'PAID'
                          ? 'CSV Archive'
                          : hodSigned
                          ? 'HOD Signed'
                          : 'HOD Pending'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                          inExcel
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {inExcel ? 'PAID · IN EXCEL' : `${inv.status} · HELD FROM EXCEL`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{inv.buyerName}</div>
                      {inv.vehicleReg && (
                        <div className="text-[10px] text-slate-400">
                          Vehicle: {inv.vehicleReg}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">
                        NET SALE:{' '}
                        <strong className="text-sky-300">
                          {inv.totalNetKg.toFixed(2)} kg
                        </strong>
                      </div>
                      <div className="text-xs font-black text-emerald-300">
                        TOTAL COST: ${inv.totalCost.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Per-Category Net Sale KG & Total Cost ONLY */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 text-[10px] tabular-nums">
                    {SCRAP_SALES_CATEGORIES.map((cfg) => {
                      const line = (inv.items || []).find((it) => it.key === cfg.key);
                      const net = Number(line?.totalKg || 0);
                      const cost = Number(line?.totalCost || 0);
                      return (
                        <div
                          key={cfg.key}
                          className="rounded-lg border border-slate-800/90 bg-slate-900/75 px-2 py-1.5"
                        >
                          <div className="font-bold uppercase text-slate-400 truncate">
                            {cfg.name}
                          </div>
                          <div className="font-black text-sky-300">
                            Net: {net.toFixed(2)} kg
                          </div>
                          <div className="font-black text-emerald-300">${cost.toFixed(2)}</div>
                        </div>
                      );
                    })}
                  </div>

                  {(() => {
                    const otherLine = (inv.items || []).find((it) => it.key === 'other_scrap');
                    if (!otherLine || (otherLine.totalCost <= 0 && otherLine.totalKg <= 0)) {
                      return null;
                    }
                    return (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-1.5 flex items-center justify-between text-[10px] tabular-nums">
                        <span className="font-bold uppercase text-amber-300">
                          OTHER / SPECIAL ITEMS: {Number(otherLine.totalKg || 0).toFixed(2)} kg
                        </span>
                        <span className="font-black text-emerald-300">
                          ${Number(otherLine.totalCost || 0).toFixed(2)}
                        </span>
                      </div>
                    );
                  })()}

                  {inv.notes && (
                    <div className="text-[10px] text-slate-400 truncate" title={inv.notes}>
                      {inv.notes}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-400">
                      NET SALE: {inv.totalNetKg.toFixed(2)} kg · TOTAL COST: ${inv.totalCost.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openSignAndConfirmModal(inv)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                          inExcel
                            ? 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                            : 'border-emerald-500/50 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>{inExcel ? 'HOD Sign / Status' : 'HOD Confirm Payment'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { void handleDownloadReceiptPdf(inv); }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F1E36] hover:bg-[#1b345c] border border-slate-700 px-3 py-1.5 text-[11px] font-bold text-white transition"
                      >
                        <Download className="h-3 w-3" />
                        <span>PDF Receipt</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Saved Receipt: Single Production HOD Signature & Confirm Payment Modal */}
      {confirmModalInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 bg-slate-950">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>
                    Production HOD Payment Confirmation — {confirmModalInv.receiptNo || confirmModalInv.invoiceNo}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Only the Production HOD signature is required inside the APK to confirm payment (PAID) and unlock into Excel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalInv(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Person Buying</div>
                  <div className="font-bold text-white truncate">{confirmModalInv.buyerName}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">NET SALE (KG)</div>
                  <div className="font-black text-sky-300">{Number(confirmModalInv.totalNetKg || 0).toFixed(2)} kg</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-300">TOTAL COST</div>
                  <div className="font-black text-emerald-300">${Number(confirmModalInv.totalCost || 0).toFixed(2)}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs tabular-nums">
                {SCRAP_SALES_CATEGORIES.map((cfg) => {
                  const line = (confirmModalInv.items || []).find((it) => it.key === cfg.key);
                  return (
                    <div
                      key={cfg.key}
                      className="rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">{cfg.name}</div>
                        <div className="font-black text-sky-300">
                          {Number(line?.totalKg || 0).toFixed(2)} kg
                        </div>
                      </div>
                      <div className="font-black text-emerald-300">
                        ${Number(line?.totalCost || 0).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
                {(() => {
                  const otherLine = (confirmModalInv.items || []).find((it) => it.key === 'other_scrap');
                  if (!otherLine || (otherLine.totalCost <= 0 && otherLine.totalKg <= 0)) return null;
                  return (
                    <div className="sm:col-span-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-amber-300">{otherLine.name}</div>
                        <div className="font-black text-sky-300">
                          {Number(otherLine.totalKg || 0).toFixed(2)} kg
                        </div>
                      </div>
                      <div className="font-black text-emerald-300">
                        ${Number(otherLine.totalCost || 0).toFixed(2)}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Single Production HOD Digital Signature Block */}
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
                <label className="block text-[11px] font-bold text-slate-200">
                  Production HOD Name &amp; Digital Signature
                </label>
                <input
                  type="text"
                  value={modalHodName}
                  onChange={(e) => setModalHodName(e.target.value)}
                  placeholder="Production HOD Name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
                {hasSig(modalHodData) ? (
                  <div className="rounded-lg border border-emerald-500/40 bg-white p-2 flex items-center justify-between gap-2">
                    <img src={modalHodData} alt="Production HOD signature" className="h-12 object-contain" />
                    <button
                      type="button"
                      onClick={() => { setModalHodData(''); setModalHodAt(''); }}
                      className="text-[10px] font-bold text-rose-600 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCapturingModalHodSig(true)}
                    className="w-full rounded-lg border border-dashed border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 py-2.5 text-xs font-bold text-emerald-300 transition"
                  >
                    + Capture Production HOD Signature
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-300">
                  HOD Gate:{' '}
                  <span className={modalHodSigned ? 'text-emerald-300' : 'text-amber-300'}>
                    {modalHodSigned ? 'Signed' : 'Pending'}
                  </span>
                </span>
                <span className="text-[11px] text-slate-400">
                  PDF includes 3 lines (Buyer, Production HOD, Accounts).
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setConfirmModalInv(null)}
                  className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-bold text-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingConfirmModal}
                  onClick={() => handleSaveModalUpdates('ISSUED')}
                  className="rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-4 py-2 text-xs font-bold text-amber-200 transition disabled:opacity-50"
                >
                  {confirmModalInv.status === 'PAID' ? 'Save & Hold as ISSUED' : 'Save Draft (Keep ISSUED)'}
                </button>
                <button
                  type="button"
                  disabled={savingConfirmModal || !modalHodSigned}
                  onClick={() => handleSaveModalUpdates('PAID')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 px-4 py-2 text-xs font-black text-white shadow transition"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {savingConfirmModal
                      ? 'Confirming...'
                      : 'HOD Confirm Payment (PAID)'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Production HOD Signature Capture Pad (Form or Saved Receipt Modal) */}
      <DigitalSignaturePad
        isOpen={capturingFormHodSig || capturingModalHodSig}
        onClose={() => {
          setCapturingFormHodSig(false);
          setCapturingModalHodSig(false);
        }}
        initialRole="supervisor"
        initialName={capturingModalHodSig ? modalHodName : hodSigName}
        logTitle={
          capturingModalHodSig && confirmModalInv
            ? `Scrap Sales Receipt ${confirmModalInv.receiptNo || confirmModalInv.invoiceNo} — Production HOD`
            : `Scrap Sales Receipt ${nextReceiptNo} — Production HOD`
        }
        equipmentId="Recycling Scrap Sales"
        onSaveSignature={(data) => {
          const ts = new Date().toISOString();
          if (capturingModalHodSig) {
            setModalHodName(data.name);
            setModalHodData(data.signature);
            setModalHodAt(ts);
            setCapturingModalHodSig(false);
            return;
          }
          setHodSigName(data.name);
          setHodSigData(data.signature);
          setHodSigAt(ts);
          setCapturingFormHodSig(false);
        }}
      />
    </div>
  );
};
