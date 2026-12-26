/** CSV reading and writing (RFC 4180, plus the quirks of spreadsheets). */
import { saveFile } from './download.js';

export function parseCsv(text) {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const delim = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], cell = '', quoted = false;
  const endCell = () => { row.push(unguard(cell.trim())); cell = ''; };
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === delim) endCell();
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  if (quoted) throw new Error('The file has an opening quote that is never closed.');
  if (cell || row.length) endRow();
  if (!rows.length) return { headers: [], rows: [] };
  const headers = rows.shift().map((h, i) => h || `Column ${i + 1}`);
  return { headers, rows };
}

/**
 * Cells starting with = + - @ can run as formulas when a spreadsheet opens the
 * file, so they are prefixed with an apostrophe. Reading removes it again.
 */
const guard = (s) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
const unguard = (s) => (/^'[=+\-@]/.test(s) ? s.slice(1) : s);

const cellOut = (v) => {
  const s = guard(Array.isArray(v) ? v.join('; ') : String(v ?? ''));
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (headers, rows) => `\uFEFF${[headers, ...rows].map((r) => r.map(cellOut).join(',')).join('\r\n')}\r\n`;

export const downloadCsv = (filename, text) => saveFile(filename, new Blob([text], { type: 'text/csv;charset=utf-8' }));
