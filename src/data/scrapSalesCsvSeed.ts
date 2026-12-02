import { ScrapSalesInvoice } from "../types";

export const SCRAP_SALES_CSV_SEED_VERSION = "lgplast_scrap_sales_csv_seed_v1";
export const SCRAP_SALES_CSV_SEED_MAX_UPD = 1770000058000;

export const SEEDED_SCRAP_SALES_INVOICES: ScrapSalesInvoice[] = [
  {
    "id": "SCRAP-CSV-001",
    "receiptNo": "CSV-SCR-20260218-001",
    "invoiceNo": "CSV-SCR-20260218-001",
    "date": "2026-02-18",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 2250kg ($450.00) • WHITE SCRAP: 500kg ($50.00) • WHITE SCRAP: 600kg ($60.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 2250,
        "totalKg": 2250,
        "totalCost": 450
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 1100,
        "totalKg": 1100,
        "totalCost": 110
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 3350,
    "totalNetKg": 3350,
    "totalCost": 560,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-02-18T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-02-18T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-02-18T12:00:00.000Z",
    "upd": 1770000000000,
    "sy": 1770000000000
  },
  {
    "id": "SCRAP-CSV-002",
    "receiptNo": "CSV-SCR-20260220-002",
    "invoiceNo": "CSV-SCR-20260220-002",
    "date": "2026-02-20",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "TOOL STEAL: 1.56t (1560kg) ($390.00) • BASS/ELECTRIC MOTOR: 0.12t (120kg) ($8.40)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "other_scrap",
        "name": "OTHER SCRAP ITEMS",
        "costPerKg": 0.237,
        "qntyKg": 1680,
        "totalKg": 1680,
        "totalCost": 398.4
      }
    ],
    "totalScrapQntyKg": 1680,
    "totalNetKg": 1680,
    "totalCost": 398.4,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-02-20T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-02-20T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-02-20T12:00:00.000Z",
    "upd": 1770000001000,
    "sy": 1770000001000
  },
  {
    "id": "SCRAP-CSV-003",
    "receiptNo": "CSV-SCR-20260223-003",
    "invoiceNo": "CSV-SCR-20260223-003",
    "date": "2026-02-23",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "RUSTED DOOR FRAME: 1 unit(s) ($20.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "other_scrap",
        "name": "OTHER SCRAP ITEMS",
        "costPerKg": 20,
        "qntyKg": 1,
        "totalKg": 1,
        "totalCost": 20
      }
    ],
    "totalScrapQntyKg": 1,
    "totalNetKg": 1,
    "totalCost": 20,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-02-23T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-02-23T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-02-23T12:00:00.000Z",
    "upd": 1770000002000,
    "sy": 1770000002000
  },
  {
    "id": "SCRAP-CSV-004",
    "receiptNo": "CSV-SCR-20260228-004",
    "invoiceNo": "CSV-SCR-20260228-004",
    "date": "2026-02-28",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 500kg ($100.00) • WHITE SCRAP: 300kg ($30.00) • WHITE SCRAP: 30kg ($3.00) • COLOUR SCRAP: 30kg ($6.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 530,
        "totalKg": 530,
        "totalCost": 106
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 330,
        "totalKg": 330,
        "totalCost": 33
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 860,
    "totalNetKg": 860,
    "totalCost": 139,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-02-28T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-02-28T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-02-28T12:00:00.000Z",
    "upd": 1770000003000,
    "sy": 1770000003000
  },
  {
    "id": "SCRAP-CSV-005",
    "receiptNo": "CSV-SCR-20260307-005",
    "invoiceNo": "CSV-SCR-20260307-005",
    "date": "2026-03-07",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 1300kg ($260.00) • KULUCOTE BAGS: 600kg ($60.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1300,
        "totalKg": 1300,
        "totalCost": 260
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "other_scrap",
        "name": "OTHER SCRAP ITEMS",
        "costPerKg": 0.1,
        "qntyKg": 600,
        "totalKg": 600,
        "totalCost": 60
      }
    ],
    "totalScrapQntyKg": 1900,
    "totalNetKg": 1900,
    "totalCost": 320,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-03-07T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-03-07T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-03-07T12:00:00.000Z",
    "upd": 1770000004000,
    "sy": 1770000004000
  },
  {
    "id": "SCRAP-CSV-006",
    "receiptNo": "CSV-SCR-20260314-006",
    "invoiceNo": "CSV-SCR-20260314-006",
    "date": "2026-03-14",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 800kg ($160.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 800,
        "totalKg": 800,
        "totalCost": 160
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 800,
    "totalNetKg": 800,
    "totalCost": 160,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-03-14T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-03-14T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-03-14T12:00:00.000Z",
    "upd": 1770000005000,
    "sy": 1770000005000
  },
  {
    "id": "SCRAP-CSV-007",
    "receiptNo": "CSV-SCR-20260323-007",
    "invoiceNo": "CSV-SCR-20260323-007",
    "date": "2026-03-23",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 950kg ($190.00) • WHITE SCRAP: 800kg ($80.00) • WHITE SCRAP: 82.5kg ($8.25)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 950,
        "totalKg": 950,
        "totalCost": 190
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 882.5,
        "totalKg": 882.5,
        "totalCost": 88.25
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1832.5,
    "totalNetKg": 1832.5,
    "totalCost": 278.25,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-03-23T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-03-23T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-03-23T12:00:00.000Z",
    "upd": 1770000006000,
    "sy": 1770000006000
  },
  {
    "id": "SCRAP-CSV-008",
    "receiptNo": "CSV-SCR-20260328-008",
    "invoiceNo": "CSV-SCR-20260328-008",
    "date": "2026-03-28",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 600kg ($120.00) • WHITE SCRAP: 300kg ($30.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 600,
        "totalKg": 600,
        "totalCost": 120
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 300,
        "totalKg": 300,
        "totalCost": 30
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 900,
    "totalNetKg": 900,
    "totalCost": 150,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-03-28T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-03-28T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-03-28T12:00:00.000Z",
    "upd": 1770000007000,
    "sy": 1770000007000
  },
  {
    "id": "SCRAP-CSV-009",
    "receiptNo": "CSV-SCR-20260406-009",
    "invoiceNo": "CSV-SCR-20260406-009",
    "date": "2026-04-06",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 1450kg ($290.00) • WHITE SCRAP: 200kg ($20.00) • WHITE SCRAP: 10.5kg ($1.05) • COLOUR SCRAP: 20kg ($4.00) • COLOUR SCRAP: 1450kg ($290.00) • WHITE SCRAP: 200kg ($20.00) • WHITE SCRAP: 10.5kg ($1.05) • COLOUR SCRAP: 20kg ($4.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 2940,
        "totalKg": 2940,
        "totalCost": 588
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 421,
        "totalKg": 421,
        "totalCost": 42.1
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 3361,
    "totalNetKg": 3361,
    "totalCost": 630.1,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-04-06T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-04-06T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-04-06T12:00:00.000Z",
    "upd": 1770000008000,
    "sy": 1770000008000
  },
  {
    "id": "SCRAP-CSV-010",
    "receiptNo": "CSV-SCR-20260410-010",
    "invoiceNo": "CSV-SCR-20260410-010",
    "date": "2026-04-10",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 750kg ($150.00) • COLOUR SCRAP: 30kg ($6.00) • COLOUR SCRAP: 750kg ($150.00) • COLOUR SCRAP: 30kg ($6.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1560,
        "totalKg": 1560,
        "totalCost": 312
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1560,
    "totalNetKg": 1560,
    "totalCost": 312,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-04-10T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-04-10T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-04-10T12:00:00.000Z",
    "upd": 1770000009000,
    "sy": 1770000009000
  },
  {
    "id": "SCRAP-CSV-011",
    "receiptNo": "CSV-SCR-20260413-011",
    "invoiceNo": "CSV-SCR-20260413-011",
    "date": "2026-04-13",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 500kg ($100.00) • WHITE SCRAP: 1250kg ($125.00) • COLOUR SCRAP: 100kg ($20.00) • COLOUR SCRAP: 500kg ($100.00) • WHITE SCRAP: 1250kg ($125.00) • COLOUR SCRAP: 100kg ($20.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1200,
        "totalKg": 1200,
        "totalCost": 240
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 2500,
        "totalKg": 2500,
        "totalCost": 250
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 3700,
    "totalNetKg": 3700,
    "totalCost": 490,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-04-13T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-04-13T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-04-13T12:00:00.000Z",
    "upd": 1770000010000,
    "sy": 1770000010000
  },
  {
    "id": "SCRAP-CSV-012",
    "receiptNo": "CSV-SCR-20260416-012",
    "invoiceNo": "CSV-SCR-20260416-012",
    "date": "2026-04-16",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 600kg ($120.00) • WHITE SCRAP: 80kg ($8.00) • WHITE SCRAP: 330kg ($33.00) • COLOUR SCRAP: 600kg ($120.00) • WHITE SCRAP: 80kg ($8.00) • WHITE SCRAP: 330kg ($33.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1200,
        "totalKg": 1200,
        "totalCost": 240
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 820,
        "totalKg": 820,
        "totalCost": 82
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2020,
    "totalNetKg": 2020,
    "totalCost": 322,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-04-16T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-04-16T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-04-16T12:00:00.000Z",
    "upd": 1770000011000,
    "sy": 1770000011000
  },
  {
    "id": "SCRAP-CSV-013",
    "receiptNo": "CSV-SCR-20260424-013",
    "invoiceNo": "CSV-SCR-20260424-013",
    "date": "2026-04-24",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 450kg ($90.00) • COLOUR SCRAP: 450kg ($90.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 900,
        "totalKg": 900,
        "totalCost": 180
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 900,
    "totalNetKg": 900,
    "totalCost": 180,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-04-24T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-04-24T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-04-24T12:00:00.000Z",
    "upd": 1770000012000,
    "sy": 1770000012000
  },
  {
    "id": "SCRAP-CSV-014",
    "receiptNo": "CSV-SCR-20260429-014",
    "invoiceNo": "CSV-SCR-20260429-014",
    "date": "2026-04-29",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 70kg ($7.00) • WHITE SCRAP: 680kg ($68.00) • COLOUR SCRAP: 1075kg ($215.00) • WHITE SCRAP: 70kg ($7.00) • WHITE SCRAP: 680kg ($68.00) • COLOUR SCRAP: 1075kg ($215.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 2150,
        "totalKg": 2150,
        "totalCost": 430
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 1500,
        "totalKg": 1500,
        "totalCost": 150
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 3650,
    "totalNetKg": 3650,
    "totalCost": 580,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-04-29T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-04-29T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-04-29T12:00:00.000Z",
    "upd": 1770000013000,
    "sy": 1770000013000
  },
  {
    "id": "SCRAP-CSV-015",
    "receiptNo": "CSV-SCR-20260506-015",
    "invoiceNo": "CSV-SCR-20260506-015",
    "date": "2026-05-06",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 115kg ($11.50) • WHITE SCRAP: 550kg ($55.00) • COLOUR SCRAP: 1172.5kg ($234.50)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1172.5,
        "totalKg": 1172.5,
        "totalCost": 234.5
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 665,
        "totalKg": 665,
        "totalCost": 66.5
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1837.5,
    "totalNetKg": 1837.5,
    "totalCost": 301,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-05-06T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-05-06T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-05-06T12:00:00.000Z",
    "upd": 1770000014000,
    "sy": 1770000014000
  },
  {
    "id": "SCRAP-CSV-016",
    "receiptNo": "CSV-SCR-20260512-016",
    "invoiceNo": "CSV-SCR-20260512-016",
    "date": "2026-05-12",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 575kg ($57.50) • COLOUR SCRAP: 1132.5kg ($226.50)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1132.5,
        "totalKg": 1132.5,
        "totalCost": 226.5
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 575,
        "totalKg": 575,
        "totalCost": 57.5
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1707.5,
    "totalNetKg": 1707.5,
    "totalCost": 284,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-05-12T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-05-12T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-05-12T12:00:00.000Z",
    "upd": 1770000015000,
    "sy": 1770000015000
  },
  {
    "id": "SCRAP-CSV-017",
    "receiptNo": "CSV-SCR-20260518-017",
    "invoiceNo": "CSV-SCR-20260518-017",
    "date": "2026-05-18",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 155.5kg ($15.55) • WHITE SCRAP: 756.5kg ($75.65) • COLOUR SCRAP: 1325kg ($265.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1325,
        "totalKg": 1325,
        "totalCost": 265
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 912,
        "totalKg": 912,
        "totalCost": 91.2
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2237,
    "totalNetKg": 2237,
    "totalCost": 356.2,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-05-18T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-05-18T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-05-18T12:00:00.000Z",
    "upd": 1770000016000,
    "sy": 1770000016000
  },
  {
    "id": "SCRAP-CSV-018",
    "receiptNo": "CSV-SCR-20260526-018",
    "invoiceNo": "CSV-SCR-20260526-018",
    "date": "2026-05-26",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 561kg ($56.10) • COLOUR SCRAP: 1200kg ($240.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1200,
        "totalKg": 1200,
        "totalCost": 240
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 561,
        "totalKg": 561,
        "totalCost": 56.1
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1761,
    "totalNetKg": 1761,
    "totalCost": 296.1,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-05-26T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-05-26T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-05-26T12:00:00.000Z",
    "upd": 1770000017000,
    "sy": 1770000017000
  },
  {
    "id": "SCRAP-CSV-019",
    "receiptNo": "CSV-SCR-20260602-019",
    "invoiceNo": "CSV-SCR-20260602-019",
    "date": "2026-06-02",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 469kg ($46.90) • COLOUR SCRAP: 870.5kg ($174.10)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 870.5,
        "totalKg": 870.5,
        "totalCost": 174.1
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 469,
        "totalKg": 469,
        "totalCost": 46.9
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1339.5,
    "totalNetKg": 1339.5,
    "totalCost": 221,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-06-02T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-06-02T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-06-02T12:00:00.000Z",
    "upd": 1770000018000,
    "sy": 1770000018000
  },
  {
    "id": "SCRAP-CSV-020",
    "receiptNo": "CSV-SCR-20260606-020",
    "invoiceNo": "CSV-SCR-20260606-020",
    "date": "2026-06-06",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 596kg ($59.60) • COLOUR SCRAP: 1000kg ($200.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1000,
        "totalKg": 1000,
        "totalCost": 200
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 596,
        "totalKg": 596,
        "totalCost": 59.6
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1596,
    "totalNetKg": 1596,
    "totalCost": 259.6,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-06-06T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-06-06T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-06-06T12:00:00.000Z",
    "upd": 1770000019000,
    "sy": 1770000019000
  },
  {
    "id": "SCRAP-CSV-021",
    "receiptNo": "CSV-SCR-20260615-021",
    "invoiceNo": "CSV-SCR-20260615-021",
    "date": "2026-06-15",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "COLOUR SCRAP: 4200kg ($420.00) • WHITE SCRAP: 3023kg ($151.15)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 4200,
        "totalKg": 2100,
        "totalCost": 420
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 3023,
        "totalKg": 1511.5,
        "totalCost": 151.15
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 7223,
    "totalNetKg": 3611.5,
    "totalCost": 571.15,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-06-15T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-06-15T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-06-15T12:00:00.000Z",
    "upd": 1770000020000,
    "sy": 1770000020000
  },
  {
    "id": "SCRAP-CSV-022",
    "receiptNo": "CSV-SCR-20260619-022",
    "invoiceNo": "CSV-SCR-20260619-022",
    "date": "2026-06-19",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 610kg ($61.00) • COLOUR SCRAP: 1070kg ($214.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1070,
        "totalKg": 1070,
        "totalCost": 214
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 610,
        "totalKg": 610,
        "totalCost": 61
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1680,
    "totalNetKg": 1680,
    "totalCost": 275,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-06-19T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-06-19T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-06-19T12:00:00.000Z",
    "upd": 1770000021000,
    "sy": 1770000021000
  },
  {
    "id": "SCRAP-CSV-023",
    "receiptNo": "CSV-SCR-20260625-023",
    "invoiceNo": "CSV-SCR-20260625-023",
    "date": "2026-06-25",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 920kg ($92.00) • COLOUR SCRAP: 1200kg ($240.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1200,
        "totalKg": 1200,
        "totalCost": 240
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 920,
        "totalKg": 920,
        "totalCost": 92
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2120,
    "totalNetKg": 2120,
    "totalCost": 332,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-06-25T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-06-25T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-06-25T12:00:00.000Z",
    "upd": 1770000022000,
    "sy": 1770000022000
  },
  {
    "id": "SCRAP-CSV-024",
    "receiptNo": "CSV-SCR-20260629-024",
    "invoiceNo": "CSV-SCR-20260629-024",
    "date": "2026-06-29",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 600kg ($60.00) • COLOUR SCRAP: 940kg ($188.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 940,
        "totalKg": 940,
        "totalCost": 188
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 600,
        "totalKg": 600,
        "totalCost": 60
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1540,
    "totalNetKg": 1540,
    "totalCost": 248,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-06-29T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-06-29T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-06-29T12:00:00.000Z",
    "upd": 1770000023000,
    "sy": 1770000023000
  },
  {
    "id": "SCRAP-CSV-025",
    "receiptNo": "CSV-SCR-20260704-025",
    "invoiceNo": "CSV-SCR-20260704-025",
    "date": "2026-07-04",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 470kg ($47.00) • COLOUR SCRAP: 840kg ($168.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 840,
        "totalKg": 840,
        "totalCost": 168
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 470,
        "totalKg": 470,
        "totalCost": 47
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1310,
    "totalNetKg": 1310,
    "totalCost": 215,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-07-04T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-07-04T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-07-04T12:00:00.000Z",
    "upd": 1770000024000,
    "sy": 1770000024000
  },
  {
    "id": "SCRAP-CSV-026",
    "receiptNo": "CSV-SCR-20260710-026",
    "invoiceNo": "CSV-SCR-20260710-026",
    "date": "2026-07-10",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 950kg ($95.00) • COLOUR SCRAP: 1600kg ($320.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1600,
        "totalKg": 1600,
        "totalCost": 320
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 950,
        "totalKg": 950,
        "totalCost": 95
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2550,
    "totalNetKg": 2550,
    "totalCost": 415,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-07-10T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-07-10T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-07-10T12:00:00.000Z",
    "upd": 1770000025000,
    "sy": 1770000025000
  },
  {
    "id": "SCRAP-CSV-027",
    "receiptNo": "CSV-SCR-20260715-027",
    "invoiceNo": "CSV-SCR-20260715-027",
    "date": "2026-07-15",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 800kg ($80.00) • COLOUR SCRAP: 1380kg ($276.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1380,
        "totalKg": 1380,
        "totalCost": 276
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 800,
        "totalKg": 800,
        "totalCost": 80
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2180,
    "totalNetKg": 2180,
    "totalCost": 356,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-07-15T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-07-15T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-07-15T12:00:00.000Z",
    "upd": 1770000026000,
    "sy": 1770000026000
  },
  {
    "id": "SCRAP-CSV-028",
    "receiptNo": "CSV-SCR-20260721-028",
    "invoiceNo": "CSV-SCR-20260721-028",
    "date": "2026-07-21",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 600kg ($60.00) • COLOUR SCRAP: 1025kg ($205.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1025,
        "totalKg": 1025,
        "totalCost": 205
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 600,
        "totalKg": 600,
        "totalCost": 60
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1625,
    "totalNetKg": 1625,
    "totalCost": 265,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-07-21T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-07-21T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-07-21T12:00:00.000Z",
    "upd": 1770000027000,
    "sy": 1770000027000
  },
  {
    "id": "SCRAP-CSV-029",
    "receiptNo": "CSV-SCR-20260725-029",
    "invoiceNo": "CSV-SCR-20260725-029",
    "date": "2026-07-25",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 660kg ($66.00) • COLOUR SCRAP: 870kg ($174.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 870,
        "totalKg": 870,
        "totalCost": 174
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 660,
        "totalKg": 660,
        "totalCost": 66
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1530,
    "totalNetKg": 1530,
    "totalCost": 240,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-07-25T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-07-25T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-07-25T12:00:00.000Z",
    "upd": 1770000028000,
    "sy": 1770000028000
  },
  {
    "id": "SCRAP-CSV-030",
    "receiptNo": "CSV-SCR-20260729-030",
    "invoiceNo": "CSV-SCR-20260729-030",
    "date": "2026-07-29",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 550kg ($55.00) • COLOUR SCRAP: 900kg ($180.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 900,
        "totalKg": 900,
        "totalCost": 180
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 550,
        "totalKg": 550,
        "totalCost": 55
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1450,
    "totalNetKg": 1450,
    "totalCost": 235,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-07-29T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-07-29T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-07-29T12:00:00.000Z",
    "upd": 1770000029000,
    "sy": 1770000029000
  },
  {
    "id": "SCRAP-CSV-031",
    "receiptNo": "CSV-SCR-20260803-031",
    "invoiceNo": "CSV-SCR-20260803-031",
    "date": "2026-08-03",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 650kg ($65.00) • COLOUR SCRAP: 1125kg ($225.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1125,
        "totalKg": 1125,
        "totalCost": 225
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 650,
        "totalKg": 650,
        "totalCost": 65
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1775,
    "totalNetKg": 1775,
    "totalCost": 290,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-08-03T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-08-03T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-08-03T12:00:00.000Z",
    "upd": 1770000030000,
    "sy": 1770000030000
  },
  {
    "id": "SCRAP-CSV-032",
    "receiptNo": "CSV-SCR-20260807-032",
    "invoiceNo": "CSV-SCR-20260807-032",
    "date": "2026-08-07",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 380kg ($38.00) • COLOUR SCRAP: 752kg ($150.40) • BLUE SCRAP: 48.853kg ($4.89)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 752,
        "totalKg": 752,
        "totalCost": 150.4
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 380,
        "totalKg": 380,
        "totalCost": 38
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "other_scrap",
        "name": "OTHER SCRAP ITEMS",
        "costPerKg": 0.1,
        "qntyKg": 48.853,
        "totalKg": 48.853,
        "totalCost": 4.89
      }
    ],
    "totalScrapQntyKg": 1180.853,
    "totalNetKg": 1180.853,
    "totalCost": 193.29,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-08-07T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-08-07T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-08-07T12:00:00.000Z",
    "upd": 1770000031000,
    "sy": 1770000031000
  },
  {
    "id": "SCRAP-CSV-033",
    "receiptNo": "CSV-SCR-20260815-033",
    "invoiceNo": "CSV-SCR-20260815-033",
    "date": "2026-08-15",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 520kg ($52.00) • COLOUR SCRAP: 665kg ($133.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 665,
        "totalKg": 665,
        "totalCost": 133
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 520,
        "totalKg": 520,
        "totalCost": 52
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1185,
    "totalNetKg": 1185,
    "totalCost": 185,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-08-15T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-08-15T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-08-15T12:00:00.000Z",
    "upd": 1770000032000,
    "sy": 1770000032000
  },
  {
    "id": "SCRAP-CSV-034",
    "receiptNo": "CSV-SCR-20260820-034",
    "invoiceNo": "CSV-SCR-20260820-034",
    "date": "2026-08-20",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 1330kg ($133.00) • COLOUR SCRAP: 1235kg ($247.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1235,
        "totalKg": 1235,
        "totalCost": 247
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 1330,
        "totalKg": 1330,
        "totalCost": 133
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2565,
    "totalNetKg": 2565,
    "totalCost": 380,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-08-20T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-08-20T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-08-20T12:00:00.000Z",
    "upd": 1770000033000,
    "sy": 1770000033000
  },
  {
    "id": "SCRAP-CSV-035",
    "receiptNo": "CSV-SCR-20260825-035",
    "invoiceNo": "CSV-SCR-20260825-035",
    "date": "2026-08-25",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 800kg ($80.00) • COLOUR SCRAP: 1080kg ($216.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1080,
        "totalKg": 1080,
        "totalCost": 216
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 800,
        "totalKg": 800,
        "totalCost": 80
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1880,
    "totalNetKg": 1880,
    "totalCost": 296,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-08-25T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-08-25T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-08-25T12:00:00.000Z",
    "upd": 1770000034000,
    "sy": 1770000034000
  },
  {
    "id": "SCRAP-CSV-036",
    "receiptNo": "CSV-SCR-20260831-036",
    "invoiceNo": "CSV-SCR-20260831-036",
    "date": "2026-08-31",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 800kg ($80.00) • COLOUR SCRAP: 1380kg ($276.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1380,
        "totalKg": 1380,
        "totalCost": 276
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 800,
        "totalKg": 800,
        "totalCost": 80
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2180,
    "totalNetKg": 2180,
    "totalCost": 356,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-08-31T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-08-31T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-08-31T12:00:00.000Z",
    "upd": 1770000035000,
    "sy": 1770000035000
  },
  {
    "id": "SCRAP-CSV-037",
    "receiptNo": "CSV-SCR-20260905-037",
    "invoiceNo": "CSV-SCR-20260905-037",
    "date": "2026-09-05",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 900kg ($90.00) • COLOUR SCRAP: 1290kg ($258.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1290,
        "totalKg": 1290,
        "totalCost": 258
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 900,
        "totalKg": 900,
        "totalCost": 90
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 2190,
    "totalNetKg": 2190,
    "totalCost": 348,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-09-05T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-09-05T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-09-05T12:00:00.000Z",
    "upd": 1770000036000,
    "sy": 1770000036000
  },
  {
    "id": "SCRAP-CSV-038",
    "receiptNo": "CSV-SCR-20260910-038",
    "invoiceNo": "CSV-SCR-20260910-038",
    "date": "2026-09-10",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 600kg ($120.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 600,
        "totalKg": 600,
        "totalCost": 120
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1020,
    "totalNetKg": 1020,
    "totalCost": 162,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-09-10T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-09-10T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-09-10T12:00:00.000Z",
    "upd": 1770000037000,
    "sy": 1770000037000
  },
  {
    "id": "SCRAP-CSV-039",
    "receiptNo": "CSV-SCR-20260914-039",
    "invoiceNo": "CSV-SCR-20260914-039",
    "date": "2026-09-14",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 800kg ($160.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 800,
        "totalKg": 800,
        "totalCost": 160
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1220,
    "totalNetKg": 1220,
    "totalCost": 202,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-09-14T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-09-14T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-09-14T12:00:00.000Z",
    "upd": 1770000038000,
    "sy": 1770000038000
  },
  {
    "id": "SCRAP-CSV-040",
    "receiptNo": "CSV-SCR-20260919-040",
    "invoiceNo": "CSV-SCR-20260919-040",
    "date": "2026-09-19",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 1100kg ($220.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1100,
        "totalKg": 1100,
        "totalCost": 220
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1520,
    "totalNetKg": 1520,
    "totalCost": 262,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-09-19T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-09-19T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-09-19T12:00:00.000Z",
    "upd": 1770000039000,
    "sy": 1770000039000
  },
  {
    "id": "SCRAP-CSV-041",
    "receiptNo": "CSV-SCR-20260923-041",
    "invoiceNo": "CSV-SCR-20260923-041",
    "date": "2026-09-23",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($210.00) • COLOUR SCRAP: 1050kg ($252.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.24,
        "qntyKg": 1050,
        "totalKg": 1050,
        "totalCost": 252
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.5,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 210
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1470,
    "totalNetKg": 1470,
    "totalCost": 462,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-09-23T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-09-23T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-09-23T12:00:00.000Z",
    "upd": 1770000040000,
    "sy": 1770000040000
  },
  {
    "id": "SCRAP-CSV-042",
    "receiptNo": "CSV-SCR-20260928-042",
    "invoiceNo": "CSV-SCR-20260928-042",
    "date": "2026-09-28",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 1125kg ($225.00) • epoxy and DOP empty dums: 14 unit(s) ($840.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1125,
        "totalKg": 1125,
        "totalCost": 225
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "other_scrap",
        "name": "OTHER SCRAP ITEMS",
        "costPerKg": 60,
        "qntyKg": 14,
        "totalKg": 14,
        "totalCost": 840
      }
    ],
    "totalScrapQntyKg": 1559,
    "totalNetKg": 1559,
    "totalCost": 1107,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-09-28T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-09-28T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-09-28T12:00:00.000Z",
    "upd": 1770000041000,
    "sy": 1770000041000
  },
  {
    "id": "SCRAP-CSV-043",
    "receiptNo": "CSV-SCR-20261003-043",
    "invoiceNo": "CSV-SCR-20261003-043",
    "date": "2026-10-03",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 1000kg ($200.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1000,
        "totalKg": 1000,
        "totalCost": 200
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1420,
    "totalNetKg": 1420,
    "totalCost": 242,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-03T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-03T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-03T12:00:00.000Z",
    "upd": 1770000042000,
    "sy": 1770000042000
  },
  {
    "id": "SCRAP-CSV-044",
    "receiptNo": "CSV-SCR-20261008-044",
    "invoiceNo": "CSV-SCR-20261008-044",
    "date": "2026-10-08",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 945kg ($189.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 945,
        "totalKg": 945,
        "totalCost": 189
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1365,
    "totalNetKg": 1365,
    "totalCost": 231,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-08T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-08T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-08T12:00:00.000Z",
    "upd": 1770000043000,
    "sy": 1770000043000
  },
  {
    "id": "SCRAP-CSV-045",
    "receiptNo": "CSV-SCR-20261010-045",
    "invoiceNo": "CSV-SCR-20261010-045",
    "date": "2026-10-10",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "LDPE EMPTY PLASTIC BAGS: 100kg ($3.33)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 100,
        "totalKg": 100,
        "totalCost": 3.33
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 100,
    "totalNetKg": 100,
    "totalCost": 3.33,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-10T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-10T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-10T12:00:00.000Z",
    "upd": 1770000044000,
    "sy": 1770000044000
  },
  {
    "id": "SCRAP-CSV-046",
    "receiptNo": "CSV-SCR-20261013-046",
    "invoiceNo": "CSV-SCR-20261013-046",
    "date": "2026-10-13",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 1100kg ($220.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1100,
        "totalKg": 1100,
        "totalCost": 220
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1520,
    "totalNetKg": 1520,
    "totalCost": 262,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-13T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-13T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-13T12:00:00.000Z",
    "upd": 1770000045000,
    "sy": 1770000045000
  },
  {
    "id": "SCRAP-CSV-047",
    "receiptNo": "CSV-SCR-20261017-047",
    "invoiceNo": "CSV-SCR-20261017-047",
    "date": "2026-10-17",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "CUT DUCT: 100kg ($10.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 0.1,
        "qntyKg": 100,
        "totalKg": 100,
        "totalCost": 10
      }
    ],
    "totalScrapQntyKg": 100,
    "totalNetKg": 100,
    "totalCost": 10,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-17T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-17T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-17T12:00:00.000Z",
    "upd": 1770000046000,
    "sy": 1770000046000
  },
  {
    "id": "SCRAP-CSV-048",
    "receiptNo": "CSV-SCR-20261020-048",
    "invoiceNo": "CSV-SCR-20261020-048",
    "date": "2026-10-20",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 900kg ($90.00) • COLOUR SCRAP: 950kg ($190.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 950,
        "totalKg": 950,
        "totalCost": 190
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 900,
        "totalKg": 900,
        "totalCost": 90
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1850,
    "totalNetKg": 1850,
    "totalCost": 280,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-20T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-20T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-20T12:00:00.000Z",
    "upd": 1770000047000,
    "sy": 1770000047000
  },
  {
    "id": "SCRAP-CSV-049",
    "receiptNo": "CSV-SCR-20261022-049",
    "invoiceNo": "CSV-SCR-20261022-049",
    "date": "2026-10-22",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "EMPTY PLASTIC BAGS: 300kg ($10.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 300,
        "totalKg": 300,
        "totalCost": 10
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 300,
    "totalNetKg": 300,
    "totalCost": 10,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-22T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-22T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-22T12:00:00.000Z",
    "upd": 1770000048000,
    "sy": 1770000048000
  },
  {
    "id": "SCRAP-CSV-050",
    "receiptNo": "CSV-SCR-20261027-050",
    "invoiceNo": "CSV-SCR-20261027-050",
    "date": "2026-10-27",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 800kg ($80.00) • COLOUR SCRAP: 400kg ($80.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 400,
        "totalKg": 400,
        "totalCost": 80
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 800,
        "totalKg": 800,
        "totalCost": 80
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1200,
    "totalNetKg": 1200,
    "totalCost": 160,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-27T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-27T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-27T12:00:00.000Z",
    "upd": 1770000049000,
    "sy": 1770000049000
  },
  {
    "id": "SCRAP-CSV-051",
    "receiptNo": "CSV-SCR-20261028-051",
    "invoiceNo": "CSV-SCR-20261028-051",
    "date": "2026-10-28",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "EMPTY PLASTIC BAGS: 3600kg ($120.00) • WHITE SCRAP: 170kg ($17.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 170,
        "totalKg": 170,
        "totalCost": 17
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 3600,
        "totalKg": 3600,
        "totalCost": 120
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 3770,
    "totalNetKg": 3770,
    "totalCost": 137,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-10-28T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-10-28T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-10-28T12:00:00.000Z",
    "upd": 1770000050000,
    "sy": 1770000050000
  },
  {
    "id": "SCRAP-CSV-052",
    "receiptNo": "CSV-SCR-20261104-052",
    "invoiceNo": "CSV-SCR-20261104-052",
    "date": "2026-11-04",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 420kg ($42.00) • COLOUR SCRAP: 500kg ($100.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 500,
        "totalKg": 500,
        "totalCost": 100
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 420,
        "totalKg": 420,
        "totalCost": 42
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 920,
    "totalNetKg": 920,
    "totalCost": 142,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-04T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-04T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-04T12:00:00.000Z",
    "upd": 1770000051000,
    "sy": 1770000051000
  },
  {
    "id": "SCRAP-CSV-053",
    "receiptNo": "CSV-SCR-20261109-053",
    "invoiceNo": "CSV-SCR-20261109-053",
    "date": "2026-11-09",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 400kg ($40.00) • COLOUR SCRAP: 1100kg ($220.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 1100,
        "totalKg": 1100,
        "totalCost": 220
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 400,
        "totalKg": 400,
        "totalCost": 40
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1500,
    "totalNetKg": 1500,
    "totalCost": 260,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-09T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-09T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-09T12:00:00.000Z",
    "upd": 1770000052000,
    "sy": 1770000052000
  },
  {
    "id": "SCRAP-CSV-054",
    "receiptNo": "CSV-SCR-20261110-054",
    "invoiceNo": "CSV-SCR-20261110-054",
    "date": "2026-11-10",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "EMPTY PLASTIC BAGS: 480kg ($16.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 480,
        "totalKg": 480,
        "totalCost": 16
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 480,
    "totalNetKg": 480,
    "totalCost": 16,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-10T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-10T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-10T12:00:00.000Z",
    "upd": 1770000053000,
    "sy": 1770000053000
  },
  {
    "id": "SCRAP-CSV-055",
    "receiptNo": "CSV-SCR-20261113-055",
    "invoiceNo": "CSV-SCR-20261113-055",
    "date": "2026-11-13",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "CUT DUST: 10kg ($10.00) • WHITE SCRAP: 500kg ($50.00) • COLOUR SCRAP: 950kg ($190.00) • EMPTY PLASTIC BAGS: 900kg ($30.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 950,
        "totalKg": 950,
        "totalCost": 190
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 500,
        "totalKg": 500,
        "totalCost": 50
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 900,
        "totalKg": 900,
        "totalCost": 30
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 10,
        "totalKg": 10,
        "totalCost": 10
      }
    ],
    "totalScrapQntyKg": 2360,
    "totalNetKg": 2360,
    "totalCost": 280,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-13T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-13T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-13T12:00:00.000Z",
    "upd": 1770000054000,
    "sy": 1770000054000
  },
  {
    "id": "SCRAP-CSV-056",
    "receiptNo": "CSV-SCR-20261118-056",
    "invoiceNo": "CSV-SCR-20261118-056",
    "date": "2026-11-18",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 415kg ($41.50) • COLOUR SCRAP: 850kg ($170.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 850,
        "totalKg": 850,
        "totalCost": 170
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 415,
        "totalKg": 415,
        "totalCost": 41.5
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1265,
    "totalNetKg": 1265,
    "totalCost": 211.5,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-18T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-18T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-18T12:00:00.000Z",
    "upd": 1770000055000,
    "sy": 1770000055000
  },
  {
    "id": "SCRAP-CSV-057",
    "receiptNo": "CSV-SCR-20261123-057",
    "invoiceNo": "CSV-SCR-20261123-057",
    "date": "2026-11-23",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "EMPTY PLASTIC BAGS: 150kg ($5.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 150,
        "totalKg": 150,
        "totalCost": 5
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 150,
    "totalNetKg": 150,
    "totalCost": 5,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-23T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-23T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-23T12:00:00.000Z",
    "upd": 1770000056000,
    "sy": 1770000056000
  },
  {
    "id": "SCRAP-CSV-058",
    "receiptNo": "CSV-SCR-20261130-058",
    "invoiceNo": "CSV-SCR-20261130-058",
    "date": "2026-11-30",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "WHITE SCRAP: 400kg ($40.00) • COLOUR SCRAP: 600kg ($120.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 600,
        "totalKg": 600,
        "totalCost": 120
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 400,
        "totalKg": 400,
        "totalCost": 40
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      }
    ],
    "totalScrapQntyKg": 1000,
    "totalNetKg": 1000,
    "totalCost": 160,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-11-30T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-11-30T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-11-30T12:00:00.000Z",
    "upd": 1770000057000,
    "sy": 1770000057000
  },
  {
    "id": "SCRAP-CSV-059",
    "receiptNo": "CSV-SCR-20261202-059",
    "invoiceNo": "CSV-SCR-20261202-059",
    "date": "2026-12-02",
    "buyerName": "Scrap Sale Report (CSV)",
    "notes": "CUT DUST: 15kg ($15.00)",
    "items": [
      {
        "key": "colour_scrap",
        "name": "COLOUR SCRAP",
        "costPerKg": 0.2,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "white_scrap",
        "name": "WHITE SCRAP",
        "costPerKg": 0.1,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "empty_bags",
        "name": "EMPTY BAGS",
        "costPerKg": 0.033,
        "qntyKg": 0,
        "totalKg": 0,
        "totalCost": 0
      },
      {
        "key": "cut_dust",
        "name": "CUT DUST",
        "costPerKg": 1,
        "qntyKg": 15,
        "totalKg": 15,
        "totalCost": 15
      }
    ],
    "totalScrapQntyKg": 15,
    "totalNetKg": 15,
    "totalCost": 15,
    "preparedByName": "Scrap Sales Report CSV",
    "preparedByEmail": "records@lgplast.local",
    "signatures": {
      "preparedBy": {
        "name": "Scrap Sales Report CSV"
      },
      "approvedBy": {
        "name": "Production HOD (CSV Archive)",
        "signedAt": "2026-12-02T12:00:00.000Z"
      },
      "buyer": {
        "name": "Scrap Sale Buyer"
      }
    },
    "status": "PAID",
    "paidConfirmedAt": "2026-12-02T12:00:00.000Z",
    "paidConfirmedBy": "Production HOD (CSV Archive)",
    "isHistoricalCsv": true,
    "createdAt": "2026-12-02T12:00:00.000Z",
    "upd": 1770000058000,
    "sy": 1770000058000
  }
];
