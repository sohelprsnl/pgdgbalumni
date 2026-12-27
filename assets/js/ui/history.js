/** Work history and education: the display and the repeatable form blocks. */
import { $, $$, html, on, render } from '../core/html.js';
import { LEVELS, RESULT_CHOICES, RESULT_RANGE, RESULT_TYPES, clearName, groupsFor, isSchool, levelOf, likelyResult, roleFor, subjectsFor } from '../core/choices.js';
import { EMPLOYMENT_TYPES } from '../core/fields.js';
import { boardText, fmtDuration, jobMonths, jobPeriod, parseMonth, resultText, totalMonths } from '../core/history.js';
import { addableOptions, listSelect, options } from './components.js';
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

export const educationItem = (e) => {
  const place = [e.institute, boardText(e)].filter(Boolean).join(', ');
  return html`<li class="entry"><span class="entry-icon">${icon('layers')}</span><div><strong>${e.degree}${e.subject ? ` in ${e.subject}` : ''}${e.group ? `, ${e.group}` : ''}</strong>${place ? html`<span class="block">${place}</span>` : ''}${e.subjects?.length ? html`<span class="small block">${e.subjects.join(', ')}</span>` : ''}${e.result ? html`<span class="block">${resultText(e)}</span>` : ''}${e.year ? html`<span class="muted small block">Passed ${e.year}</span>` : ''}</div></li>`;
};

/* ---------- form ---------- */

const field = (id, label, control, wide = '', hint = '') => html`<div class="field ${wide}"><label for="${id}">${label}</label>${control}${hint ? html`<p class="hint">${hint}</p>` : ''}</div>`;
const input = (name, label, value, attrs = '', hint = '') => field(name, label, html`<input id="${name}" name="${name}" value="${value ?? ''}" ${attrs}>`, '', hint);
const month = (base, label, value) => {
  const [y, m] = (value || '-').split('-');
  return html`<fieldset class="field month"><legend>${label}</legend><div><select name="${base}Month" aria-label="${label}, month">${options(MONTHS, m, 'Month')}</select><select name="${base}Year" aria-label="${label}, year">${options(YEARS, y, 'Year')}</select></div></fieldset>`;
};

const jobBlock = (j, i, lists) => html`<div class="entry-form" data-entry="${i}">
  <div class="split"><strong>${j.company || `Job ${i + 1}`}</strong><button type="button" class="btn btn-sm btn-danger-text" data-remove="${i}">${icon('trash')} Remove</button></div>
  <div class="form-grid">
    ${input(`jobs.${i}.company`, 'Company name', j.company, html`maxlength="100" data-suggest="company" autocomplete="off"`)}
    ${input(`jobs.${i}.designation`, 'Designation', j.designation, html`maxlength="100" data-suggest="designation" autocomplete="off"`, 'Your exact title, as on your card. Example: Senior Merchandiser')}
    ${input(`jobs.${i}.position`, 'Position or role', j.position, html`maxlength="100" data-suggest="position" data-open autocomplete="off"`, 'The kind of work you do. Example: Merchandiser')}
    ${field(`jobs.${i}.industry`, 'Industry', listSelect('industry', 'Industry', j.industry, lists, html`id="jobs.${i}.industry" name="jobs.${i}.industry"`), '', 'Choose it first to see its departments on top.')}
    ${input(`jobs.${i}.department`, 'Department', j.department, html`maxlength="100" data-suggest="department" data-open autocomplete="off"`)}
    ${field(`jobs.${i}.employmentType`, 'Employment type', html`<select id="jobs.${i}.employmentType" name="jobs.${i}.employmentType">${options(EMPLOYMENT_TYPES, j.employmentType, 'Not specified')}</select>`)}
    <label class="check field-wide"><input type="checkbox" name="jobs.${i}.current" value="1" ${j.current ? html`checked` : ''}><span>I work here now</span></label>
    ${month(`jobs.${i}.start`, 'Joining date', j.start)}
    ${j.current ? html`<div class="field month"><span class="legend">End date</span><span class="present">Present</span></div>` : month(`jobs.${i}.end`, 'End date', j.end)}
  </div></div>`;

/** All parts are always in the form. arrange() below shows the ones that fit the degree. */
const educationBlock = (e, i, lists) => html`<div class="entry-form" data-entry="${i}">
  <div class="split"><strong>${e.degree || `Degree ${i + 1}`}</strong><button type="button" class="btn btn-sm btn-danger-text" data-remove="${i}">${icon('trash')} Remove</button></div>
  <div class="form-grid">
    ${input(`education.${i}.degree`, 'Degree or exam', e.degree, html`maxlength="100" data-suggest="degree" data-open autocomplete="off" placeholder="SSC, BSc, MSc or other"`)}
    ${field(`education.${i}.level`, 'Level', html`<select id="education.${i}.level" name="education.${i}.level">${options(LEVELS, e.level, 'Not specified')}</select>`)}
    <div data-part="group">${field(`education.${i}.group`, 'Group', listSelect('group', 'Group', e.group, lists, html`id="education.${i}.group" name="education.${i}.group"`))}</div>
    <div data-part="subject">${input(`education.${i}.subject`, 'Subject', e.subject, html`maxlength="100" data-suggest="subject" data-open autocomplete="off"`)}</div>
    <div data-part="board">${field(`education.${i}.board`, 'Education board', listSelect('board', 'Education board', e.board, lists, html`id="education.${i}.board" name="education.${i}.board"`))}</div>
    ${input(`education.${i}.institute`, 'Institute', e.institute, html`maxlength="150" data-suggest="institute" autocomplete="off"`)}
    ${input(`education.${i}.year`, 'Passing year', e.year, html`inputmode="numeric" maxlength="4"`)}
    ${field(`education.${i}.resultType`, 'Kind of result', html`<select id="education.${i}.resultType" name="education.${i}.resultType">${options(RESULT_TYPES, e.resultType, 'Not specified')}</select><div data-likely></div>`)}
    <div data-part="result" data-value="${e.result ?? ''}"></div>
    <div data-part="scale">${input(`education.${i}.scale`, 'Highest possible CGPA', e.scale, html`inputmode="decimal" maxlength="5" placeholder="5 or 10"`)}</div>
    <fieldset class="field field-wide levels" data-part="subjects" data-value="${JSON.stringify(e.subjects || [])}"><legend>Subjects (optional)</legend><div class="ticks"></div>
      <div class="field"><label for="education.${i}.moreSubjects">Other subjects</label><input id="education.${i}.moreSubjects" name="education.${i}.moreSubjects" maxlength="300" autocomplete="off" placeholder="Separate them with commas"></div></fieldset>
  </div></div>`;

const RESULT_LABEL = { gpa5: 'GPA', cgpa4: 'CGPA', cgpa: 'CGPA', division: 'Division', class: 'Class', percent: 'Percentage', other: 'Result' };
const RESULT_HINT = { other: 'For example your grades, Pass, Appeared or Result pending', ...Object.fromEntries(Object.entries(RESULT_RANGE).map(([k, [a, b]]) => [k, `From ${a} to ${b}`])) };

/** Shows the parts of one degree that fit it, and builds its menus. A part that holds a value never disappears. */
function arrange(form, block) {
  const base = `education.${block.dataset.entry}.`, get = (k) => form.elements[base + k], part = (k) => $(`[data-part="${k}"]`, block);
  const degree = get('degree').value, level = get('level').value, school = isSchool(level), group = get('group'), groups = groupsFor(level, degree);
  const show = (k, fits, holds) => { part(k).hidden = !fits && !holds; };

  const now = group.value, choices = [...new Set([...groups, now])].filter(Boolean);
  render(group, addableOptions(choices, now, 'Not specified'));
  show('group', groups.length, now);
  show('board', school, get('board').value);
  show('subject', !school, get('subject').value);
  const institute = get('institute');
  institute.labels[0].textContent = school ? 'School or college' : 'University or institute';
  institute.toggleAttribute('data-open', !school);

  const box = part('subjects'), ticked = box.dataset.value ? JSON.parse(box.dataset.value) : $$('.ticks input:checked', box).map((x) => x.value);
  box.dataset.value = '';
  const list = [...new Set([...subjectsFor(degree, now), ...ticked])];
  render($('.ticks', box), list.map((s, n) => html`<label class="check"><input type="checkbox" name="${base}subjects_${n}" value="${s}" ${ticked.includes(s) ? html`checked` : ''}><span>${s}</span></label>`));
  show('subjects', school, ticked.length || get('moreSubjects').value);

  const type = get('resultType').value, holder = part('result');
  if (holder.dataset.type !== type) {
    const old = get('result') ? get('result').value : holder.dataset.value, name = `${base}result`, picks = RESULT_CHOICES[type];
    holder.dataset.type = type;
    render(holder, !type ? '' : picks ? field(name, RESULT_LABEL[type], html`<select id="${name}" name="${name}">${options(picks, old, 'Not specified')}</select>`)
      : input(name, RESULT_LABEL[type], RESULT_CHOICES.division.includes(old) || RESULT_CHOICES.class.includes(old) ? '' : old, type === 'other' ? html`maxlength="60"` : html`inputmode="decimal" maxlength="6"`, RESULT_HINT[type]));
    if (!type) holder.dataset.value = '';
  }
  holder.hidden = !type;
  show('scale', type === 'cgpa', false);
  const likely = !type && likelyResult({ level, degree, year: get('year').value }), label = RESULT_TYPES.find(([k]) => k === likely)?.[1];
  render($('[data-likely]', block), label ? html`<button type="button" class="btn btn-sm" data-use-type="${likely}">Use ${label}</button>` : '');
}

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
  out.education = out.education.map(({ moreSubjects = '', ...e }) => {
    const ticks = Object.keys(e).filter((k) => k.startsWith('subjects_')), subjects = [...ticks.map((k) => e[k]), ...moreSubjects.split(',').map((s) => s.trim()).filter(Boolean)];
    ticks.forEach((k) => delete e[k]);
    return { ...e, subjects };
  });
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
    if (kind === 'jobs') total(); else $$('[data-entry]', $('[data-history="education"]', form)).forEach((b) => arrange(form, b));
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
  // After a job title: propose the role that goes with it. The person decides.
  form.addEventListener('focusout', (e) => {
    if (!/^jobs\.\d+\.designation$/.test(e.target.name || '')) return;
    const role = form.elements[e.target.name.replace('designation', 'position')], name = roleFor(e.target.value), hit = name && clearName('position', lists.shared.position, lists.aliases?.position, name);
    $('.suggest-note', role.closest('.field'))?.remove();
    if (!hit || role.value.trim()) return;
    const p = Object.assign(document.createElement('p'), { className: 'hint suggest-note' });
    render(p, html`<button type="button" class="btn btn-sm" data-use-name="${hit}">Use ${hit}</button>`);
    role.after(p);
  });

  const blockOf = (el) => el.closest('[data-history="education"] [data-entry]');
  form.addEventListener('input', (e) => {
    const el = e.target, block = el.name && blockOf(el);
    if (!block || !/\.(degree|year)$/.test(el.name)) return;
    const level = el.name.endsWith('degree') && levelOf(clearName('degree', lists.shared.degree, lists.aliases?.degree, el.value) || el.value);
    if (level) form.elements[el.name.replace('degree', 'level')].value = level;
    arrange(form, block);
  });
  on(form, 'change', '[data-history="education"] select', (e, el) => { if (/\.(level|group|resultType)$/.test(el.name)) arrange(form, blockOf(el)); });
  on(form, 'click', '[data-use-type]', (e, b) => {
    const block = blockOf(b), base = `education.${block.dataset.entry}.`;
    form.elements[`${base}resultType`].value = b.dataset.useType;
    arrange(form, block);
    changed();
    form.elements[`${base}result`].focus();
  });
  draw('jobs');
  draw('education');
}
