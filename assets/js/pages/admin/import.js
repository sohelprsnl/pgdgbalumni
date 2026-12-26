/** CSV import in four steps: choose a file, match columns, check rows, see results. */
import { api } from '../../api.js';
import { LIMITS } from '../../config.js';
import { downloadCsv, parseCsv, toCsv } from '../../core/csv.js';
import { FIELD, FIELDS } from '../../core/fields.js';
import { plural } from '../../core/format.js';
import { $, $$, html, on, render } from '../../core/html.js';
import { options, run, toast } from '../../ui/components.js';
import { icon } from '../../ui/icons.js';

const TARGETS = FIELDS.filter((f) => f.importable);
const LABEL = { ready: 'Ready', review: 'Check name', duplicate: 'Duplicate', error: 'Needs a fix' };
const EDIT = ['fullName', 'personalEmail', 'mobile', 'batchNumber'];
const SHOW = 200;

export async function importTab(el) {
  let file = null, mapping = [], checked = [], only = '', accepted = new Set();

  const chooseStep = () => {
    render(el, html`<section class="card"><h2>Import alumni from a CSV file</h2>
      <p>Every imported person gets a member ID and starts as an unclaimed profile. Nothing is saved until you have checked the rows.</p>
      <label class="drop" id="drop">${icon('upload')}<strong>Choose a CSV file</strong><span class="muted small">or drop it here, up to 5 MB and ${LIMITS.csvMaxRows.toLocaleString('en')} rows</span><input type="file" id="csv" accept=".csv,text/csv"></label>
      <div class="actions"><button class="btn" data-template>${icon('download')} Download empty template</button></div>
      <p class="hint">For an Excel workbook, choose File, Save As, then “CSV UTF-8”.</p></section>`);
    const drop = $('#drop', el);
    $('#csv', el).addEventListener('change', (e) => e.target.files[0] && run(null, () => read(e.target.files[0])));
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) run(null, () => read(e.dataTransfer.files[0])); });
  };

  const read = async (f) => {
    if (/\.xlsx?$/i.test(f.name)) throw new Error('This is an Excel workbook. Save it as “CSV UTF-8” in Excel, then choose that file.');
    if (f.size > LIMITS.csvMaxBytes) throw new Error('The file is larger than 5 MB. Split it into smaller files.');
    useText(await f.text(), f.name);
  };
  const useText = (text, name) => {
    const { headers, rows } = parseCsv(text);
    if (!rows.length) throw new Error('The file has no rows below the header line.');
    if (rows.length > LIMITS.csvMaxRows) throw new Error(`The file has ${rows.length} rows. Import at most ${LIMITS.csvMaxRows} at a time.`);
    file = { name, headers, rows };
    mapping = api.admin.guessMapping(headers);
    accepted = new Set();
    mapStep();
  };

  const mapStep = () => {
    render(el, html`<section class="card"><h2>Match the columns</h2><p>${file.name}, ${plural(file.rows.length, 'row')}. We matched what we recognised. Correct anything that is wrong.</p>
      <div class="table-scroll"><table><thead><tr><th>Column in your file</th><th>First value</th><th>Profile field</th></tr></thead><tbody>
      ${file.headers.map((h, i) => html`<tr><td><strong>${h}</strong></td><td class="muted">${file.rows.find((r) => r[i])?.[i] || 'Empty'}</td><td><select data-col="${i}" aria-label="Field for ${h}">${options(TARGETS.map((f) => [f.name, f.label]), mapping[i], 'Do not import')}</select></td></tr>`)}</tbody></table></div>
      <div class="actions"><button class="btn" data-restart>Choose another file</button><button class="btn btn-primary" data-check>Check rows</button></div></section>`);
  };

  const checkStep = () => {
    const count = (s) => checked.filter((r) => r.status === s).length;
    const list = checked.filter((r) => !only || r.status === only);
    const willSave = count('ready') + checked.filter((r) => r.status === 'review' && accepted.has(r.row)).length;
    const cell = (r, name) => {
      const col = mapping.indexOf(name);
      if (col < 0) return html`<td class="muted" data-label="${FIELD[name].label}">Not in file</td>`;
      return html`<td data-label="${FIELD[name].label}"><input data-row="${r.row}" data-colno="${col}" value="${file.rows[r.row - 1][col] ?? ''}" aria-label="${FIELD[name].label}, row ${r.row}" ${r.errors[name] ? html`aria-invalid="true"` : ''}></td>`;
    };
    render(el, html`<section class="card"><h2>Check the rows</h2>
      <div class="chips" role="group" aria-label="Show rows">${[['', 'All', checked.length], ...Object.entries(LABEL).map(([k, l]) => [k, l, count(k)])].map(([k, l, n]) => html`<button class="chip" data-only="${k}" aria-pressed="${String(only === k)}">${l} (${n})</button>`)}</div>
      <p class="muted small">Correct a value and press Enter to check it again. Duplicates are never saved. Rows marked “Check name” are saved only if you tick them.</p>
      <div class="table-scroll"><table class="stack import-table"><thead><tr><th>Row</th>${EDIT.map((f) => html`<th>${FIELD[f].label}</th>`)}<th>Result</th></tr></thead><tbody>
      ${list.slice(0, SHOW).map((r) => html`<tr><td data-label="Row">${r.row}</td>${EDIT.map((f) => cell(r, f))}<td data-label="Result"><span class="badge badge-${r.status}">${LABEL[r.status]}</span>
        ${Object.values(r.errors).map((e) => html`<span class="small block">${e}</span>`)}${r.duplicate ? html`<span class="small block">Same ${r.duplicate.kind} as ${r.duplicate.with}</span>` : ''}${r.warnings.map((w) => html`<span class="small muted block">${w}</span>`)}
        ${r.status === 'review' ? html`<label class="check small"><input type="checkbox" data-accept="${r.row}" ${accepted.has(r.row) ? html`checked` : ''}><span>Different person, import</span></label>` : ''}</td></tr>`)}</tbody></table></div>
      ${list.length > SHOW ? html`<p class="muted small">Showing the first ${SHOW} of ${list.length} rows.</p>` : ''}
      <div class="actions sticky-actions"><button class="btn" data-remap>Back to columns</button><button class="btn btn-primary" data-commit ${willSave ? '' : html`disabled`}>Import ${plural(willSave, 'record')}</button></div></section>`);
  };
  const recheck = async () => { checked = await api.admin.previewImport(file.rows, mapping); checkStep(); };

  const resultStep = (results) => {
    const ok = results.filter((r) => r.imported), bad = results.filter((r) => !r.imported);
    render(el, html`<section class="card"><h2>Import finished</h2><p><strong>${plural(ok.length, 'record')} saved</strong>, ${bad.length} not saved.</p>
      ${ok.length ? html`<details open><summary>Saved</summary><ul class="list">${ok.slice(0, SHOW).map((r) => html`<li class="split"><span>${r.values.fullName}</span><span class="muted small">${r.memberNo}</span></li>`)}</ul></details>` : ''}
      ${bad.length ? html`<details open><summary>Not saved</summary><ul class="list">${bad.slice(0, SHOW).map((r) => html`<li><strong>Row ${r.row}: ${r.values.fullName || 'No name'}</strong><span class="muted small block">${r.reason}</span></li>`)}</ul></details>` : ''}
      <div class="actions">${bad.length ? html`<button class="btn" data-failed>${icon('download')} Download rows not saved</button>` : ''}<button class="btn" data-restart>Import another file</button><a class="btn btn-primary" href="#members?status=unclaimed">View unclaimed profiles</a></div></section>`);
    const failed = () => downloadCsv('import-not-saved.csv', toCsv([...file.headers, 'Reason'], bad.map((r) => [...file.headers.map((_, i) => file.rows[r.row - 1][i] ?? ''), r.reason])));
    $('[data-failed]', el)?.addEventListener('click', failed);
  };

  on(el, 'click', '[data-sample]', (e, b) => run(b, async () => {
    const r = await fetch('assets/sample/sample-import.csv');
    if (!r.ok) throw new Error('The sample file could not be loaded.');
    useText(await r.text(), 'sample-import.csv');
  }));
  on(el, 'click', '[data-template]', () => downloadCsv('pgd-gb-import-template.csv', toCsv(TARGETS.map((f) => f.label), [])));
  on(el, 'click', '[data-restart]', chooseStep);
  on(el, 'click', '[data-remap]', mapStep);
  on(el, 'click', '[data-check]', (e, b) => run(b, async () => { mapping = $$('[data-col]', el).map((s) => s.value); only = ''; await recheck(); }));
  on(el, 'click', '[data-only]', (e, b) => { only = b.dataset.only; checkStep(); });
  on(el, 'change', '[data-row]', (e, i) => { file.rows[i.dataset.row - 1][i.dataset.colno] = i.value; run(null, recheck); });
  on(el, 'change', '[data-accept]', (e, c) => { accepted[c.checked ? 'add' : 'delete'](Number(c.dataset.accept)); checkStep(); });
  on(el, 'click', '[data-commit]', (e, b) => run(b, async () => { const r = await api.admin.commitImport(file.rows, mapping, [...accepted]); resultStep(r); toast('Import finished.'); }));
  chooseStep();
}
