import { jsPDF } from 'jspdf';
import { ScrapSalesInvoice } from '../types';
import { saveFileBlob, ymd } from './downtimeCalc';
import { drawLgplastPdfHeader, ensureLgplastLogoLoaded } from './reportPdf';
import { normalizeScrapSalesInvoice } from './scrapSalesStore';

/**
 * Generates the official LG PLAST Recycling Scrap Sales Receipt PDF (Portrait A4):
 * - Auto-generated Receipt Number (REC-SCR-YYYYMMDD-XXX)
 * - Shows ONLY Net Sale (kg) & Total Cost ($) per category and overall
 * - Renders 3 physical/digital signatory blocks on the printed PDF:
 *   1. Person Buying (Buyer)
 *   2. Production HOD (Digitally signed in APK to confirm & log payment)
 *   3. Accounts Person Receiving Payment
 */
export async function generateScrapSalesInvoicePdf(rawInvoice: ScrapSalesInvoice) {
  await ensureLgplastLogoLoaded();

  const invoice = normalizeScrapSalesInvoice(rawInvoice) || rawInvoice;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const receiptNo = String(invoice.receiptNo || invoice.invoiceNo || invoice.id || 'RECEIPT');
  const receiptDate = String(invoice.date || ymd(new Date()));
  const receiptStatus = invoice.status === 'PAID' ? 'PAID' : 'ISSUED';

  // 1. Official LG PLAST Header Banner
  drawLgplastPdfHeader(
    doc,
    'RECYCLING SCRAP SALES RECEIPT',
    'LG PLAST (PVT) LTD  •  OFFICIAL RECYCLING SCRAP SALES RECEIPT',
    [
      `Receipt: ${receiptNo}`,
      `Date: ${receiptDate}`,
      `Status: ${receiptStatus}`,
    ]
  );

  // 2. Sub-header Reference Strip
  doc.setFillColor(241, 245, 249);
  doc.rect(10, 33, pageWidth - 20, 9, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(10, 33, pageWidth - 20, 9, 'S');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`Receipt No: ${receiptNo}  •  Status: ${receiptStatus}`, 13, 38.7);
  doc.text(
    `Date: ${receiptDate}  |  Currency: USD ($)`,
    pageWidth - 13,
    38.7,
    { align: 'right' }
  );

  // 3. Clean Receipt & Customer Particulars Card
  const detailsY = 47;
  const detailsH = 64;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(10, detailsY, pageWidth - 20, detailsH, 2, 2, 'FD');

  doc.setFillColor(15, 47, 102);
  doc.rect(10, detailsY, pageWidth - 20, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  doc.text('RECEIPT & BUYER PARTICULARS', 14, detailsY + 5.1);

  const detailFields: Array<[string, string]> = [
    ['Receipt Number', receiptNo],
    ['Receipt Date', receiptDate],
    ['Person Buying / Customer', String(invoice.buyerName || 'Walk-in / Cash Buyer')],
    ['Buyer Contact / Phone', String(invoice.buyerPhone || 'N/A')],
    ['Vehicle / Collection Reg', String(invoice.vehicleReg || 'N/A')],
    ['Production HOD Confirm', String(invoice.signatures?.approvedBy?.name || invoice.paidConfirmedBy || 'Pending HOD')],
    ['Payment Status', receiptStatus === 'PAID' ? 'PAID (HOD CONFIRMED)' : 'ISSUED (AWAITING PAYMENT / HOD)'],
    ['Remarks / Scale Ref', String(invoice.notes || 'Recycling scrap sale')],
  ];

  let rowY = detailsY + 13.5;
  detailFields.forEach(([label, val], idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(10.5, rowY - 4.2, pageWidth - 21, 6.2, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 14, rowY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(val, 68, rowY, { maxWidth: pageWidth - 82 });
    rowY += 6.3;
  });

  // 4. Clean Receipt Summary Card (ONLY Net Sale kg & Total Cost)
  const items = invoice.items || [];
  const extraItemsHeight = Math.max(0, items.length - 3) * 6.2;
  const summaryY = detailsY + detailsH + 7;
  const summaryH = 72 + extraItemsHeight;
  doc.setDrawColor(148, 163, 184);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(10, summaryY, pageWidth - 20, summaryH, 2.2, 2.2, 'FD');

  doc.setFillColor(30, 58, 95);
  doc.rect(10, summaryY, pageWidth - 20, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('RECEIPT SUMMARY (NET SALE & TOTAL COST PER CATEGORY)', 14, summaryY + 5.4);

  let catY = summaryY + 14.5;
  items.forEach((it) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text(it.name, 15, catY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Net Sale: ${Number(it.totalKg || 0).toFixed(2)} kg`,
      74,
      catY
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`$${Number(it.totalCost || 0).toFixed(2)}`, pageWidth - 15, catY, { align: 'right' });
    catY += 6.2;
  });

  doc.setDrawColor(203, 213, 225);
  doc.line(15, summaryY + 33.5 + extraItemsHeight, pageWidth - 15, summaryY + 33.5 + extraItemsHeight);

  // Row 1: TOTAL NET SALE (KG)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('TOTAL NET SALE (KG)', 15, summaryY + 41 + extraItemsHeight);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${Number(invoice.totalNetKg || 0).toFixed(2)} kg`,
    pageWidth - 15,
    summaryY + 41 + extraItemsHeight,
    { align: 'right' }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(15, summaryY + 44.5 + extraItemsHeight, pageWidth - 15, summaryY + 44.5 + extraItemsHeight);

  // Row 2: TOTAL COST
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('TOTAL COST', 15, summaryY + 52 + extraItemsHeight);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`$${Number(invoice.totalCost || 0).toFixed(2)}`, pageWidth - 15, summaryY + 52 + extraItemsHeight, { align: 'right' });

  // Highlighted Bar: RECEIPT AMOUNT DUE
  doc.setFillColor(15, 47, 102);
  doc.roundedRect(12, summaryY + 57 + extraItemsHeight, pageWidth - 24, 11, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('TOTAL RECEIPT AMOUNT', 16, summaryY + 64.2 + extraItemsHeight);
  doc.setFontSize(12);
  doc.setTextColor(167, 243, 208);
  doc.text(`$${Number(invoice.totalCost || 0).toFixed(2)}`, pageWidth - 16, summaryY + 64.2 + extraItemsHeight, { align: 'right' });

  // 5. Three Signatures Block on PDF:
  //    1. Person Buying
  //    2. Production HOD (Digitally signed in APK)
  //    3. Accounts Person Receiving Payment
  let sigY = summaryY + summaryH + 10;
  const sigBoxH = 52;
  if (sigY + sigBoxH + 16 > pageHeight) {
    doc.addPage();
    sigY = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 47, 102);
  doc.text('AUTHORIZATION & PAYMENT RECEIPT SIGNATURES (3 SIGNATORIES)', 10, sigY - 2.5);

  const colWidth = 61;
  const colGap = 3.5;
  const sigConfigs = [
    {
      title: '1. PERSON BUYING',
      subtitle: 'Customer / Collector Sign',
      slot: undefined as typeof invoice.signatures.buyer | undefined,
      defaultName: invoice.buyerName || '',
    },
    {
      title: '2. PRODUCTION HOD',
      subtitle: 'HOD Confirmation Sign',
      slot: invoice.signatures?.approvedBy,
      defaultName: invoice.signatures?.approvedBy?.name || invoice.paidConfirmedBy || '',
    },
    {
      title: '3. ACCOUNTS PERSON',
      subtitle: 'Receiving Payment Sign',
      slot: undefined as typeof invoice.signatures.preparedBy | undefined,
      defaultName: '',
    },
  ];

  sigConfigs.forEach((cfg, idx) => {
    const x = 10 + idx * (colWidth + colGap);
    doc.setDrawColor(148, 163, 184);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, sigY, colWidth, sigBoxH, 2, 2, 'FD');

    doc.setFillColor(15, 47, 102);
    doc.rect(x, sigY, colWidth, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(255, 255, 255);
    doc.text(cfg.title, x + colWidth / 2, sigY + 4.4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(cfg.subtitle, x + colWidth / 2, sigY + 10.5, { align: 'center' });

    const resolvedName = (cfg.slot?.name || cfg.defaultName || '').trim();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Name: ${resolvedName || '_______________________'}`,
      x + 3.5,
      sigY + 16.5,
      { maxWidth: colWidth - 7 }
    );

    if (cfg.slot?.signature) {
      try {
        doc.addImage(cfg.slot.signature, 'PNG', x + 6, sigY + 19, colWidth - 12, 19);
      } catch {
        doc.setDrawColor(100, 116, 139);
        doc.line(x + 4, sigY + 37, x + colWidth - 4, sigY + 37);
      }
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text('Signature:', x + 3.5, sigY + 25);
      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.3);
      doc.line(x + 4, sigY + 37, x + colWidth - 4, sigY + 37);
    }

    const signedAtRaw = String(cfg.slot?.signedAt || '');
    const signedDate = signedAtRaw
      ? signedAtRaw.slice(0, 10)
      : cfg.slot?.signature
      ? receiptDate
      : '';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Date: ${signedDate || '____ / ____ / 20____'}`,
      x + 3.5,
      sigY + 46.5
    );
  });

  // 6. Official Footer Strip
  doc.setDrawColor(203, 213, 225);
  doc.line(10, pageHeight - 14, pageWidth - 10, pageHeight - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `LG PLAST — Affordable / Durable / Complete  •  Recycling Scrap Sales Receipt (${receiptNo})  •  Generated ${new Date().toLocaleString()}`,
    pageWidth / 2,
    pageHeight - 9,
    { align: 'center' }
  );

  saveFileBlob(`LGPLAST_Scrap_Sales_Receipt_${receiptNo}_${receiptDate}.pdf`, doc.output('blob'));
}
