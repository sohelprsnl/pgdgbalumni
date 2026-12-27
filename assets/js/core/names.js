/**
 * When are two entries of a shared list the same name? Pure functions.
 *
 *   clearKey  equal keys mean clearly the same name, such as "Ha-Meem Group Ltd." and
 *             "HAMEEM GROUP LIMITED". These are combined without asking.
 *   isNear    perhaps the same name. A person decides.
 *
 * Two companies of one group, two units and two job levels are never "clearly the same".
 */
const text = (v) => String(v ?? '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
/** Marks (\p{M}) belong to the letters in Bangla. */
const split = (s) => s.split(/[^\p{L}\p{M}\p{N}+#]+/u).filter(Boolean);
const words = (v) => split(text(v).toLowerCase().replace(/[’']/g, '').replace(/r\s*&\s*d\b/g, 'rnd').replace(/&/g, ' and '));
/** Ignores case, spaces and punctuation only. */
export const plainKey = (v) => text(v).toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#]+/gu, '');

/** Words that say how a company is registered, not which company it is. */
const LEGAL = new Set(['ltd', 'limited', 'ltda', 'lmt', 'lmtd', 'limted', 'limitted', 'limitd', 'limied', 'pvt', 'private', 'plc', 'inc', 'llc']);
const JOB = {
  sr: 'senior', snr: 'senior', jr: 'junior', jnr: 'junior', asst: 'assistant', asstt: 'assistant', assist: 'assistant', assit: 'assistant', dy: 'deputy', mgr: 'manager', maneger: 'manager', manger: 'manager',
  exec: 'executive', engr: 'engineer', gm: 'general manager', agm: 'assistant general manager', dgm: 'deputy general manager', md: 'managing director', ceo: 'chief executive officer', coo: 'chief operating officer', cfo: 'chief financial officer',
};
const { md, ...AREA } = JOB;
const WORDS = {
  company: { bd: 'bangladesh' }, designation: JOB,
  department: { ...AREA, hr: 'human resources', it: 'information technology', qa: 'quality assurance', qc: 'quality control', rnd: 'research and development' },
  institute: { univ: 'university', inst: 'institute', clg: 'college', govt: 'government' },
};
/** Whole entries that mean the same job. The owner named this pair on 25 December 2026. */
const WHOLE = { merchandising: 'merchandiser' };

/** Correct words of the trade. A long word that misses one of them by a letter is a typing mistake. */
const KNOWN = ['merchandiser', 'merchandisers', 'merchandising', 'merchandise', 'marketing', 'technician', 'technicians', 'technical', 'technologist', 'technology', 'executive', 'executives', 'assistant', 'assistants', 'associate', 'associates', 'manager', 'managers', 'managing', 'management', 'officer', 'officers', 'offices', 'engineer', 'engineers', 'engineering',
  'designer', 'designers', 'director', 'directors', 'directory', 'production', 'product', 'products', 'planning', 'planner', 'compliance', 'commercial', 'development', 'developer', 'sourcing', 'coordinator', 'supervisor', 'supervising', 'inspector', 'inspection', 'consultant', 'consulting', 'department',
  'apparel', 'apparels', 'garment', 'garments', 'textile', 'textiles', 'fashion', 'fashions', 'knitting', 'knitwear', 'knitwears', 'composite', 'composites', 'industry', 'industries', 'industrial', 'international', 'bangladesh', 'corporation', 'corporate', 'enterprise', 'enterprises', 'washing', 'printing', 'trading', 'liaison', 'accessories', 'packaging', 'university', 'universal', 'institute', 'institution'];
const KNOWN_SET = new Set(KNOWN);

/** Letters that differ, with two swapped neighbours counted as one. Stops above `max`. */
export function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (before && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
      if (row[j] < best) best = row[j];
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}
const memo = (fn) => { const seen = new Map(); return (a, b = '') => { const k = `${a}|${b}`; let v = seen.get(k); if (v === undefined) { v = fn(a, b); if (seen.size > 20000) seen.clear(); seen.set(k, v); } return v; }; };
const corrected = memo((w) => {
  if (w.length < 7 || KNOWN_SET.has(w) || /\p{N}/u.test(w)) return w;
  const at = (max) => KNOWN.find((k) => k[0] === w[0] && k.length >= 7 && distance(w, k, max) <= max);
  return at(1) || (w.length >= 11 && at(2)) || w;
});

const spelled = memo((kind, v) => {
  let list = words(v);
  if (kind === 'company') {
    if (/^m\s*\/\s*s\b/i.test(text(v))) list = list.slice(2); // "M/S" and "The" come before many company names
    if (list[0] === 'the' && list.length > 1) list = list.slice(1);
    const kept = list.filter((w) => !LEGAL.has(w));
    if (kept.at(-1) === 'co' && kept.length > 1 && kept.length < list.length) kept.pop(); // "Co. Ltd."
    if (kept.length) list = kept;
  }
  if (kind === 'office') list = list.map((w) => w.replace(/^0+(?=\d)/, '')); // "Gulshan-02"
  const map = WORDS[kind];
  if (!map) return list;
  return list.map(corrected).flatMap((w) => (Object.hasOwn(map, w) ? map[w].split(' ') : [w]));
});

export const clearKey = memo((kind, v) => {
  const joined = spelled(kind, v).join('');
  return (kind === 'designation' && WHOLE[joined]) || joined;
});

/** Whether a job title is the wanted one or a kind of it: "Merchandiser" is in "Sr. Merchandiser" and "Fabric Merchandiser". Whole words, in the same order. */
export const titleHas = (title, wanted) => {
  const want = spelled('designation', wanted);
  return want.length > 0 && (clearKey('designation', title) === clearKey('designation', wanted) || ` ${spelled('designation', title).join(' ')} `.includes(` ${want.join(' ')} `));
};

/* ---------- perhaps the same ---------- */

/** Words that people add or leave out. A name that differs in nothing else is worth a question. */
const FILLER = {
  company: new Set(['group', 'groups', 'bangladesh', 'company', 'co', 'corporation', 'corp', 'and', 'of', 'the', 'liaison', 'office', 'branch', 'intl', 'international']),
  other: new Set(['and', 'of', 'the', 'in', 'at', 'on', 'for', 'department', 'dept', 'division', 'section']),
};
/** These change the meaning, so names that differ in them are not proposed. */
const LEVEL = new Set(['senior', 'junior', 'assistant', 'associate', 'deputy', 'general', 'chief', 'head', 'lead', 'leader', 'trainee', 'intern', 'additional', 'joint', 'principal', 'vice', 'executive', 'manager', 'officer', 'director', 'incharge', 'supervisor']);

/** Prepares a name once, so that a long list can be compared quickly. */
const prepare = memo((kind, name) => {
  const list = spelled(kind, name), filler = kind === 'company' ? FILLER.company : FILLER.other;
  const core = list.filter((w) => !filler.has(w)).map((w) => (w.length > 4 ? w.replace(/s$/, '') : w)).sort();
  const guard = list.filter((w) => /\p{N}/u.test(w) || (kind === 'designation' && LEVEL.has(w))).sort().join(' ');
  return { joined: list.join(''), core, bag: core.join(' '), size: core.join('').length, guard };
});
/** One letter in a word of five, two in a word of eight, or the same long beginning ("merchandise", "merchandising"). */
const alike = (a, b) => {
  const size = Math.min(a.length, b.length), max = size >= 8 ? 2 : size >= 5 ? 1 : 0;
  return (size >= 9 && a.slice(0, 9) === b.slice(0, 9)) || (max > 0 && distance(a, b, max) <= max);
};
export function isNear(kind, x, y) {
  const a = prepare(kind, x), b = prepare(kind, y);
  if (a.guard !== b.guard) return false;
  if (a.joined === b.joined) return true;
  if (a.size < 2 || a.core.length !== b.core.length) return a.size > 9 && a.core.join('') === b.core.join('');
  if (a.bag === b.bag) return true;
  const left = [...b.core], mine = a.core.filter((w) => { const i = left.indexOf(w); if (i >= 0) left.splice(i, 1); return i < 0; });
  return mine.every((w) => { const i = left.findIndex((v) => alike(w, v)); if (i >= 0) left.splice(i, 1); return i >= 0; });
}

/* ---------- which spelling to keep ---------- */

const shouting = (s) => s.length > 4 && s === s.toUpperCase() && s !== s.toLowerCase();
/** Never invents a spelling. Prefers normal capitals and full words, then the most used. `list` is [{ name, uses }]. */
export function bestSpelling(kind, list) {
  const faults = ({ name }) => {
    const long = split(text(name)).filter((w) => w.length > 3 && !LEGAL.has(w.toLowerCase()));
    return (shouting(name) ? 2 : long.some((w) => w.length > 6 && shouting(w)) ? 1 : 0) + (long.some((w) => /^\p{Ll}/u.test(w)) ? 1 : 0) + (kind !== 'company' && WORDS[kind] && words(name).some((w) => Object.hasOwn(WORDS[kind], w)) ? 1 : 0)
      + (WORDS[kind] && words(name).some((w) => corrected(w) !== w) ? 3 : 0) + (kind === 'designation' && WHOLE[spelled(kind, name).join('')] ? 5 : 0) + (text(name) !== name || (/[.,;:]$/.test(name) && !/\b(ltd|inc|co)\.$/i.test(name)) || / [,;.)]|\( | $/.test(name) ? 1 : 0);
  };
  return [...list].sort((a, b) => faults(a) - faults(b) || b.uses - a.uses || a.name.length - b.name.length || a.name.localeCompare(b.name, 'en'))[0].name;
}

/* ---------- finding a name ---------- */

/** The entry that a typed value clearly means, or undefined. `aliases` maps other spellings to main names. */
export function findName(kind, names, aliases, value) {
  if (names.includes(value)) return value;
  const k = plainKey(value), other = Object.entries(aliases || {});
  if (!k) return undefined;
  return names.find((n) => plainKey(n) === k) ?? other.find(([o]) => o === value || plainKey(o) === k)?.[1] ?? names.find((n) => clearKey(kind, n) === clearKey(kind, value)) ?? other.find(([o]) => clearKey(kind, o) === clearKey(kind, value))?.[1];
}
/** Entries that are close to a new value, for a question to the person. */
export const nearNames = (kind, names, value, max = 3) => names.filter((n) => isNear(kind, n, value)).slice(0, max);

/** The best matches while typing: names that start with the text, then a later word that does, then close spellings. `aliases` is a map or a list of [other name, name]. */
export function suggest(kind, names, aliases, typed, max = 8) {
  const q = plainKey(typed), found = new Map();
  if (q.length < 2) return [];
  const clear = clearKey(kind, typed);
  const rank = (name) => {
    const k = plainKey(name);
    if (k === q) return 0;
    if (clearKey(kind, name) === clear) return 1;
    if (k.startsWith(q)) return 2;
    if (words(name).some((w, i, all) => i && all.slice(i).join('').startsWith(q))) return 3;
    return q.length > 2 && k.includes(q) ? 4 : 9;
  };
  const put = (name, r) => { if (r < 9 && !(found.get(name) <= r)) found.set(name, r); };
  for (const n of names) put(n, rank(n));
  const known = new Set(names);
  for (const [other, main] of Array.isArray(aliases) ? aliases : Object.entries(aliases || {})) if (known.has(main)) put(main, rank(other));
  if (found.size < max && q.length > 3) for (const n of names) if (!found.has(n) && (isNear(kind, n, typed) || (q.length > 4 && [0, 1].some((more) => distance(q, plainKey(n).slice(0, q.length + more), 1) <= 1)))) put(n, 5);
  return [...found].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length || a[0].localeCompare(b[0], 'en')).slice(0, max).map(([n]) => n);
}
