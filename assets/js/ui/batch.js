/** What a batch fills in by itself: its session, its dates, and the program until the person chooses one. */
import { FIELD } from '../core/fields.js';
import { BATCH_HELP, batchName, findBatch, fmtDate, inBatch } from '../core/format.js';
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

/** A batch that can be typed, with the existing ones as suggestions. New people can come from a batch that is not in the list yet. */
export const batchInput = (numbers, value = '') => html`<div class="field"><label for="batchNumber">Batch number</label><input id="batchNumber" name="batchNumber" list="batch-list" value="${value && batchName(value)}" maxlength="40" placeholder="Such as 16" autocomplete="off" required>
  <datalist id="batch-list">${numbers.map((n) => html`<option value="${batchName(n)}"></option>`)}</datalist></div>`;

/** For batch 1 when the list has it only as section 1, section 2 and so on. */
export const sectionNote = (found) => (found.sections.length ? html`<p>Batch ${found.number} is in the list in sections: ${found.sections.map(batchName).join('; ')}. Choose the section if you know it.</p>` : '');

/** Calls show(found, typed, done) at every change. `done`: the person has left the field, and its text is written like in the list. */
export function watchBatch(input, numbers, show) {
  const run = (done) => {
    const typed = input.value.trim(), found = findBatch(numbers, typed);
    if (done && found && input.list) input.value = batchName(found.number);
    if (done && found) { // the message of an earlier try no longer fits
      input.closest('.field')?.querySelector('.field-error')?.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    show(found, typed, done);
  };
  input.addEventListener('input', () => run(false));
  input.addEventListener('change', () => run(true));
  run(true);
}

/** Keeps the panel and the Program menu in step with the batch. */
export function linkBatch(form, batches, otherwise) {
  watchBatch(form.elements.batchNumber, batches.map((b) => b.number), (found, typed, done) => {
    const b = found?.known ? batches.find((x) => x.number === found.number) : null;
    programDefault(form, b, otherwise);
    render($('[data-batch-facts]', form), b ? html`<dl class="facts">${SHOWN.map((f) => html`<div><dt>${FIELD[f].label}</dt><dd>${text(b, f)}</dd></div>`)}</dl><p class="hint">Filled in from ${inBatch(b.number)}. An administrator sets this once for the whole batch.</p>`
      : !typed || !done ? html`<p class="hint">The session and dates are filled in when a batch is chosen.</p>`
        : found ? html`<p><span class="tag tag-blue">New batch</span> ${batchName(found.number)} is not in the list yet. You can register with it. An administrator checks it with your ID card and then adds it.</p>${sectionNote(found)}`
          : html`<p>${BATCH_HELP}.</p>`);
  });
}
