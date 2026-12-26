/** What a batch fills in by itself: its session, its dates, and the program until the person chooses one. */
import { FIELD } from '../core/fields.js';
import { fmtDate, inBatch } from '../core/format.js';
import { $, html, render } from '../core/html.js';

const SHOWN = ['session', 'startDate', 'completionDate', 'closingDate'];
const text = (b, f) => (f.endsWith('Date') ? fmtDate(b[f]) : b[f]) || 'Not set yet';

export const batchPanel = () => html`<div class="batch-facts field-wide" data-batch-facts aria-live="polite"></div>`;

/**
 * The menu shows only the programs. The one of the batch is the default: its choice has an empty value,
 * so the record keeps following the batch, and it takes the place of the choice with the same name.
 */
export function programDefault(form, batch, otherwise = 'Not specified') {
  const menu = form.elements.program, own = menu.value, empty = menu.querySelector('option[value=""]');
  const names = menu.programs ||= [...menu.options].filter((o) => o.value).map((o) => o.value);
  empty.textContent = batch?.program || otherwise;
  const list = names.map((n) => (n === batch?.program ? empty : new Option(n, n)));
  menu.replaceChildren(...(list.includes(empty) ? list : [empty, ...list]));
  menu.value = own === batch?.program ? '' : own;
}

/** Keeps the panel and the Program menu in step with the chosen batch. */
export function linkBatch(form, batches, otherwise) {
  const show = () => {
    const b = batches.find((x) => String(x.number) === form.elements.batchNumber.value);
    programDefault(form, b, otherwise);
    render($('[data-batch-facts]', form), b ? html`<dl class="facts">${SHOWN.map((f) => html`<div><dt>${FIELD[f].label}</dt><dd>${text(b, f)}</dd></div>`)}</dl><p class="hint">Filled in from ${inBatch(b.number)}. An administrator sets this once for the whole batch.</p>`
      : html`<p class="hint">The session and dates are filled in when a batch is chosen.</p>`);
  };
  form.elements.batchNumber.addEventListener('change', show);
  show();
}
