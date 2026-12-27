/** CSV import rules: column matching, row checks and duplicate detection. Pure functions. */
import { FIELDS, isFilled } from '../core/fields.js';
import { STATUS } from '../config.js';
import { checkField, lower, studentKey } from '../core/format.js';
import { nearNames, plainKey } from '../core/names.js';
import { LIST_LABEL, mainName, names as listed } from '../backend-supabase/shared.js';

export const IMPORT_FIELDS = FIELDS.filter((f) => f.importable);

const key = (s) => lower(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** Guess a field for each CSV column. Returns an array of field names or ''. */
export function guessMapping(headers) {
  const used = new Set();
  const pick = (test) => {
    const f = IMPORT_FIELDS.find((x) => !used.has(x.name) && test(x));
    if (f) used.add(f.name);
    return f?.name || '';
  };
  const exact = headers.map((h) => pick((f) => key(f.label) === key(h) || key(f.name) === key(h)));
  return headers.map((h, i) => exact[i] || pick((f) => f.aliases.some((a) => key(a) === key(h))));
}

/** Similarity of two names from 0 to 1, ignoring case and word order. */
export function nameSimilarity(a, b) {
  const norm = (s) => lower(s).replace(/\b(md|mohammad|mohammed|mst|mr|mrs|ms|dr)\b\.?/g, '').replace(/[^\p{L}\p{M}\p{N} ]/gu, '').split(' ').filter(Boolean).sort().join(' ');
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (Math.abs(x.length - y.length) > 4) return 0;
  let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = row;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

export const NAME_MATCH = 0.86;

const LIST_OF = { company: 'company', previousCompany: 'company', designation: 'designation', previousDesignation: 'designation', department: 'department', city: 'city', country: 'country', officeLocation: 'office' };
/** Says when a name in the file is saved in another spelling, or looks like one that exists. */
function spellingNotes(state) {
  const seen = new Map();
  return (values) => Object.entries(LIST_OF).filter(([f]) => values[f]).map(([f, kind]) => {
    const value = values[f], id = `${kind}|${value}`;
    if (!seen.has(id)) {
      const main = mainName(state, kind, value), near = main ? [] : nearNames(kind, listed(state, kind), value, 1);
      seen.set(id, main ? (plainKey(main) === plainKey(value) ? '' : `${LIST_LABEL[kind]} “${value}” is saved as “${main}”`) : near.length ? `${LIST_LABEL[kind]} “${value}” is new. The list has “${near[0]}”` : '');
    }
    return seen.get(id);
  }).filter(Boolean);
}

/**
 * Check rows against each other and the database.
 * records: [{ field: rawValue }]
 * Result per row: { values, errors, warnings, duplicate: null | {kind, exact, with}, status }
 *   status: ready | review (possible duplicate name) | duplicate | error
 */
export function analyse(records, state) {
  const emails = new Map(), phones = new Map(), byBatch = new Map();
  const remember = (m, label) => {
    for (const e of [m.personalEmail, m.officialEmail]) if (e && !emails.has(e)) emails.set(e, label);
    if (m.mobile && !phones.has(m.mobile)) phones.set(m.mobile, label);
    const list = byBatch.get(m.batchNumber || 0) || [];
    list.push({ name: m.fullName, label });
    byBatch.set(m.batchNumber || 0, list);
  };
  state.members.forEach((m) => remember(m, `${m.fullName} (${m.memberNo})`));
  const batches = new Set(state.batches.map((b) => b.number)), spelling = spellingNotes(state);

  return records.map((raw, i) => {
    const values = {}, errors = {}, warnings = [];
    for (const [name, input] of Object.entries(raw)) {
      const { value, error } = checkField(name, input);
      values[name] = value;
      if (error) errors[name] = error;
    }
    if (!values.fullName) errors.fullName = 'Full name is required';
    if (isFilled(values.batchNumber) && !errors.batchNumber && !batches.has(values.batchNumber)) errors.batchNumber = `Batch ${values.batchNumber} is not set up. Add it under Batches first`;
    if (values.industry && !state.settings.industries.some((x) => lower(x) === lower(values.industry))) { warnings.push(`Industry "${values.industry}" is not in the list, so Others is used`); values.industry = 'Others'; }
    else if (values.industry) values.industry = state.settings.industries.find((x) => lower(x) === lower(values.industry));
    if (values.program) {
      const known = state.settings.programs.find((p) => lower(p) === lower(values.program));
      if (!known) warnings.push(`Program "${values.program}" is not in the list, so the program of the batch is used`);
      values.program = known || '';
    }
    if (!values.personalEmail && !values.officialEmail && !values.mobile) warnings.push('No email or mobile number, so the member will need help from an administrator to claim it');
    if (!isFilled(values.batchNumber)) warnings.push('No batch number');
    warnings.push(...spelling(values));

    let duplicate = null;
    const email = [values.personalEmail, values.officialEmail].find((e) => e && emails.has(e));
    if (email) duplicate = { kind: 'email', exact: true, with: emails.get(email) };
    else if (values.mobile && phones.has(values.mobile)) duplicate = { kind: 'mobile number', exact: true, with: phones.get(values.mobile) };
    else if (values.fullName) {
      const near = (byBatch.get(values.batchNumber || 0) || []).find((x) => nameSimilarity(x.name, values.fullName) >= NAME_MATCH);
      if (near) duplicate = { kind: 'name in the same batch', exact: false, with: near.label };
    }
    const status = Object.keys(errors).length ? 'error' : duplicate ? (duplicate.exact ? 'duplicate' : 'review') : 'ready';
    if (status !== 'error') remember(values, `row ${i + 1} of this file`);
    return { row: i + 1, values, errors, warnings, duplicate, status };
  });
}

/** Records that may belong to a person who registers, the likeliest first. `batch` is the one the person typed. */
export function possibleMatches(state, m, batch) {
  const phones = [m.mobile, m.whatsapp].filter(Boolean), id = studentKey(m.rollNumber);
  return state.members.filter((x) => x.id !== m.id && !x.system && ![STATUS.REJECTED, STATUS.PENDING_EMAIL].includes(x.status)).map((x) => {
    const same = nameSimilarity(x.fullName, m.fullName), inBatch = !!batch && x.batchNumber === batch, reasons = [];
    if (id && studentKey(x.rollNumber) === id) reasons.push('Same Student ID');
    if (phones.some((p) => p === x.mobile || p === x.whatsapp)) reasons.push('Same mobile number');
    if (same === 1) reasons.push(inBatch ? 'Same name and batch' : 'Same name');
    else if (same >= NAME_MATCH && inBatch) reasons.push('Similar name, same batch');
    return { member: x, reasons, weight: reasons.length * 2 + same };
  }).filter((x) => x.reasons.length).sort((a, b) => b.weight - a.weight).slice(0, 5);
}

/** Pairs of existing records that may be the same person. */
export function findDuplicates(state) {
  const pairs = [], seen = new Set();
  const add = (a, b, reason) => {
    const id = [a.id, b.id].sort().join('|');
    if (seen.has(id) || state.dismissedDuplicates.includes(id)) return;
    seen.add(id);
    pairs.push({ id, a, b, reason });
  };
  const index = (get, reason) => {
    const map = new Map();
    for (const m of state.members) for (const v of new Set(get(m).filter(Boolean))) {
      if (map.has(v)) add(map.get(v), m, reason);
      else map.set(v, m);
    }
  };
  index((m) => [m.personalEmail, m.officialEmail], 'Same email address');
  index((m) => [m.mobile], 'Same mobile number');
  const groups = Map.groupBy ? Map.groupBy(state.members, (m) => m.batchNumber) : state.members.reduce((g, m) => g.set(m.batchNumber, [...(g.get(m.batchNumber) || []), m]), new Map());
  for (const list of groups.values()) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (nameSimilarity(list[i].fullName, list[j].fullName) >= NAME_MATCH) add(list[i], list[j], 'Similar name in the same batch');
    }
  }
  return pairs;
}
