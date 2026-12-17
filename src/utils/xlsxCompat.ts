import { strFromU8, strToU8, unzipSync } from 'fflate';
import {
  buildXlsxUint8Array,
  colIndexToLetter,
  XLSX_STYLE_BOLD,
  XLSX_STYLE_CELL_NUM,
  XLSX_STYLE_CELL_TEXT,
  XLSX_STYLE_DEFAULT,
  XLSX_STYLE_SECTION_BANNER,
  XLSX_STYLE_SUMMARY_LABEL,
  XLSX_STYLE_SUMMARY_VALUE,
  XLSX_STYLE_TABLE_HEADER,
  XLSX_STYLE_UNAVAILABLE_NUM,
  XLSX_STYLE_UNAVAILABLE_TEXT,
  type WorkBook,
  type WorkSheet,
  type WorkSheetCol,
  type WorkSheetMerge,
} from './xlsxWriter';

export {
  XLSX_STYLE_BOLD,
  XLSX_STYLE_CELL_NUM,
  XLSX_STYLE_CELL_TEXT,
  XLSX_STYLE_DEFAULT,
  XLSX_STYLE_SECTION_BANNER,
  XLSX_STYLE_SUMMARY_LABEL,
  XLSX_STYLE_SUMMARY_VALUE,
  XLSX_STYLE_TABLE_HEADER,
  XLSX_STYLE_UNAVAILABLE_NUM,
  XLSX_STYLE_UNAVAILABLE_TEXT,
  type WorkBook,
  type WorkSheet,
  type WorkSheetCol,
  type WorkSheetMerge,
};

function letterToColIndex(letters: string): number {
  let col = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function parseCellOrigin(origin?: string | { r: number; c: number }): { r: number; c: number } {
  if (!origin) return { r: 0, c: 0 };
  if (typeof origin === 'object') {
    return { r: Math.max(0, origin.r || 0), c: Math.max(0, origin.c || 0) };
  }
  const m = String(origin).trim().match(/^([A-Za-z]+)(\d+)$/);
  if (!m) return { r: 0, c: 0 };
  return {
    r: Math.max(0, parseInt(m[2], 10) - 1),
    c: letterToColIndex(m[1]),
  };
}

function sanitizeSheetName(name: string, existingNames: string[]): string {
  let base = (name || 'Sheet')
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31);
  if (!base) base = 'Sheet';
  let candidate = base;
  let counter = 2;
  while (existingNames.some((n) => n.toLowerCase() === candidate.toLowerCase())) {
    const suffix = ` (${counter++})`;
    candidate = base.slice(0, Math.max(1, 31 - suffix.length)) + suffix;
  }
  return candidate;
}

function setGridValue(grid: any[][], r: number, c: number, val: any) {
  while (grid.length <= r) grid.push([]);
  while (grid[r].length <= c) grid[r].push('');
  grid[r][c] = val ?? '';
}

function buildWorksheetRef(grid: any[][]): string {
  const rows = Math.max(1, grid.length);
  const cols = Math.max(
    1,
    grid.reduce((max, row) => Math.max(max, row ? row.length : 0), 0)
  );
  return `A1:${colIndexToLetter(cols - 1)}${rows}`;
}

function collectJsonHeaders(rows: Record<string, any>[]): string[] {
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }
  return headers;
}

function isDateNumberFormat(numFmtId: number, formatCode?: string): boolean {
  if ((numFmtId >= 14 && numFmtId <= 22) || (numFmtId >= 45 && numFmtId <= 47)) {
    return true;
  }
  if (!formatCode) return false;
  const cleaned = formatCode.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '');
  return /[ymdh]/i.test(cleaned);
}

function excelSerialToDate(serial: number): Date {
  // Excel epoch: 1899-12-30 UTC (accounts for 1900 leap year bug)
  const utcDays = serial - 25569;
  const utcMs = Math.round(utcDays * 86400 * 1000);
  return new Date(utcMs);
}

function parseSharedStringsXml(xmlText: string): string[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const items = Array.from(doc.getElementsByTagNameNS('*', 'si'));
  return items.map((si) => {
    const tNodes = Array.from(si.getElementsByTagNameNS('*', 't'));
    return tNodes.map((t) => t.textContent || '').join('');
  });
}

function parseStyleDateFlags(xmlText: string): boolean[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const customFmts = new Map<number, string>();
  Array.from(doc.getElementsByTagNameNS('*', 'numFmt')).forEach((el) => {
    const id = Number(el.getAttribute('numFmtId'));
    const code = el.getAttribute('formatCode') || '';
    if (Number.isFinite(id)) customFmts.set(id, code);
  });
  const cellXfsEl = doc.getElementsByTagNameNS('*', 'cellXfs')[0];
  if (!cellXfsEl) return [];
  const xfs = Array.from(cellXfsEl.getElementsByTagNameNS('*', 'xf'));
  return xfs.map((xf) => {
    const fmtId = Number(xf.getAttribute('numFmtId') || 0);
    return isDateNumberFormat(fmtId, customFmts.get(fmtId));
  });
}

function parseWorksheetXml(
  xmlText: string,
  sharedStrings: string[],
  styleDateFlags: boolean[],
  cellDates: boolean
): WorkSheet {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const grid: any[][] = [];
  const rows = Array.from(doc.getElementsByTagNameNS('*', 'row'));

  rows.forEach((rowEl, rowSeqIdx) => {
    const rowAttr = Number(rowEl.getAttribute('r'));
    const rowIdx = Number.isFinite(rowAttr) && rowAttr > 0 ? rowAttr - 1 : rowSeqIdx;
    const cells = Array.from(rowEl.getElementsByTagNameNS('*', 'c'));

    cells.forEach((cellEl, colSeqIdx) => {
      const refAttr = cellEl.getAttribute('r') || '';
      const refMatch = refAttr.match(/^([A-Za-z]+)(\d+)$/);
      const rIdx = refMatch ? Math.max(0, parseInt(refMatch[2], 10) - 1) : rowIdx;
      const cIdx = refMatch ? letterToColIndex(refMatch[1]) : colSeqIdx;
      const cellType = cellEl.getAttribute('t') || 'n';
      const styleIdx = Number(cellEl.getAttribute('s') || 0);
      const vEl = cellEl.getElementsByTagNameNS('*', 'v')[0];
      const rawVal = vEl?.textContent ?? '';

      let parsed: any = '';
      if (cellType === 's') {
        const sIdx = Number(rawVal);
        parsed = Number.isFinite(sIdx) ? (sharedStrings[sIdx] ?? '') : '';
      } else if (cellType === 'inlineStr') {
        const tNodes = Array.from(cellEl.getElementsByTagNameNS('*', 't'));
        parsed = tNodes.map((t) => t.textContent || '').join('');
      } else if (cellType === 'str' || cellType === 'e') {
        parsed = rawVal;
      } else if (cellType === 'b') {
        parsed = rawVal === '1' || rawVal.toLowerCase() === 'true';
      } else {
        if (rawVal === '') {
          parsed = '';
        } else {
          const num = Number(rawVal);
          if (Number.isFinite(num)) {
            if (cellDates && styleDateFlags[styleIdx]) {
              parsed = excelSerialToDate(num);
            } else {
              parsed = num;
            }
          } else {
            parsed = rawVal;
          }
        }
      }

      if (parsed !== '') {
        setGridValue(grid, rIdx, cIdx, parsed);
      }
    });
  });

  return {
    '!aoa': grid,
    '!ref': buildWorksheetRef(grid),
  };
}

function parseCsvToGrid(text: string): any[][] {
  const rows: any[][] = [];
  let row: any[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export const utils = {
  book_new(): WorkBook {
    return { SheetNames: [], Sheets: {} };
  },

  aoa_to_sheet(aoa: any[][]): WorkSheet {
    const grid = (Array.isArray(aoa) ? aoa : []).map((row) =>
      Array.isArray(row) ? row.map((v) => (v === undefined || v === null ? '' : v)) : []
    );
    return {
      '!aoa': grid,
      '!ref': buildWorksheetRef(grid),
    };
  },

  json_to_sheet(rows: Record<string, any>[]): WorkSheet {
    if (!Array.isArray(rows) || rows.length === 0) {
      return { '!aoa': [], '!ref': 'A1:A1' };
    }
    const headers = collectJsonHeaders(rows);
    const grid: any[][] = [headers];
    for (const row of rows) {
      grid.push(headers.map((h) => (row && row[h] !== undefined && row[h] !== null ? row[h] : '')));
    }
    return {
      '!aoa': grid,
      '!ref': buildWorksheetRef(grid),
    };
  },

  sheet_add_json(
    ws: WorkSheet,
    rows: Record<string, any>[],
    options?: { origin?: string | { r: number; c: number }; skipHeader?: boolean }
  ): WorkSheet {
    if (!Array.isArray(rows) || rows.length === 0) return ws;
    const grid = Array.isArray(ws['!aoa']) ? ws['!aoa'] : (ws['!aoa'] = []);
    const { r: startRow, c: startCol } = parseCellOrigin(options?.origin);
    const headers = collectJsonHeaders(rows);
    let cursorRow = startRow;

    if (!options?.skipHeader) {
      headers.forEach((h, idx) => setGridValue(grid, cursorRow, startCol + idx, h));
      cursorRow++;
    }

    for (const row of rows) {
      headers.forEach((h, idx) => {
        const val = row && row[h] !== undefined && row[h] !== null ? row[h] : '';
        setGridValue(grid, cursorRow, startCol + idx, val);
      });
      cursorRow++;
    }

    ws['!ref'] = buildWorksheetRef(grid);
    return ws;
  },

  book_append_sheet(wb: WorkBook, ws: WorkSheet, name: string) {
    const safeName = sanitizeSheetName(name, wb.SheetNames);
    wb.SheetNames.push(safeName);
    wb.Sheets[safeName] = ws;
  },

  sheet_to_json<T = any>(
    ws: WorkSheet,
    options?: { header?: 1 | string[]; defval?: any }
  ): T[] {
    const grid = Array.isArray(ws?.['!aoa']) ? ws['!aoa'] : [];
    const defval = options && 'defval' in options ? options.defval : '';

    if (options?.header === 1) {
      const maxCols = grid.reduce((m, r) => Math.max(m, r?.length || 0), 0);
      return grid.map((r) => {
        const rowOut: any[] = [];
        for (let c = 0; c < maxCols; c++) {
          const val = r?.[c];
          rowOut.push(val === undefined || val === null ? defval : val);
        }
        return rowOut;
      }) as unknown as T[];
    }

    if (grid.length < 2) return [];
    const headers = (grid[0] || []).map((h, i) => {
      const s = String(h ?? '').trim();
      return s || `__EMPTY_${i}`;
    });

    const result: Record<string, any>[] = [];
    for (let r = 1; r < grid.length; r++) {
      const row = grid[r] || [];
      const hasContent = row.some((v) => v !== undefined && v !== null && String(v).trim() !== '');
      if (!hasContent) continue;
      const obj: Record<string, any> = {};
      headers.forEach((h, idx) => {
        const val = row[idx];
        obj[h] = val === undefined || val === null ? defval : val;
      });
      result.push(obj);
    }
    return result as T[];
  },
};

export function read(
  data: ArrayBuffer | Uint8Array | string,
  options?: { type?: 'array' | 'string' | 'buffer'; cellDates?: boolean }
): WorkBook {
  const cellDates = Boolean(options?.cellDates);
  const bytes =
    typeof data === 'string'
      ? strToU8(data)
      : data instanceof Uint8Array
      ? data
      : new Uint8Array(data);

  // Check OLE2 legacy binary .xls signature (D0 CF 11 E0)
  if (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new Error('Legacy binary .xls file detected. Please Save As .xlsx or .csv in Excel and upload again.');
  }

  // Check ZIP (.xlsx) signature (50 4B)
  if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const archive = unzipSync(bytes);
    const getEntryText = (path: string): string | null => {
      const normalized = path.replace(/^\/+/, '');
      const hit =
        archive[normalized] ||
        archive[Object.keys(archive).find((k) => k.toLowerCase() === normalized.toLowerCase()) || ''];
      return hit ? strFromU8(hit) : null;
    };

    const sharedXml = getEntryText('xl/sharedStrings.xml');
    const sharedStrings = sharedXml ? parseSharedStringsXml(sharedXml) : [];

    const stylesXml = getEntryText('xl/styles.xml');
    const styleDateFlags = stylesXml ? parseStyleDateFlags(stylesXml) : [];

    const wbXml = getEntryText('xl/workbook.xml');
    const relsXml = getEntryText('xl/_rels/workbook.xml.rels');

    const wb: WorkBook = { SheetNames: [], Sheets: {} };
    if (wbXml && relsXml) {
      const parser = new DOMParser();
      const relDoc = parser.parseFromString(relsXml, 'application/xml');
      const relTargets = new Map<string, string>();
      Array.from(relDoc.getElementsByTagNameNS('*', 'Relationship')).forEach((el) => {
        const id = el.getAttribute('Id') || '';
        const target = el.getAttribute('Target') || '';
        if (id && target) {
          relTargets.set(id, target.startsWith('xl/') ? target : `xl/${target.replace(/^\/+/, '')}`);
        }
      });

      const wbDoc = parser.parseFromString(wbXml, 'application/xml');
      const sheetEls = Array.from(wbDoc.getElementsByTagNameNS('*', 'sheet'));
      sheetEls.forEach((sEl, idx) => {
        const name = sEl.getAttribute('name') || `Sheet${idx + 1}`;
        const rId =
          sEl.getAttribute('r:id') ||
          sEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
          '';
        const target = relTargets.get(rId) || `xl/worksheets/sheet${idx + 1}.xml`;
        const wsXml = getEntryText(target);
        if (wsXml) {
          wb.SheetNames.push(name);
          wb.Sheets[name] = parseWorksheetXml(wsXml, sharedStrings, styleDateFlags, cellDates);
        }
      });
    }

    // Fallback scan if workbook.xml relationships omitted any sheets
    if (wb.SheetNames.length === 0) {
      Object.keys(archive)
        .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
        .sort()
        .forEach((k, idx) => {
          const name = `Sheet${idx + 1}`;
          wb.SheetNames.push(name);
          wb.Sheets[name] = parseWorksheetXml(strFromU8(archive[k]), sharedStrings, styleDateFlags, cellDates);
        });
    }

    return wb;
  }

  // Fallback: CSV / plain text spreadsheet
  const text = strFromU8(bytes);
  const grid = parseCsvToGrid(text);
  return {
    SheetNames: ['Sheet1'],
    Sheets: {
      Sheet1: {
        '!aoa': grid,
        '!ref': buildWorksheetRef(grid),
      },
    },
  };
}

export function write(
  wb: WorkBook,
  _options?: { bookType?: 'xlsx'; type?: 'array' | 'uint8array' }
): Uint8Array<ArrayBuffer> {
  return buildXlsxUint8Array(wb);
}

let excelWorkerInstance: Worker | null = null;
let workerJobSeq = 0;
const pendingWorkerJobs = new Map<
  number,
  { resolve: (buf: Uint8Array<ArrayBuffer>) => void; reject: (err: Error) => void }
>();

function getExcelWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (excelWorkerInstance) return excelWorkerInstance;
  try {
    const w = new Worker(new URL('../workers/excelGeneratorWorker.ts', import.meta.url), {
      type: 'module',
    });
    w.onmessage = (
      event: MessageEvent<{ id: number; ok: boolean; buffer?: ArrayBuffer; error?: string }>
    ) => {
      const { id, ok, buffer, error } = event.data || {};
      const job = pendingWorkerJobs.get(id);
      if (!job) return;
      pendingWorkerJobs.delete(id);
      if (ok && buffer) {
        job.resolve(new Uint8Array(buffer));
      } else {
        job.reject(new Error(error || 'Excel worker generation failed'));
      }
    };
    w.onerror = () => {
      pendingWorkerJobs.forEach((job) =>
        job.reject(new Error('Excel background worker crashed'))
      );
      pendingWorkerJobs.clear();
      excelWorkerInstance = null;
    };
    excelWorkerInstance = w;
    return w;
  } catch {
    return null;
  }
}

/**
 * Generates an .xlsx binary asynchronously in a background Web Worker so the main UI
 * thread never freezes, falling back to an async microtask/macrotask if Workers are unsupported.
 */
export async function writeAsync(
  wb: WorkBook,
  options?: { bookType?: 'xlsx'; type?: 'array' | 'uint8array' }
): Promise<Uint8Array<ArrayBuffer>> {
  const worker = getExcelWorker();
  if (worker) {
    try {
      return await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
        const id = ++workerJobSeq;
        const timeout = setTimeout(() => {
          pendingWorkerJobs.delete(id);
          reject(new Error('Excel worker timeout'));
        }, 25000);
        pendingWorkerJobs.set(id, {
          resolve: (buf) => {
            clearTimeout(timeout);
            resolve(buf);
          },
          reject: (err) => {
            clearTimeout(timeout);
            reject(err);
          },
        });
        worker.postMessage({ id, wb });
      });
    } catch {
      // Fall through to deferred async write if worker errors
    }
  }
  return await new Promise<Uint8Array<ArrayBuffer>>((resolve) => {
    setTimeout(() => {
      resolve(write(wb, options));
    }, 0);
  });
}

