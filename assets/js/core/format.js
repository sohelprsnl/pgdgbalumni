/** Normalising, validating and formatting values. Pure functions, no DOM. */
import { FIELD, isFilled } from './fields.js';
import { extraText } from './extras.js';
import { educationText, fmtDuration, fmtMonth, jobText, parseMonth } from './history.js';
import { safeUrl } from './url.js';

export const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const latinDigits = (v) => v.replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x9e6);
export const lower = (v) => clean(v).toLocaleLowerCase('en');
export const normEmail = (v) => clean(v).toLowerCase();

/**
 * Bring phone numbers to one international form so duplicates can be compared.
 * Local Bangladeshi forms (01…, 1… after Excel drops the zero, 880…) become +880….
 */
export const normPhone = (v) => international(v).replace(/^\+8800+/, '+880'); // "+880 01…": the zero is only for calls inside Bangladesh
function international(v) {
  const raw = clean(v);
  if (!raw) return '';
  let d = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return `+${d}`;
  if (d.startsWith('00')) return `+${d.slice(2)}`;
  if (d.startsWith('880')) return `+${d}`;
  if (d.length === 11 && d.startsWith('0')) return `+88${d}`;
  if (d.length === 10 && d.startsWith('1')) return `+880${d}`;
  return d;
}

/** An office number may be a landline with the zero in front (02…) and may have an extension: "+88025… ext. 12". */
function normOffice(v) {
  const [, base, ext] = /^(.*?)[\s,;(]*(?:extension|extn|ext|x)[.:\s]*(\d{1,6})\)?$/i.exec(clean(v)) || [null, clean(v), ''], d = base.replace(/\D/g, '');
  return (/^0[2-9]\d{6,9}$/.test(d) && !base.startsWith('+') ? `+880${d.slice(1)}` : normPhone(base)) + (ext ? ` ext. ${ext}` : '');
}
export const telHref = (v) => `tel:${v.replace(' ext. ', ';ext=')}`;

/** A batch is a number (11) or a class code of an earlier intake (B1S3). Returns null when it is neither. */
export function batchKey(v) {
  const s = clean(v).replace(/^batch\s*(no\.?)?\s*/i, '');
  if (/^\d+(\.0+)?$/.test(s)) return Number(s) || null;
  return /^(?=.*\d)[a-z0-9][a-z0-9-]{0,11}$/i.test(s) ? s.toUpperCase() : null;
}

/**
 * B1S3 is batch 1, section 3 of the earlier intakes. The code itself is kept in the records;
 * only the names and counts below read it. To undo that reading, let this return null.
 */
export const batchParts = (v) => { const m = /^B(\d+)S(\d+)$/.exec(String(v ?? '')); return m && { batch: Number(m[1]), section: Number(m[2]) }; };
export const batchName = (v) => { const p = batchParts(v); return p ? `Batch ${p.batch}, Section ${p.section}` : `Batch ${v}`; };
/** The same inside a sentence. */
export const inBatch = (v) => batchName(v).toLowerCase().replace(/^batch .*/, (s) => (batchParts(v) ? s : `batch ${v}`));
/** Sections of one batch have the same group, so a batch is counted once. */
export const batchGroup = (v) => { const p = batchParts(v); return p ? `B${p.batch}` : String(v); };
/** SEIP batches had sections, SICIP starts with batch 11. For any other batch the number alone does not tell the program. */
export const programOf = (v) => (batchParts(v) ? 'SEIP' : /^\d+$/.test(v) && Number(v) >= 11 ? 'SICIP' : '');
/** A section as people write it: "a", "A" and "Section A" are A. "Section 2", "02" and "২" are 2. */
export const tidySection = (v) => latinDigits(clean(v)).toUpperCase().replace(/^(?:SECTION|SEC(?![A-Z]))/, '').replace(/[^A-Z0-9-]/g, '').replace(/^-+|-+$/g, '').replace(/^0+(?=\d)/, '').slice(0, 10);
/** Program, batch and section of a member, or of a batch. An own section comes before the one in the batch code. SICIP has none. */
export function classOf({ batchNumber, program, section } = {}) {
  const p = batchParts(batchNumber), name = program || programOf(batchNumber);
  return { program: name, batch: p ? p.batch : batchNumber || '', section: name === 'SICIP' ? '' : section || (p ? String(p.section) : '') };
}
/** "SEIP, Batch 3, Section 2" or "SICIP, Batch 11". Empty without a batch. */
export function batchLabel(m) {
  const c = classOf(m);
  return c.batch ? [c.program, `Batch ${c.batch}`, c.section && `Section ${c.section}`].filter(Boolean).join(', ') : '';
}
/** Oldest first: batches with sections, then class codes such as 4IB2, then plain numbers. */
const age = (v) => (batchParts(v) ? 0 : /^\d+$/.test(v) ? 2 : 1);
export const compareBatch = (a, b) => age(a) - age(b) || String(a).localeCompare(String(b), 'en', { numeric: true });

/**
 * The batch a person means when they type it at registration. "Batch-11", "11th batch", "B11" and "১১" are all 11,
 * "Batch 1, Section 3" and "b1 s3" are B1S3. `numbers` are the batches that exist.
 * Returns { number, known, sections }, or null when it cannot be a batch. `sections`: batch 1 exists only as B1S1, B1S2.
 */
export function findBatch(numbers, typed) {
  const s = latinDigits(clean(typed)).toUpperCase()
    .replace(/^PGD[\s-]*GB[\s,.:-]*/, '').replace(/^BATCH[\s.:#-]*(?:(?:NUMBER|NO)[\s.:#-]*)?/, '').replace(/[\s-]*BATCH$/, '').replace(/^(\d+)\.0+$/, '$1');
  const short = (v) => String(v).replace(/[\s-]+/g, ''), key = short(s), same = numbers.find((n) => short(n) === key);
  if (same !== undefined) return { number: same, known: true, sections: [] };
  const part = /^B?[\s-]*0*(\d{1,3})[\s,.-]*(?:SECTION|SEC|S)[\s.:-]*0*(\d{1,2})$/.exec(s), plain = /^B?0*(\d+)(?:ST|ND|RD|TH)?$/.exec(key);
  // A longer number is a roll number or a year.
  const number = part ? `B${part[1]}S${part[2]}` : plain ? (plain[1].length < 4 && Number(plain[1])) || null : batchKey(key);
  if (!number) return null;
  return { number, known: numbers.includes(number), sections: numbers.filter((n) => batchParts(n)?.batch === number) };
}
/**
 * Batch and section, typed apart. When the list has this batch by sections, both together give its code, and nothing is left for `section`.
 * A section that is part of the typed batch itself ("Batch 3, Section 2") counts first.
 */
export function findClass(numbers, typed, section, program) {
  const found = findBatch(numbers, typed);
  if (!found) return null;
  if (program === 'SICIP' || batchParts(found.number)) return { ...found, section: '' };
  const own = tidySection(section), code = `B${found.number}S${own}`;
  return own && numbers.includes(code) ? { number: code, known: true, sections: [], section: '' } : { ...found, section: own };
}
export const BATCH_HELP = 'Write your batch number, such as 16. A roll number or a year does not work here';

/* ---------- names and search ---------- */

/** Words before a name that say nothing about which person it is. They stay in the name itself. */
const TITLES = /^(?:md|mohd|mohammad|mohammed|mohamad|muhammad|muhammed|mst|most|mosammat|mosa|mr|mrs|ms|miss|dr|engr|eng|prof)(?![\p{L}\p{N}])[-.:,\s]*/iu;
export function mainName(name) {
  let s = clean(name);
  for (let t = s.replace(TITLES, ''); t && t !== s; t = s.replace(TITLES, '')) s = t;
  return s;
}
/** What to call a person: "Md. Karim Uddin" is Karim. "S. M." and short words such as "Al" are passed over when a longer one follows. */
export function callName(name) {
  const main = mainName(name), words = main.split(' '), mixed = main !== main.toUpperCase();
  const whole = words.filter((w) => !/^(\p{L}\.?|(\p{L}\.)+\p{L}?)$/u.test(w) && !(mixed && /^\p{Lu}{2,3}$/u.test(w)));
  const word = whole.find((w) => w.length > 2) || whole[0] || words[0];
  return !mixed && word.length > 3 ? word[0] + word.slice(1).toLowerCase() : word;
}
export const compareName = (a, b) => mainName(a).localeCompare(mainName(b), 'en') || clean(a).localeCompare(clean(b), 'en');

/** Text for searching: "Md. Rahim" = "Md Rahim", "L.P.P" = "LPP", "batch-5" = "batch 5", "merchandizer" = "merchandiser". */
export const fold = (v) => clean(lower(v).replace(/(\p{L}{2,})\.(?=\p{L})/gu, '$1 ').replace(/[.'’]/g, '').replace(/[-_/]/g, ' ').replace(/iz(?=[aei])/g, 'is').replace(/\bpgd gb\b/g, 'pgdgb'));

/** For comparing Student IDs (roll numbers): spaces, hyphens and Bangla digits make no difference. */
export const studentKey = (v) => latinDigits(clean(v)).toUpperCase().replace(/[^A-Z0-9]/g, '');

const COMMON_MAIL = /^(gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|me|aol|proton|protonmail)\.(com|me|net|co\.uk|co\.in|in)$/;
/** "s•••@gmail.com": enough to recognise the own address, and never its length. A private domain can hold a name or an employer, so it is hidden too. */
export function maskEmail(email) {
  const [, first, domain] = /^(.).*@(.+)$/.exec(normEmail(email)) || [];
  return !first ? '' : `${first}•••@${COMMON_MAIL.test(domain) ? domain : `•••.${domain.split('.').pop()}`}`;
}

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254;
export const isPhone = (v) => /^\+[1-9]\d{8,14}$/.test(v);

/** Returns a safe absolute http(s) URL, or '' when the value is not one. */
export { safeUrl };

/** Accepts YYYY-MM-DD or DD/MM/YYYY (also with - or .) and returns YYYY-MM-DD, or null when invalid. */
export function parseDate(v) {
  const s = clean(v);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  let y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [, d, mo, y] = m;
  else return null;
  const date = new Date(Date.UTC(+y, +mo - 1, +d));
  if (date.getUTCMonth() !== +mo - 1 || date.getUTCDate() !== +d) return null;
  return date.toISOString().slice(0, 10);
}

/** Full years on the given day, from YYYY-MM-DD. Empty when there is no date of birth. */
export function ageOf(dob, on = new Date()) {
  if (!dob) return '';
  const [y, m, d] = dob.split('-').map(Number), month = on.getMonth() + 1;
  return on.getFullYear() - y - (month < m || (month === m && on.getDate() < d) ? 1 : 0);
}
/** The age of a member. With a birth year only it is "about 34", because the birthday may still come this year. */
export const memberAge = (m, on = new Date()) => (m.dob ? ageOf(m.dob, on) : m.birthYear ? `about ${on.getFullYear() - m.birthYear}` : '');
/** "03-15" from a date of birth. */
export const birthdayOf = (dob) => (dob ? dob.slice(5) : '');
/** For sorting by age. A year alone counts as the middle of that year. */
export const birthKey = (m) => m.dob || (m.birthYear ? `${m.birthYear}-07-01` : '');
/** For the filter and the chart of administrators. */
export const AGE_GROUPS = [['u25', 'Under 25', 0, 24], ['25', '25 to 29', 25, 29], ['30', '30 to 34', 30, 34], ['35', '35 to 39', 35, 39], ['40', '40 to 44', 40, 44], ['45', '45 to 49', 45, 49], ['50', '50 and over', 50, 200], ['none', 'Not given']];
export const ageGroup = (m) => { const n = m.dob ? ageOf(m.dob) : m.birthYear ? new Date().getFullYear() - m.birthYear : ''; return n === '' ? 'none' : AGE_GROUPS.find(([, , lo, hi]) => n >= lo && n <= hi)?.[0] ?? 'none'; };

/**
 * Clean and validate one field. Returns { value, error }.
 * The simulated backend calls this too: form checks alone are never trusted.
 */
export function checkField(name, input) {
  const f = FIELD[name];
  if (f.type === 'photo') {
    const ok = !input || /^data:image\/(jpeg|png|webp|svg\+xml)[;,]/.test(input);
    return ok ? { value: input || '' } : { value: '', error: 'Unsupported image' };
  }
  if (f.type === 'tags') {
    const list = (Array.isArray(input) ? input : String(input ?? '').split(/[,;|]/)).map(clean).filter(Boolean);
    const seen = new Set();
    const value = list.filter((t) => !seen.has(lower(t)) && seen.add(lower(t))).slice(0, 20);
    return value.join(',').length > f.max ? { value, error: `${f.label} is too long` } : { value };
  }
  if (f.type === 'section') return { value: tidySection(input) };
  const text = f.type === 'textarea' ? String(input ?? '').trim() : clean(input);
  if (!text) return f.required ? { value: '', error: `${f.label} is required` } : { value: '' };
  if (f.max && text.length > f.max) return { value: text, error: `${f.label} can have at most ${f.max} characters` };
  switch (f.type) {
    case 'email': {
      const value = normEmail(text);
      return isEmail(value) ? { value } : { value, error: `${f.label} is not a valid email address` };
    }
    case 'tel': {
      if (name === 'officePhone') {
        const value = normOffice(text);
        return isPhone(value.replace(/ ext\. \d+$/, '')) ? { value } : { value, error: `${f.label} needs the area or country code, for example 02… or +8801…` };
      }
      const value = normPhone(text);
      return isPhone(value) ? { value } : { value, error: `${f.label} needs a country code, for example +8801…` };
    }
    case 'url': {
      const value = safeUrl(text);
      return value ? { value } : { value: text, error: `${f.label} is not a valid web address` };
    }
    case 'date': {
      const value = parseDate(text);
      if (value && name === 'dob' && !(ageOf(value) >= 16 && ageOf(value) <= 100)) return { value, error: 'Check the year. The age has to be between 16 and 100' };
      return value ? { value } : { value: text, error: `${f.label} must be a date such as 2024-07-31` };
    }
    case 'month': {
      const value = parseMonth(text);
      return value ? { value } : { value: text, error: `${f.label} must be a month such as 2021-07` };
    }
    case 'number': {
      const n = Number(text);
      return Number.isFinite(n) && n >= f.min && n <= f.maxValue && (f.step !== 1 || Number.isInteger(n))
        ? { value: n }
        : { value: text, error: `${f.label} must be between ${f.min} and ${f.maxValue}` };
    }
    case 'batch': {
      const value = batchKey(text);
      return value ? { value } : { value: text, error: 'Enter a batch such as 11 or B1S3' };
    }
    case 'select': {
      const hit = f.options.find((o) => lower(o) === lower(text));
      return hit ? { value: hit } : { value: text, error: `${f.label} must be one of: ${f.options.join(', ')}` };
    }
    default:
      return { value: text };
  }
}

export function passwordProblem(p) {
  if (String(p).length < 10) return 'Use at least 10 characters';
  if (!/[a-z]/i.test(p) || !/\d/.test(p)) return 'Use both letters and numbers';
  return '';
}

export const initials = (name) => {
  const parts = mainName(name).split(' ').filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
};

export const fmtDate = (iso) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

export function timeAgo(iso) {
  const days = Math.floor((Date.now() - new Date(iso)) / 864e5);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months} month${months > 1 ? 's' : ''} ago` : fmtDate(iso);
}

/** A label inside a sentence: lower case, except for names and abbreviations. */
export const inline = (label) => (/^(CGPA|LinkedIn|WhatsApp|Facebook|ORCID)/.test(label) ? label : label[0].toLowerCase() + label.slice(1));

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

export function displayValue(name, value) {
  if (!isFilled(value)) return '';
  const f = FIELD[name];
  if (f?.type === 'jobs') return value.map(jobText).join(' | ');
  if (f?.type === 'education') return value.map(educationText).join(' | ');
  if (f?.type === 'entries') return value.map((e) => extraText(name, e)).join(' | ');
  if (f?.type === 'month') return fmtMonth(value);
  if (Array.isArray(value)) return value.join(', ');
  if (f?.type === 'date') return fmtDate(value);
  if (f?.type === 'birthday') return new Date(`2000-${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  if (name === 'experienceYears') return Number(value) === 0 ? 'No experience yet' : fmtDuration(Math.round(value * 12));
  if (name === 'age') return `${value} years`; // also "about 34 years"
  if (name === 'batchNumber') return batchName(value);
  if (name === 'cgpa') return Number(value).toFixed(2);
  return String(value);
}
