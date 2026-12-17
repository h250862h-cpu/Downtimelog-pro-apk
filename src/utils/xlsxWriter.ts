import { strToU8, zipSync } from 'fflate';

export interface WorkSheetCol {
  wch?: number;
  width?: number;
}

export interface WorkSheetMerge {
  s: { r: number; c: number };
  e: { r: number; c: number };
}

export interface WorkSheet {
  '!aoa': any[][];
  '!cols'?: WorkSheetCol[];
  '!merges'?: WorkSheetMerge[];
  '!cellStyles'?: Record<string, number>;
  '!rowHeights'?: Record<number, number>;
  '!ref'?: string;
  [cell: string]: any;
}

export interface WorkBook {
  SheetNames: string[];
  Sheets: Record<string, WorkSheet>;
}

/**
 * Shared OOXML cellXfs style indices used by serializeWorksheetXml / STYLES_XML:
 * 0: Regular Calibri 11 (default, no border)
 * 1: Bold Calibri 11 (legacy header default, no border)
 * 2: Grid body text (Regular Calibri 11, thin black border all sides, left + vcenter)
 * 3: Grid body number (Regular Calibri 11, thin black border all sides, right + vcenter)
 * 4: Grid table header (Bold Calibri 11, #F1F5F9 fill, thin black border all sides, center + vcenter)
 * 5: Section banner (Bold Calibri 11, white fill, thin black border all sides, center + vcenter)
 * 6: Summary label (Bold Calibri 11, #F8FAFC fill, thin black border all sides, left + vcenter)
 * 7: Summary value (Bold Calibri 11, #F8FAFC fill, thin black border all sides, right + vcenter)
 * 8: Unavailable staff text (Bold dark-red Calibri 11, #FEE2E2 light-red fill, thin black border all sides, left + vcenter)
 * 9: Unavailable staff number (Bold dark-red Calibri 11, #FEE2E2 light-red fill, thin black border all sides, right + vcenter)
 */
export const XLSX_STYLE_DEFAULT = 0;
export const XLSX_STYLE_BOLD = 1;
export const XLSX_STYLE_CELL_TEXT = 2;
export const XLSX_STYLE_CELL_NUM = 3;
export const XLSX_STYLE_TABLE_HEADER = 4;
export const XLSX_STYLE_SECTION_BANNER = 5;
export const XLSX_STYLE_SUMMARY_LABEL = 6;
export const XLSX_STYLE_SUMMARY_VALUE = 7;
export const XLSX_STYLE_UNAVAILABLE_TEXT = 8;
export const XLSX_STYLE_UNAVAILABLE_NUM = 9;

export function colIndexToLetter(colIdx: number): string {
  let n = colIdx + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters || 'A';
}

export function escapeXmlText(input: unknown): string {
  const s = String(input ?? '').replace(
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,
    ''
  );
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function serializeWorksheetXml(ws: WorkSheet): string {
  const grid = Array.isArray(ws['!aoa']) ? ws['!aoa'] : [];
  const colsMeta = Array.isArray(ws['!cols']) ? ws['!cols'] : [];
  const merges = Array.isArray(ws['!merges']) ? ws['!merges'] : [];
  const cellStyles = ws['!cellStyles'] || null;
  const rowHeights = ws['!rowHeights'] || null;

  let colsXml = '';
  if (colsMeta.length > 0) {
    const colEntries = colsMeta
      .map((col, idx) => {
        const w = col?.wch ?? col?.width;
        if (!w || !Number.isFinite(w)) return '';
        return `<col min="${idx + 1}" max="${idx + 1}" width="${Number(w).toFixed(2)}" customWidth="1"/>`;
      })
      .filter(Boolean)
      .join('');
    if (colEntries) {
      colsXml = `<cols>${colEntries}</cols>`;
    }
  }

  // Track the highest styled column per row so empty bordered/merged cells still get emitted
  const maxStyledColByRow = new Map<number, number>();
  if (cellStyles) {
    for (const key of Object.keys(cellStyles)) {
      const sep = key.indexOf(':');
      if (sep <= 0) continue;
      const r = Number(key.slice(0, sep));
      const c = Number(key.slice(sep + 1));
      if (Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0) {
        const prev = maxStyledColByRow.get(r) ?? -1;
        if (c > prev) maxStyledColByRow.set(r, c);
      }
    }
  }

  const totalRows = Math.max(
    grid.length,
    maxStyledColByRow.size > 0 ? Math.max(...Array.from(maxStyledColByRow.keys())) + 1 : 0
  );

  const rowXmlParts: string[] = [];
  for (let r = 0; r < totalRows; r++) {
    const row = Array.isArray(grid[r]) ? grid[r] : [];
    const maxStyledCol = maxStyledColByRow.get(r) ?? -1;
    const totalCols = Math.max(row.length, maxStyledCol + 1);
    if (totalCols <= 0) continue;

    const cellXmlParts: string[] = [];
    for (let c = 0; c < totalCols; c++) {
      const val = c < row.length ? row[c] : '';
      const explicitStyle = cellStyles ? cellStyles[`${r}:${c}`] : undefined;
      const hasVal = val !== undefined && val !== null && val !== '';
      if (!hasVal && explicitStyle === undefined) continue;

      const cellRef = `${colIndexToLetter(c)}${r + 1}`;
      const styleIdx =
        typeof explicitStyle === 'number'
          ? explicitStyle
          : !cellStyles && r === 0
          ? 1
          : 0;
      const styleAttr = styleIdx > 0 ? ` s="${styleIdx}"` : '';

      if (!hasVal) {
        cellXmlParts.push(`<c r="${cellRef}"${styleAttr}/>`);
      } else if (typeof val === 'number' && Number.isFinite(val)) {
        cellXmlParts.push(`<c r="${cellRef}"${styleAttr}><v>${val}</v></c>`);
      } else if (typeof val === 'boolean') {
        cellXmlParts.push(`<c r="${cellRef}" t="b"${styleAttr}><v>${val ? 1 : 0}</v></c>`);
      } else if (val instanceof Date && !Number.isNaN(val.getTime())) {
        const iso = val.toISOString().slice(0, 19).replace('T', ' ');
        cellXmlParts.push(
          `<c r="${cellRef}" t="inlineStr"${styleAttr}><is><t>${escapeXmlText(iso)}</t></is></c>`
        );
      } else {
        const str = String(val);
        const preserveSpace = /^\s|\s$/.test(str) ? ' xml:space="preserve"' : '';
        cellXmlParts.push(
          `<c r="${cellRef}" t="inlineStr"${styleAttr}><is><t${preserveSpace}>${escapeXmlText(str)}</t></is></c>`
        );
      }
    }

    if (cellXmlParts.length > 0) {
      const ht = rowHeights?.[r];
      const htAttr = ht && Number.isFinite(ht) ? ` ht="${Number(ht).toFixed(1)}" customHeight="1"` : '';
      rowXmlParts.push(`<row r="${r + 1}"${htAttr}>${cellXmlParts.join('')}</row>`);
    }
  }

  let mergeXml = '';
  if (merges.length > 0) {
    const mergeTags = merges
      .filter(
        (m) =>
          m?.s &&
          m?.e &&
          Number.isInteger(m.s.r) &&
          Number.isInteger(m.s.c) &&
          Number.isInteger(m.e.r) &&
          Number.isInteger(m.e.c)
      )
      .map(
        (m) =>
          `<mergeCell ref="${colIndexToLetter(m.s.c)}${m.s.r + 1}:${colIndexToLetter(m.e.c)}${m.e.r + 1}"/>`
      );
    if (mergeTags.length > 0) {
      mergeXml = `<mergeCells count="${mergeTags.length}">${mergeTags.join('')}</mergeCells>`;
    }
  }

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    colsXml +
    `<sheetData>${rowXmlParts.join('')}</sheetData>` +
    mergeXml +
    `</worksheet>`
  );
}

export const STYLES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="3">` +
  `<font><sz val="11"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF991B1B"/></font>` +
  `</fonts>` +
  `<fills count="5">` +
  `<fill><patternFill patternType="none"/></fill>` +
  `<fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>` +
  `</fills>` +
  `<borders count="2">` +
  `<border><left/><right/><top/><bottom/><diagonal/></border>` +
  `<border>` +
  `<left style="thin"><color rgb="FF000000"/></left>` +
  `<right style="thin"><color rgb="FF000000"/></right>` +
  `<top style="thin"><color rgb="FF000000"/></top>` +
  `<bottom style="thin"><color rgb="FF000000"/></bottom>` +
  `<diagonal/>` +
  `</border>` +
  `</borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="10">` +
  // 0: regular, no border
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  // 1: bold, no border (default row 0)
  `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
  // 2: grid body text (regular, bordered, left + vcenter)
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>` +
  // 3: grid body number (regular, bordered, right + vcenter)
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` +
  // 4: grid table header (bold, #F1F5F9 fill, bordered, center + vcenter)
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
  // 5: section banner (bold, white fill, bordered, center + vcenter)
  `<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
  // 6: summary label (bold, #F8FAFC fill, bordered, left + vcenter)
  `<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>` +
  // 7: summary value (bold, #F8FAFC fill, bordered, right + vcenter)
  `<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` +
  // 8: unavailable staff text (bold dark-red #991B1B, #FEE2E2 light-red fill, bordered, left + vcenter)
  `<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>` +
  // 9: unavailable staff number (bold dark-red #991B1B, #FEE2E2 light-red fill, bordered, right + vcenter)
  `<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` +
  `</cellXfs>` +
  `</styleSheet>`;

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

export function normalizeSheetNames(sheetNames: string[]): string[] {
  const out: string[] = [];
  for (const name of sheetNames) {
    out.push(sanitizeSheetName(name, out));
  }
  return out;
}

export function buildXlsxUint8Array(wb: WorkBook): Uint8Array<ArrayBuffer> {
  const sheetNames = wb.SheetNames.length > 0 ? wb.SheetNames : ['Sheet1'];
  const entries: Record<string, Uint8Array> = {};

  const overrideTags: string[] = [
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
  ];
  const wbSheetTags: string[] = [];
  const wbRelTags: string[] = [];

  sheetNames.forEach((name, idx) => {
    const sheetNum = idx + 1;
    const relId = `rId${sheetNum}`;
    const ws = wb.Sheets[name] || { '!aoa': [] };
    entries[`xl/worksheets/sheet${sheetNum}.xml`] = strToU8(serializeWorksheetXml(ws));
    overrideTags.push(
      `<Override PartName="/xl/worksheets/sheet${sheetNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    );
    wbSheetTags.push(
      `<sheet name="${escapeXmlText(name)}" sheetId="${sheetNum}" r:id="${relId}"/>`
    );
    wbRelTags.push(
      `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetNum}.xml"/>`
    );
  });

  const stylesRelId = `rId${sheetNames.length + 1}`;
  wbRelTags.push(
    `<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
  );

  entries['[Content_Types].xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      overrideTags.join('') +
      `</Types>`
  );

  entries['_rels/.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`
  );

  entries['xl/workbook.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>${wbSheetTags.join('')}</sheets>` +
      `</workbook>`
  );

  entries['xl/_rels/workbook.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      wbRelTags.join('') +
      `</Relationships>`
  );

  entries['xl/styles.xml'] = strToU8(STYLES_XML);

  const zipped = zipSync(entries, { level: 6 });
  const copy = new Uint8Array(new ArrayBuffer(zipped.byteLength));
  copy.set(zipped);
  return copy;
}
