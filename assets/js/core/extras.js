/**
 * The optional lists of a profile: projects, special skills, certificates, publications, awards and more links.
 * One description per list. The form (ui/history.js), the check, the profile, the CV and the exports all read it.
 * Dates are text, "2024" or "2024-07", because many people remember only the year. Files are never stored, only links.
 */
import { fmtMonth, thisMonth } from './history.js';
import { safeUrl } from './url.js';

const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

export const SKILL_GROUPS = ['IT and software', 'Technical', 'Language', 'Other'];
export const SKILL_LEVELS = ['Basic', 'Good', 'Expert'];
/** Kinds of link and the address each one has. LinkedIn, Facebook, Instagram, TikTok and the own website have their own boxes. */
const SITE_HOST = {
  ORCID: /(^|\.)orcid\.org$/, 'Google Scholar': /^scholar\.google\./, ResearchGate: /(^|\.)researchgate\.net$/, GitHub: /(^|\.)github\.com$/,
  YouTube: /(^|\.)(youtube\.com|youtu\.be)$/, 'X (Twitter)': /(^|\.)(x|twitter)\.com$/,
};
const OWN_BOX = { LinkedIn: /(^|\.)linkedin\.com$/, Facebook: /(^|\.)(facebook|fb)\.com$/, Instagram: /(^|\.)instagram\.com$/, TikTok: /(^|\.)tiktok\.com$/ };
export const SITES = [...Object.keys(SITE_HOST), 'Other'];
/** A CV is formal, so only these links can be on it. */
export const CV_SITES = ['ORCID', 'Google Scholar'];
export const CV_PROJECTS = 5;

const link = { key: 'link', label: 'Web link', type: 'url', max: 300 };
const cv = { key: 'cv', label: 'Show on CV', type: 'tick' };

/** `main` is the field that every entry needs, `missing` the message when it is empty. */
export const EXTRAS = {
  projects: {
    title: 'Projects', one: 'Project', add: 'Add a project', none: 'No projects added yet.', main: 'name', missing: 'Enter the name of the project', icon: 'grid',
    hint: `Add as many as you like. Up to ${CV_PROJECTS} of them can be on your CV.`,
    fields: [
      { key: 'name', label: 'Project name', max: 150 }, { key: 'role', label: 'Your role', max: 100 }, { key: 'company', label: 'Company or client', max: 150 }, link,
      { key: 'current', label: 'I am still working on it', type: 'tick' }, { key: 'start', label: 'Start', type: 'when' }, { key: 'end', label: 'End', type: 'when' },
      { key: 'description', label: 'Short description', type: 'long', max: 600 }, { key: 'skills', label: 'Skills used', type: 'tags', max: 200, hint: 'Separate skills with commas' }, cv,
    ],
  },
  specialSkills: {
    title: 'Special skills', one: 'Skill', add: 'Add a special skill', none: 'No special skills added yet.', main: 'name', missing: 'Enter the skill', icon: 'trend',
    hint: 'Software, machines, methods or languages, with your level. General skills stay under Work.',
    fields: [
      { key: 'name', label: 'Skill', max: 100, example: 'Excel, CLO 3D or English' }, { key: 'group', label: 'Kind', type: 'choice', options: SKILL_GROUPS, needed: 'Choose the kind' },
      { key: 'level', label: 'Level', type: 'choice', options: SKILL_LEVELS }, cv,
    ],
  },
  certificates: {
    title: 'Certificates and training', one: 'Certificate', add: 'Add a certificate or training', none: 'No certificates added yet.', main: 'name', missing: 'Enter the name', icon: 'shield',
    fields: [{ key: 'name', label: 'Name', max: 150 }, { key: 'issuer', label: 'Given by', max: 150 }, { key: 'date', label: 'Date', type: 'when' }, link, cv],
  },
  publications: {
    title: 'Publications', one: 'Publication', add: 'Add a publication', none: 'No publications added yet.', main: 'title', missing: 'Enter the title', icon: 'book',
    fields: [{ key: 'title', label: 'Title', max: 250 }, { key: 'publisher', label: 'Publisher or journal', max: 150 }, { key: 'authors', label: 'Co-authors', max: 250 }, link, { key: 'date', label: 'Date', type: 'when' }, cv],
  },
  awards: {
    title: 'Awards', one: 'Award', add: 'Add an award', none: 'No awards added yet.', main: 'name', missing: 'Enter the name of the award', icon: 'award',
    fields: [{ key: 'name', label: 'Award', max: 150 }, { key: 'issuer', label: 'Given by', max: 150 }, { key: 'year', label: 'Year', type: 'year' }, cv],
  },
  links: {
    title: 'More links', one: 'Link', add: 'Add a link', none: 'No more links added yet.', main: 'site', missing: 'Choose the site', icon: 'link',
    hint: 'ORCID, Google Scholar, ResearchGate, GitHub, YouTube, X or any other site. LinkedIn, Facebook, Instagram, TikTok and your website have their own boxes above. ORCID and Google Scholar can be on your CV.',
    fields: [
      { key: 'site', label: 'Site', type: 'choice', options: SITES }, { key: 'label', label: 'Name of the site', max: 60, only: (e) => e.site === 'Other' },
      { key: 'link', label: 'Web address', type: 'url', max: 300 }, { ...cv, only: (e) => CV_SITES.includes(e.site) },
    ],
  },
};
export const EXTRA_KINDS = Object.keys(EXTRAS);
/** The ones with their own part on the profile page. The links are part of the contact details. */
export const ACHIEVEMENTS = EXTRA_KINDS.filter((k) => k !== 'links');

/* ---------- checking input ---------- */

const MAX = 40;

/** Returns { value } or { value, error }. */
function checkWhen(raw) {
  const s = text(raw), now = thisMonth();
  if (!s) return { value: '' };
  if (s.startsWith('x')) return { value: '', error: 'Choose the year as well' };
  if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(s) || s < '1950') return { value: '', error: 'Choose a year' };
  return s > now.slice(0, s.length) ? { value: s, error: 'This is in the future' } : { value: s };
}

function checkSite(e, bad) {
  if (e.site === 'ORCID' && /^(\d{4}-){3}\d{3}[\dX]$/i.test(e.link)) e.link = `https://orcid.org/${e.link.toUpperCase()}`; // the number alone is enough
  if (!e.link) { bad('link', 'Enter the web address'); return; }
  const url = safeUrl(e.link), host = url && new URL(url).hostname, own = Object.keys(OWN_BOX).find((k) => OWN_BOX[k].test(host));
  if (!url) return; // reported already
  if (own) { bad('link', `${own} has its own box above`); return; }
  if (e.site === 'Other') {
    const known = Object.keys(SITE_HOST).find((k) => SITE_HOST[k].test(host));
    if (known) Object.assign(e, { site: known, label: '' });
    else if (!e.label) bad('label', 'Enter the name of the site');
  } else if (SITE_HOST[e.site] && !SITE_HOST[e.site].test(host)) bad('link', `This is not a ${e.site} address`);
}

/** Returns { value, errors }, with error keys that match the names of the form controls, such as "projects.0.name". */
export function checkExtra(kind, list) {
  const spec = EXTRAS[kind], value = [], errors = {};
  (Array.isArray(list) ? list : []).slice(0, MAX).forEach((raw, i) => {
    const bad = (k, message) => { errors[`${kind}.${i}.${k}`] ||= message; }, e = {};
    for (const f of spec.fields) {
      const v = raw?.[f.key];
      if (f.type === 'tick') e[f.key] = v === true || v === '1';
      else if (f.type === 'tags') e[f.key] = [...new Set((Array.isArray(v) ? v : String(v ?? '').split(/[,;|]/)).map(text).filter(Boolean))].slice(0, 20);
      else if (f.type === 'when') { const r = checkWhen(v); e[f.key] = r.value; if (r.error) bad(`${f.key}Year`, r.error); }
      else e[f.key] = f.type === 'long' ? String(v ?? '').trim() : text(v);
      if (f.max && String(e[f.key]).length > f.max) bad(f.key, `At most ${f.max} characters`);
    }
    if (!Object.values(e).some((v) => (Array.isArray(v) ? v.length : v && v !== true)) && !Object.keys(errors).some((k) => k.startsWith(`${kind}.${i}.`))) return; // an untouched empty block
    if (!e[spec.main]) bad(spec.main, spec.missing);
    for (const f of spec.fields) {
      if (f.type === 'choice' && e[f.key] && !f.options.includes(e[f.key])) bad(f.key, 'Choose from the list');
      if (f.needed && !e[f.key]) bad(f.key, f.needed);
      if (f.type === 'year' && e[f.key] && !(/^\d{4}$/.test(e[f.key]) && e[f.key] >= '1950' && e[f.key] <= thisMonth().slice(0, 4))) bad(f.key, 'Enter a year such as 2018');
    }
    if (kind === 'links') checkSite(e, bad);
    if (e.link) { const url = safeUrl(e.link); if (url) e.link = url; else bad('link', 'This is not a valid web address'); }
    if ('current' in e) {
      if (e.current) { e.end = ''; delete errors[`${kind}.${i}.endYear`]; }
      const n = Math.min(e.start.length, e.end.length);
      if (n && e.end.slice(0, n) < e.start.slice(0, n)) bad('endYear', 'This is before the start');
    }
    for (const f of spec.fields) if (f.only && !f.only(e)) e[f.key] = f.type === 'tick' ? false : '';
    if (kind === 'projects' && e.cv && value.filter((x) => x.cv).length >= CV_PROJECTS) bad('cv', `Only ${CV_PROJECTS} projects fit on the CV. Take the tick off another one first`);
    value.push(e);
  });
  return { value: sortExtra(kind, value), errors };
}

const latest = (e) => (e.current ? '9999' : e.end || e.date || e.year || e.start || '');
/** The newest first. Special skills by kind, links as they were entered. */
export const sortExtra = (kind, list) => (kind === 'links' ? list : [...list].sort(kind === 'specialSkills'
  ? (a, b) => SKILL_GROUPS.indexOf(a.group) - SKILL_GROUPS.indexOf(b.group) : (a, b) => latest(b).localeCompare(latest(a))));

/* ---------- reading ---------- */

const fmtWhen = (v) => (v?.length === 4 ? v : fmtMonth(v));
const period = (e) => ('current' in e ? [fmtWhen(e.start), e.current ? 'present' : fmtWhen(e.end)].filter(Boolean).join(' to ').replace(/^p/, 'P') : fmtWhen(e.date) || e.year || '');

/** One entry in the parts that the profile and the CV show. */
export const extraParts = (kind, e) => ({
  title: kind === 'links' ? e.label || e.site : e.title || e.name,
  lines: [[e.role, e.company].filter(Boolean).join(', '), e.publisher, e.authors && `With ${e.authors}`, e.issuer].filter(Boolean),
  when: kind === 'links' || kind === 'specialSkills' ? '' : period(e), about: e.description || '', skills: e.skills || [], link: safeUrl(e.link),
});
export const skillText = (e) => (e.level ? `${e.name} (${e.level.toLowerCase()})` : e.name);
/** [[kind, [entry]]] in the fixed order, without empty kinds. */
export const skillsByGroup = (list) => SKILL_GROUPS.map((g) => [g, list.filter((e) => e.group === g)]).filter(([, l]) => l.length);
/** One line, for exports and the search. */
export function extraText(kind, e) {
  if (kind === 'specialSkills') return skillText(e);
  const p = extraParts(kind, e);
  return [p.title, ...p.lines, p.when, p.link].filter(Boolean).join(', ');
}
