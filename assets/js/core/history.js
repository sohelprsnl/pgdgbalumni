/**
 * Work history and education. Pure functions.
 *
 * `member.jobs` is the only source for everything about work. Current company,
 * designation, joining month, previous company and total experience are worked
 * out from it by applyHistory(), so they can never disagree with the list.
 * Months are text such as "2021-07".
 */
import { LEVELS, RESULT_CHOICES, RESULT_RANGE, RESULT_TYPES, levelOf } from './choices.js';
import { EMPLOYMENT_TYPES, RESULT_FIELDS } from './fields.js';

const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const toIndex = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
const fromIndex = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
export const addMonths = (m, n) => fromIndex(toIndex(m) + n);
export const fmtMonth = (m) => (m ? `${SHORT[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : '');

/** Reads "2021-07", "2021-07-15", "15/07/2021", "07/2021" and "Jul 2021". Returns "YYYY-MM", '' or null when invalid. */
export function parseMonth(v) {
  const s = text(v);
  if (!s) return '';
  let y, m, hit;
  if ((hit = /^(\d{4})[-/.](\d{1,2})([-/.]\d{1,2})?$/.exec(s))) [, y, m] = hit;
  else if ((hit = /^(?:\d{1,2}[-/.])?(\d{1,2})[-/.](\d{4})$/.exec(s))) [, m, y] = hit;
  else if ((hit = /^([a-z]{3})[a-z]*\.?[ ,-]+(\d{4})$/i.exec(s))) { m = SHORT.findIndex((x) => x.toLowerCase() === hit[1].toLowerCase()) + 1; y = hit[2]; }
  else return null;
  return m >= 1 && m <= 12 && y >= 1950 && y <= 2100 ? `${y}-${String(m).padStart(2, '0')}` : null;
}

export function fmtDuration(months) {
  const y = Math.floor(months / 12), m = months % 12;
  return [y && `${y} ${y === 1 ? 'year' : 'years'}`, m && `${m} ${m === 1 ? 'month' : 'months'}`].filter(Boolean).join(' ') || 'Less than a month';
}

/** First and last month both count, so January to March is 3 months. */
const span = (job, now) => {
  const end = job.current ? now : job.end;
  return job.start && end && end >= job.start ? [toIndex(job.start), toIndex(end)] : null;
};
export const jobMonths = (job, now = thisMonth()) => { const s = span(job, now); return s ? s[1] - s[0] + 1 : 0; };

/** Total months at work. A month with two jobs counts once, and gaps do not count. */
export function totalMonths(jobs, now = thisMonth()) {
  let total = 0, last = -1;
  for (const [a, b] of jobs.map((j) => span(j, now)).filter(Boolean).sort((x, y) => x[0] - y[0])) {
    const from = Math.max(a, last + 1);
    if (b >= from) total += b - from + 1;
    last = Math.max(last, b);
  }
  return total;
}

/** Current jobs first, then the most recent. Jobs without months go last in their group. */
export const sortJobs = (jobs) => [...jobs].sort((a, b) =>
  Number(b.current) - Number(a.current) || (b.end || '').localeCompare(a.end || '') || (b.start || '').localeCompare(a.start || ''));

/** Fills in every value that follows from the list of jobs, and the birth year when there is a date of birth. */
export function applyHistory(m) {
  if (m.dob) m.birthYear = Number(m.dob.slice(0, 4));
  m.jobs = sortJobs(m.jobs || []);
  m.education ||= [];
  const main = m.jobs[0]?.current ? m.jobs[0] : null;
  const past = m.jobs.find((j) => !j.current);
  for (const f of ['company', 'designation', 'position', 'department', 'industry', 'employmentType']) m[f] = main?.[f] || '';
  m.joiningDate = main?.start || '';
  m.previousCompany = past?.company || '';
  m.previousDesignation = past?.designation || '';
  m.moreJobs = m.jobs.filter((j) => j !== main);
  const months = totalMonths(m.jobs);
  const stated = m.statedYears ?? '';
  // An imported total stays in use only while some job still has no months.
  const complete = m.jobs.length > 0 && m.jobs.every((j) => span(j, thisMonth()));
  const counted = Math.round((months / 12) * 100) / 100;
  if (complete) m.experienceYears = counted;
  else if (stated !== '') m.experienceYears = Math.max(Number(stated), counted);
  else m.experienceYears = months ? counted : '';
  return m;
}

/** Builds jobs from the single columns of a spreadsheet. */
export function jobsFromColumns(v) {
  const jobs = [];
  if (v.company || v.designation) {
    jobs.push({ company: v.company || '', designation: v.designation || '', position: v.position || '', department: v.department || '', industry: v.industry || '', employmentType: v.employmentType || '', start: v.joiningDate || '', end: '', current: true });
  }
  if (v.previousCompany || v.previousDesignation) {
    jobs.push({ company: v.previousCompany || '', designation: v.previousDesignation || '', position: '', department: '', industry: '', employmentType: '', start: '', end: '', current: false });
  }
  return jobs;
}

/* ---------- checking input ---------- */

const MAX = 30;

/** Returns { value, errors }, with error keys that match the names of the form controls. */
export function checkJobs(list) {
  const value = [], errors = {}, now = thisMonth();
  (Array.isArray(list) ? list : []).slice(0, MAX).forEach((raw, i) => {
    const bad = (f, msg) => { errors[`jobs.${i}.${f}`] = msg; };
    const j = { company: text(raw.company).slice(0, 200), designation: text(raw.designation).slice(0, 200), position: text(raw.position).slice(0, 100), department: text(raw.department).slice(0, 100), industry: text(raw.industry), employmentType: text(raw.employmentType), current: !!raw.current };
    if (!Object.values(j).some((x) => x && x !== true) && !raw.start && !raw.end) return; // an untouched empty block
    j.start = parseMonth(raw.start);
    j.end = j.current ? '' : parseMonth(raw.end);
    // A record from a spreadsheet can hold a job title only. It stays valid until somebody adds months.
    if (!j.company && (raw.start || !j.designation)) bad('company', 'Enter the company name');
    if (j.employmentType && !EMPLOYMENT_TYPES.includes(j.employmentType)) bad('employmentType', 'Choose from the list');
    if (j.start === null) bad('startYear', 'Choose both month and year');
    else if (j.start > now) bad('startYear', 'This is in the future');
    if (j.end === null) bad('endYear', 'Choose both month and year');
    else if (j.end > now) bad('endYear', 'This is in the future');
    else if (j.end && !j.start) bad('startYear', 'Choose the start as well');
    else if (j.end && j.end < j.start) bad('endYear', 'This is before the start');
    else if (!j.current && j.start && !j.end) bad('endYear', 'Choose the end, or tick “I work here now”');
    value.push(j);
  });
  return { value: sortJobs(value), errors };
}

/** Returns { resultType, result, scale } and, when something is wrong, { bad: field, message }. A kind of result without a result is left out. */
function checkResult(raw) {
  const none = { resultType: '', result: '', scale: '' }, type = text(raw.resultType), typed = text(raw.result).slice(0, 60), n = Number(typed.replace(',', '.'));
  if (!typed) return none;
  if (!RESULT_TYPES.some(([k]) => k === type)) return { ...none, bad: 'resultType', message: 'Choose the kind of result' };
  const out = { resultType: type, result: typed, scale: '' };
  if (RESULT_CHOICES[type]) {
    const hit = RESULT_CHOICES[type].find((x) => x.toLowerCase() === typed.toLowerCase());
    return hit ? { ...out, result: hit } : { ...out, bad: 'result', message: 'Choose from the list' };
  }
  if (type === 'other') return out;
  let [min, max] = RESULT_RANGE[type] || [0, 0];
  if (type === 'cgpa') {
    max = Number(text(raw.scale).replace(',', '.'));
    if (!(max >= 1 && max <= 100)) return { ...out, bad: 'scale', message: 'Enter the scale, for example 5 or 10' };
    out.scale = max;
  }
  if (!Number.isFinite(n) || n < min || n > max) return { ...out, bad: 'result', message: `Enter a number from ${min} to ${max}` };
  return { ...out, result: type === 'percent' ? String(Math.round(n * 100) / 100) : n.toFixed(2) };
}

const names = (v) => [...new Set((Array.isArray(v) ? v : []).map((s) => text(s).slice(0, 100)).filter(Boolean))].slice(0, 20);

export function checkEducation(list) {
  const value = [], errors = {}, latest = new Date().getFullYear() + 6;
  (Array.isArray(list) ? list : []).slice(0, MAX).forEach((raw, i) => {
    const { bad, message, ...result } = checkResult(raw);
    const e = { degree: text(raw.degree).slice(0, 100), group: text(raw.group).slice(0, 100), subject: text(raw.subject).slice(0, 100), subjects: names(raw.subjects), institute: text(raw.institute).slice(0, 150), board: text(raw.board).slice(0, 100), year: text(raw.year), ...result };
    if (bad) errors[`education.${i}.${bad}`] = message;
    else if (!Object.values(e).some((v) => (Array.isArray(v) ? v.length : v))) return;
    e.level = LEVELS.includes(raw.level) ? raw.level : levelOf(e.degree);
    if (!e.degree) errors[`education.${i}.degree`] = 'Enter the degree';
    if (e.year && !(/^\d{4}$/.test(e.year) && e.year >= 1950 && e.year <= latest)) errors[`education.${i}.year`] = 'Enter a year such as 2018';
    e.year = e.year ? Number(e.year) : '';
    value.push(e);
  });
  return { value: value.sort((a, b) => (b.year || 0) - (a.year || 0)), errors };
}

/* ---------- one-line texts, for exports ---------- */

export const jobPeriod = (j) => (j.start ? `${fmtMonth(j.start)} to ${j.current ? 'present' : fmtMonth(j.end)}` : j.current ? 'Present' : '');
export const jobText = (j) => [j.designation, j.position, j.department, j.company, j.employmentType, jobPeriod(j)].filter(Boolean).join(', ');
export const boardText = (e) => (e.board ? (/^(other|cambridge|pearson|.*university)/i.test(e.board) ? e.board : `${e.board} board`) : '');
/** "GPA 4.50 out of 5" and the like. */
export function resultText(e) {
  if (!e.result) return '';
  return { gpa5: `GPA ${e.result} out of 5`, cgpa4: `CGPA ${e.result} out of 4`, cgpa: `CGPA ${e.result} out of ${e.scale}`, percent: `${e.result}%` }[e.resultType] || String(e.result);
}
/** Never holds the result, because this text also goes to other members. */
export const educationText = (e) => [e.degree, e.group, e.subject, (e.subjects || []).join(' + '), e.institute, boardText(e), e.year].filter(Boolean).join(', ');
/** With the result, for the export of the Main Admin. */
export const educationFull = (e) => [educationText(e), resultText(e)].filter(Boolean).join(', ');
export const withoutResults = (list) => list.map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !RESULT_FIELDS.includes(k))));
