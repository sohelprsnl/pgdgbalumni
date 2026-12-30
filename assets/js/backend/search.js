/**
 * Search, filters, sorting and career stage.
 * Input is always a list of projected views, so a hidden value cannot match,
 * be counted, or influence the order of results.
 */
import { batchKey, batchLabel, batchName, batchParts, classOf, tidySection, compareBatch, compareName, fold, lower } from '../core/format.js';
import { isFilled } from '../core/fields.js';
import { plainKey, titleHas } from '../core/names.js';

export const CAREER_STAGES = [
  'Fresh Graduates', 'Entry-Level Professionals', 'Mid-Level Professionals',
  'Senior Professionals', 'Business Owners', 'Entrepreneurs',
];

/** Stage comes only from what the member stated and the viewer may see. Otherwise null. */
export function careerStage(view, limits) {
  if (view.employmentType === 'Business Owner') return CAREER_STAGES[4];
  if (view.employmentType === 'Entrepreneur') return CAREER_STAGES[5];
  const y = view.experienceYears;
  if (!isFilled(y)) return null;
  if (y < limits.entryFrom) return CAREER_STAGES[0];
  if (y < limits.midFrom) return CAREER_STAGES[1];
  if (y < limits.seniorFrom) return CAREER_STAGES[2];
  return CAREER_STAGES[3];
}

const TEXT_FIELDS = ['fullName', 'company', 'designation', 'industry', 'city', 'country', 'skills', 'program', 'rollNumber', 'officeLocation', 'helpOffer', 'helpWanted'];

function haystack(v) {
  const parts = TEXT_FIELDS.map((f) => v[f]).flat().filter(isFilled);
  for (const e of [...(v.specialSkills || []), ...(v.projects || []), ...(v.certificates || [])]) parts.push(e.name, ...(e.skills || []));
  for (const j of v.moreJobs || []) parts.push(j.company, j.designation);
  for (const c of [v.company, ...(v.moreJobs || []).map((j) => j.company)]) if (c) parts.push(plainKey(c)); // "hameem" finds Ha-Meem Group
  if (isFilled(v.batchNumber)) parts.push(`batch ${v.batchNumber}`, batchName(v.batchNumber), batchLabel(v));
  return fold(parts.join(' \n '));
}

export function searchViews(views, filters = {}, limits) {
  let query = fold(filters.q);
  let list = views;

  // "batch 1" must not also match batch 10, so an explicit batch is taken out and compared exactly.
  // "batch 1" and "batch b1" find every section of batch 1, "batch 1 section 2" only that one.
  const batchMatch = /\bbatch\s*([a-z]*\d[a-z0-9]*)\b(?:,?\s*section\s*(\d+|[a-z])\b)?/.exec(query);
  if (batchMatch) {
    const code = batchKey(batchMatch[1]), section = tidySection(batchMatch[2]);
    list = list.filter((v) => {
      const p = batchParts(v.batchNumber);
      return (p ? [v.batchNumber, p.batch, `B${p.batch}`].includes(code) : v.batchNumber === code) && (!section || classOf(v).section === section);
    });
    query = lower(query.replace(batchMatch[0], ' '));
  }
  const words = query.split(' ').filter(Boolean);
  if (words.length) list = list.filter((v) => { const h = haystack(v); return words.every((w) => h.includes(w)); });

  const same = (a, b) => isFilled(a) && lower(a) === lower(b);
  if (filters.program) list = list.filter((v) => same(v.program, filters.program));
  if (filters.batch) list = list.filter((v) => v.batchNumber === batchKey(filters.batch));
  if (filters.company) list = list.filter((v) => same(v.company, filters.company));
  if (filters.designation) list = list.filter((v) => isFilled(v.designation) && titleHas(v.designation, filters.designation)); // Merchandiser also finds Senior Merchandiser
  if (filters.department) list = list.filter((v) => same(v.department, filters.department));
  if (filters.industry) list = list.filter((v) => same(v.industry, filters.industry));
  if (filters.location) list = list.filter((v) => same(v.city, filters.location) || same(v.country, filters.location));
  if (filters.level === 'fresher') list = list.filter((v) => isFilled(v.experienceYears) && v.experienceYears < limits.entryFrom);
  if (filters.level === 'experienced') list = list.filter((v) => isFilled(v.experienceYears) && v.experienceYears >= limits.entryFrom);
  if (filters.career) list = list.filter((v) => careerStage(v, limits) === filters.career);
  if (filters.completion) list = list.filter((v) => v.completionBand === filters.completion);

  return sortViews(list, filters.sort, words);
}

export function sortViews(list, sort = 'name', words = []) {
  const byName = (a, b) => compareName(a.fullName, b.fullName);
  const field = { company: 'company', batch: 'batchNumber', designation: 'designation' }[sort];
  const named = new Set(words.length ? list.filter((v) => { const n = fold(v.fullName); return words.every((w) => n.includes(w)); }) : []);
  const rank = (v) => (named.has(v) ? 0 : 1);
  return [...list].sort((a, b) => {
    if (!field) return rank(a) - rank(b) || byName(a, b);
    const fa = isFilled(a[field]), fb = isFilled(b[field]);
    if (!fa || !fb) return fb - fa || byName(a, b); // members without a visible value go last
    return (field === 'batchNumber' ? compareBatch(a[field], b[field]) : a[field].localeCompare(b[field], 'en')) || byName(a, b);
  });
}

/** Group views by one visible field. Spelling differences in case do not split a group. */
export function groupBy(views, field) {
  const groups = new Map();
  for (const v of views) {
    if (!isFilled(v[field])) continue;
    const key = lower(v[field]);
    if (!groups.has(key)) groups.set(key, { name: v[field], members: [] });
    groups.get(key).members.push(v);
  }
  return [...groups.values()];
}
