/**
 * Writes a real Excel workbook (.xlsx) without any library.
 *
 * An .xlsx file is a ZIP archive with a few XML files. Text cells are written as text, so
 * phone and roll numbers keep their zeros and plus sign, and nothing can run as a formula.
 */
import { PART, xml, zip } from './zip.js';

/** 0 is A, 26 is AA. */
export const columnName = (i) => (i > 25 ? columnName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

/** Days since 30 December 1899, which is how Excel stores a date. */
const serial = (iso) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 864e5 + 25569;

function cell(value, ref, type) {
  if (value === '' || value === null || value === undefined) return '';
  if (type === 'date' && /^\d{4}-\d\d-\d\d/.test(value)) return `<c r="${ref}" s="2"><v>${serial(value)}</v></c>`;
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
  return `<c r="${ref}" s="3" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
}

const MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

function sheetXml({ columns, rows }, first) {
  const last = `${columnName(columns.length - 1)}${rows.length + 1}`;
  const width = (c, i) => Math.min(48, Math.max(11, c.label.length + 4, ...rows.slice(0, 300).map((r) => String(r[i] ?? '').length + 2)));
  return `${PART}<worksheet ${MAIN}><sheetViews><sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ''}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${width(c, i)}" customWidth="1"/>`).join('')}</cols>
<sheetData><row r="1">${columns.map((c, i) => `<c r="${columnName(i)}1" s="1" t="inlineStr"><is><t>${xml(c.label)}</t></is></c>`).join('')}</row>${rows.map((r, n) => `<row r="${n + 2}">${r.map((v, i) => cell(v, `${columnName(i)}${n + 2}`, columns[i].type)).join('')}</row>`).join('')}</sheetData>
<autoFilter ref="A1:${last}"/><ignoredErrors><ignoredError sqref="A1:${last}" numberStoredAsText="1"/></ignoredErrors></worksheet>`;
}

/** Styles by number: 0 plain, 1 heading, 2 date, 3 text. */
const STYLES = `${PART}<styleSheet ${MAIN}><numFmts count="1"><numFmt numFmtId="164" formatCode="d\\ mmm\\ yyyy"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF142D50"/></patternFill></fill></fills>
<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>`;

/**
 * sheets: [{ name, columns: [{ label, type }], rows: [[value]] }]
 * A column with the type 'date' takes "2024-07-31". Numbers stay numbers, everything else is text.
 */
export function buildXlsx(sheets) {
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006', APP = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${PART}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${APP}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${APP}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${APP}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${PART}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${PART}<workbook ${MAIN} xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${PART}<Relationships xmlns="${PKG}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, i === 0)]),
  ], `${APP}.sheet`);
}
