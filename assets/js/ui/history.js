/** Work history and education: the display and the repeatable form blocks. */
import { $, html, on, render } from '../core/html.js';
import { EMPLOYMENT_TYPES } from '../core/fields.js';
import { fmtDuration, jobMonths, jobPeriod, parseMonth, totalMonths } from '../core/history.js';
import { listSelect, options } from './components.js';
import { icon } from './icons.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => [String(i + 1).padStart(2, '0'), m]);
const YEARS = Array.from({ length: new Date().getFullYear() - 1959 }, (_, i) => String(new Date().getFullYear() - i));


/* ---------- display ---------- */

/** Shows only the parts that are present, because the rest may be hidden from this viewer. */
export function jobItem(j) {
  const months = jobMonths(j);
  const title = j.designation || j.position || j.company;
  const under = [title !== j.company && j.company, j.employmentType].filter(Boolean).join(', ');
  const role = [title !== j.position && j.position, j.department].filter(Boolean).join(', ');
  const period = [jobPeriod(j), months ? fmtDuration(months) : ''].filter(Boolean).join(', ');
  return html`<li class="entry"><span class="entry-icon">${icon('building')}</span><div><strong>${title}</strong>${under ? html`<span class="block">${under}</span>` : ''}${role ? html`<span class="block">${role}</span>` : ''}${period ? html`<span class="muted small block">${period}</span>` : ''}</div></li>`;
}

export const educationItem = (e) => html`<li class="entry"><span class="entry-icon">${icon('layers')}</span><div><strong>${e.degree}${e.subject ? ` in ${e.subject}` : ''}</strong><span class="block">${e.institute}</span>${e.year ? html`<span class="muted small block">Passed ${e.year}</span>` : ''}</div></li>`;

/* ---------- form ---------- */

const field = (id, label, control, wide = '') => html`<div class="field ${wide}"><label for="${id}">${label}</label>${control}</div>`;
const input = (name, label, value, attrs = '') => field(name, label, html`<input id="${name}" name="${name}" value="${value ?? ''}" ${attrs}>`);
const month = (base, label, value) => {
  const [y, m] = (value || '-').split('-');
  return html`<fieldset class="field month"><legend>${label}</legend><div><select name="${base}Month" aria-label="${label}, month">${options(MONTHS, m, 'Month')}</select><select name="${base}Year" aria-label="${label}, year">${options(YEARS, y, 'Year')}</select></div></fieldset>`;
};

const jobBlock = (j, i, lists) => html`<div class="entry-form" data-entry="${i}">
  <div class="split"><strong>${j.company || `Job ${i + 1}`}</strong><button type="button" class="btn btn-sm btn-danger-text" data-remove="${i}">${icon('trash')} Remove</button></div>
  <div class="form-grid">
    ${input(`jobs.${i}.company`, 'Company name', j.company, html`maxlength="100" data-suggest="company" autocomplete="off"`)}
    ${input(`jobs.${i}.designation`, 'Designation', j.designation, html`maxlength="100" data-suggest="designation" autocomplete="off"`)}
    ${input(`jobs.${i}.position`, 'Position or role', j.position, html`maxlength="100" data-suggest="position" autocomplete="off"`)}
    ${input(`jobs.${i}.department`, 'Department', j.department, html`maxlength="80" data-suggest="department" autocomplete="off"`)}
    ${field(`jobs.${i}.employmentType`, 'Employment type', html`<select id="jobs.${i}.employmentType" name="jobs.${i}.employmentType">${options(EMPLOYMENT_TYPES, j.employmentType, 'Not specified')}</select>`)}
    ${field(`jobs.${i}.industry`, 'Industry', listSelect('industry', 'Industry', j.industry, lists, html`id="jobs.${i}.industry" name="jobs.${i}.industry"`))}
    <label class="check field-wide"><input type="checkbox" name="jobs.${i}.current" value="1" ${j.current ? html`checked` : ''}><span>I work here now</span></label>
    ${month(`jobs.${i}.start`, 'Joining date', j.start)}
    ${j.current ? html`<div class="field month"><span class="legend">End date</span><span class="present">Present</span></div>` : month(`jobs.${i}.end`, 'End date', j.end)}
  </div></div>`;

const educationBlock = (e, i) => html`<div class="entry-form" data-entry="${i}">
  <div class="split"><strong>${e.degree || `Degree ${i + 1}`}</strong><button type="button" class="btn btn-sm btn-danger-text" data-remove="${i}">${icon('trash')} Remove</button></div>
  <div class="form-grid">
    ${input(`education.${i}.degree`, 'Degree', e.degree, html`maxlength="80" data-suggest="degree" autocomplete="off" placeholder="BSc, MSc or other"`)}
    ${input(`education.${i}.subject`, 'Subject (optional)', e.subject, html`maxlength="100" data-suggest="subject" autocomplete="off"`)}
    ${input(`education.${i}.institute`, 'Institute', e.institute, html`maxlength="150" data-suggest="institute" autocomplete="off"`)}
    ${input(`education.${i}.year`, 'Passing year', e.year, html`inputmode="numeric" maxlength="4"`)}
  </div></div>`;

const KINDS = {
  jobs: { block: jobBlock, add: 'Add a job', none: 'No jobs added yet.', fresh: (items) => ({ current: !items.some((j) => j.current) }) },
  education: { block: educationBlock, add: 'Add a degree', none: 'No degrees added yet.', fresh: () => ({}) },
};

/** Turns form values such as "jobs.0.company" back into lists, and joins month and year. */
export function collect(values) {
  const out = { jobs: [], education: [] };
  for (const [name, v] of Object.entries(values)) {
    const m = /^(jobs|education)\.(\d+)\.(\w+)$/.exec(name);
    if (m) (out[m[1]][m[2]] ||= {})[m[3]] = v;
    else out[name] = v;
  }
  const join = (y, m) => (y || m ? `${y || 'x'}-${m || 'x'}` : ''); // half a date is reported by the check
  out.jobs = out.jobs.map((j) => ({ ...j, current: !!j.current, start: join(j.startYear, j.startMonth), end: join(j.endYear, j.endMonth) }));
  if ('hasNoExperience' in out) out.statedYears = 0;
  delete out.hasNoExperience;
  return out;
}

export const historyPlaceholder = (kind) => html`<div data-history="${kind}"></div>`;

/** Fills the placeholders of a form and keeps the total experience up to date. */
export function mountHistory(form, member, lists) {
  const items = { jobs: [...(member.jobs || [])], education: [...(member.education || [])] };
  const read = () => collect(Object.fromEntries(new FormData(form)));
  const total = () => {
    const el = $('[data-total]', form);
    if (!el) return;
    const jobs = read().jobs.map((j) => ({ ...j, start: parseMonth(j.start) || '', end: parseMonth(j.end) || '' }));
    const months = totalMonths(jobs), open = jobs.filter((j) => !jobMonths(j)).length;
    render(el, html`<strong>Total experience: ${months ? fmtDuration(months) : jobs.length && member.statedYears ? `${member.statedYears} years, from the imported record` : 'not calculated yet'}</strong>
      <span class="small muted block">${open ? 'Add the months of every job to count it.' : 'Calculated from your dates. Jobs at the same time count once.'}</span>`);
  };
  const draw = (kind) => {
    const k = KINDS[kind], list = items[kind];
    render($(`[data-history="${kind}"]`, form), html`${kind === 'jobs' ? (list.length ? html`<div class="total" data-total></div>` : html`<label class="check"><input type="checkbox" name="hasNoExperience" value="1" ${member.statedYears === 0 ? html`checked` : ''}><span>I have no work experience yet</span></label>`) : ''}
      ${list.length ? list.map((x, i) => k.block(x, i, lists)) : html`<p class="muted">${k.none}</p>`}
      <button type="button" class="btn" data-add="${kind}">${icon('plus')} ${k.add}</button>`);
    if (kind === 'jobs') total();
  };
  const sync = (kind) => { items[kind] = read()[kind].map((x) => ({ ...x, ...(kind === 'jobs' ? { start: x.start.replace(/x/g, ''), end: x.end.replace(/x/g, '') } : {}) })); };
  const changed = () => form.dispatchEvent(new Event('input'));

  on(form, 'click', '[data-add]', (e, b) => {
    const kind = b.dataset.add;
    sync(kind);
    items[kind].push(KINDS[kind].fresh(items[kind]));
    draw(kind);
    changed();
    form.elements[`${kind}.${items[kind].length - 1}.${kind === 'jobs' ? 'company' : 'degree'}`].focus();
  });
  on(form, 'click', '[data-remove]', (e, b) => {
    const { history: kind } = b.closest('[data-history]').dataset;
    sync(kind);
    items[kind].splice(Number(b.dataset.remove), 1);
    draw(kind);
    changed();
    $(`[data-add="${kind}"]`, form).focus();
  });
  on(form, 'change', '[name^="jobs."]', (e, el) => {
    if (el.name.endsWith('.current')) { sync('jobs'); draw('jobs'); form.elements[el.name].focus(); } else total();
  });
  draw('jobs');
  draw('education');
}
