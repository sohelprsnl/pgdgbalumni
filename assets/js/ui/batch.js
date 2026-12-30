/** What a batch fills in by itself: its session, its dates, and the program until the person chooses one. */
import { FIELD } from '../core/fields.js';
import { BATCH_HELP, batchLabel, batchName, batchParts, findBatch, findClass, fmtDate, inBatch, programOf, tidySection } from '../core/format.js';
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

/** The message of an earlier try no longer fits. */
function clearError(input) {
  input.closest('.field')?.querySelector('.field-error')?.remove();
  input.removeAttribute('aria-invalid');
  input.removeAttribute('aria-describedby');
}

/** Calls show(found, typed, done) at every change. `done`: the person has left the field, and its text is written like in the list. */
export function watchBatch(input, numbers, show) {
  const run = (done) => {
    const typed = input.value.trim(), found = findBatch(numbers, typed);
    if (done && found && input.list) input.value = batchName(found.number);
    if (done && found) clearError(input);
    show(found, typed, done);
  };
  input.addEventListener('input', () => run(false));
  input.addEventListener('change', () => run(true));
  run(true);
}

const factsOf = (b) => html`<dl class="facts">${SHOWN.map((f) => html`<div><dt>${FIELD[f].label}</dt><dd>${text(b, f)}</dd></div>`)}</dl><p class="hint">Filled in from ${inBatch(b.number)}. An administrator sets this once for the whole batch.</p>`;
const NO_BATCH = html`<p class="hint">The session and dates are filled in when a batch is chosen.</p>`;
/** The program of a batch: what an administrator set, or what the number tells. */
export const batchProgram = (b) => b?.program || programOf(b?.number);

/** For a record that exists: the Program menu follows its batch, and SICIP has no section. */
export function linkProgram(form, batch) {
  const { program, section } = form.elements, field = section.closest('.field');
  const sync = () => { field.hidden = program.selectedOptions[0]?.textContent === 'SICIP'; };
  if (!program.linked) { program.linked = true; program.addEventListener('change', () => program.sync()); }
  program.sync = sync;
  programDefault(form, batch && { ...batch, program: batchProgram(batch) });
  sync();
}

/** The form of an administrator, with a menu of batches. Keeps the panel and the program in step. */
export function linkBatch(form, batches) {
  const menu = form.elements.batchNumber;
  const run = () => {
    const b = batches.find((x) => String(x.number) === menu.value);
    linkProgram(form, b);
    render($('[data-batch-facts]', form), b ? factsOf(b) : NO_BATCH);
  };
  menu.addEventListener('change', run);
  run();
}

/** Registration: program, then batch, then the section for SEIP. All three are typed or chosen by the person. */
export const classInputs = (programs) => html`<div class="field"><label for="program">Program</label><select id="program" name="program" required><option value="">Choose</option>${programs.map((p) => html`<option value="${p}">${p}</option>`)}</select><p class="hint">Batches with sections were SEIP. Batch 11 and later are SICIP.</p></div>
  ${batchInput([])}
  <div class="field" data-section hidden><label for="section">Section</label><input id="section" name="section" maxlength="20" placeholder="Such as 2" autocomplete="off"></div>`;

export function linkRegistration(form, batches) {
  const { program, batchNumber: batch, section } = form.elements, numbers = batches.map((b) => b.number);
  const note = (done) => {
    const typed = batch.value.trim(), found = findClass(numbers, typed, section.value, program.value), b = found?.known && batches.find((x) => x.number === found.number);
    render($('[data-batch-facts]', form), !typed || !done ? NO_BATCH : !found ? html`<p>${BATCH_HELP}.</p>` : b ? factsOf(b)
      : program.value !== 'SICIP' && found.sections.length && !section.value.trim() ? html`<p>${batchName(found.number)} had sections. ${program.value ? 'Write yours too.' : 'Choose the program, and then write your section.'}</p>`
        : html`<p><span class="tag tag-blue">New batch</span> ${batchLabel({ batchNumber: found.number, program: program.value, section: found.section })} is not in the list yet. You can register with it. An administrator checks it with your ID card and then adds it.</p>`);
  };
  const choose = () => {
    $('[data-section]', form).hidden = program.value !== 'SEIP';
    const fits = batches.filter((b) => !program.value || [program.value, ''].includes(batchProgram(b)));
    render($('#batch-list', form), html`${[...new Set(fits.map((b) => `Batch ${batchParts(b.number)?.batch ?? b.number}`))].map((n) => html`<option value="${n}"></option>`)}`);
  };
  program.addEventListener('change', () => { if (program.value) clearError(program); choose(); note(true); });
  batch.addEventListener('input', () => note(false));
  batch.addEventListener('change', () => {
    const found = findBatch(numbers, batch.value), p = program.value !== 'SICIP' && batchParts(found?.number);
    if (p) { section.value = p.section; clearError(section); } // "Batch 3, Section 2" typed in one field
    if (found) { batch.value = p ? `Batch ${p.batch}` : batchName(found.number); clearError(batch); }
    note(true);
  });
  section.addEventListener('input', () => { clearError(section); note(true); });
  section.addEventListener('change', () => { section.value = tidySection(section.value); });
  choose();
  note(true);
}
