/**
 * Checks and helpers that several online modules use. They give quick, clear messages next to a field.
 * The database checks everything again, so nothing here is a protection.
 */
import { clearName, isSchoolSubject } from '../core/choices.js';
import { EXTRAS, checkExtra } from '../core/extras.js';
import { checkEducation, checkJobs } from '../core/history.js';
import { checkField, clean, lower } from '../core/format.js';
import { bestSpelling, isNear } from '../core/names.js';
import { AppError, rpc, stopOn } from './client.js';

export const LIST_LABEL = {
  industry: 'Industry', designation: 'Designation', department: 'Department', city: 'City', country: 'Country',
  program: 'Program', degree: 'Degree', institute: 'Institute', company: 'Company',
  subject: 'Subject', skill: 'Skill', office: 'Office location',
  group: 'Group', board: 'Education board',
};

/** Validates a set of field values and leaves out every field that is not allowed. */
export function cleanPatch(patch, allowed) {
  const values = {}, errors = {};
  for (const [name, input] of Object.entries(patch)) {
    if (!allowed.includes(name)) continue;
    const list = EXTRAS[name] ? checkExtra(name, input) : { jobs: checkJobs, education: checkEducation }[name]?.(input);
    if (list) { values[name] = list.value; Object.assign(errors, list.errors); continue; }
    const { value, error } = checkField(name, input);
    if (error) errors[name] = error;
    values[name] = value;
  }
  stopOn(errors);
  return values;
}

/* ---------- shared lists. `options` is what form_options() returns ---------- */

export const formOptions = () => rpc('form_options');

/** The interface of backend/lists.js, which importer.js uses. tools/build-online.ps1 points it here. */
export const names = (options, kind) => options.shared[kind] || [];
export const mainName = (options, kind, value) => clearName(kind, names(options, kind), options.aliases?.[kind], value);

/** Program and industry are chosen from a menu, so they have to be in the list already. */
export function checkLists(options, values) {
  const errors = {};
  if (values.program) {
    const hit = names(options, 'program').find((p) => lower(p) === lower(values.program));
    if (hit) values.program = hit; else errors.program = 'Choose a program from the list';
  }
  values.jobs?.forEach((j, i) => { if (j.industry && !names(options, 'industry').includes(j.industry)) errors[`jobs.${i}.industry`] = 'Choose from the list'; });
  stopOn(errors);
}

/** Uses the spelling that is in the list already. The database adds what is really new. */
export function linkNames(options, m) {
  const same = (kind, v) => (v ? mainName(options, kind, v) || v : v);
  for (const j of m.jobs || []) for (const kind of ['company', 'designation', 'department']) j[kind] = same(kind, j[kind]);
  for (const e of m.education || []) {
    for (const kind of ['degree', 'subject', 'institute', 'group', 'board']) e[kind] = same(kind, e[kind]);
    if (e.subjects?.length) e.subjects = [...new Set(e.subjects.map((s) => (isSchoolSubject(s) ? s : same('subject', s))))];
  }
  for (const kind of ['city', 'country']) if (kind in m) m[kind] = same(kind, m[kind]);
  if ('officeLocation' in m) m.officeLocation = same('office', m.officeLocation);
  if (Array.isArray(m.skills)) m.skills = [...new Set(m.skills.map((s) => same('skill', s)))];
}

export function checkName(input, field) {
  const value = clean(input);
  if (value.length < 2 || value.length > 100 || !/\p{L}/u.test(value)) stopOn({ [field]: 'Enter a name with 2 to 100 characters' });
  return value;
}

/* ---------- similar names ---------- */

/** Names that look alike, most used first. Each name is in one group at most. `list` is one kind of admin_names(). */
export function similarGroups(kind, { names: all, apart }) {
  const list = [...all].sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, 'en')), taken = new Set(), groups = [];
  const kept = new Set(apart.flatMap(([a, b]) => [`${a}\n${b}`, `${b}\n${a}`]));
  list.forEach((head, i) => {
    if (taken.has(head.name)) return;
    const near = list.slice(i + 1).filter((x) => !taken.has(x.name) && !kept.has(`${head.name}\n${x.name}`) && isNear(kind, head.name, x.name));
    if (!near.length) return;
    near.forEach((x) => taken.add(x.name));
    groups.push({ names: [head, ...near], best: bestSpelling(kind, [head, ...near]) });
  });
  return groups;
}

export const needId = (id, message) => { if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id || '')) throw new AppError(message, 'not_found'); return id; };
