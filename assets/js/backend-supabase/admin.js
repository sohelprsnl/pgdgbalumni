/** Functions for administrators. The database checks the level of the person on every call and writes the log. */
import { PROGRAMS, ROLE, STATUS_LABEL } from '../config.js';
import { cvKeys, cvModel } from '../core/cv.js';
import { EXTRA_KINDS } from '../core/extras.js';
import { FIELDS, SECTIONS, isFilled } from '../core/fields.js';
import { AGE_GROUPS, batchKey, batchLabel, clean, displayValue, parseDate } from '../core/format.js';
import { educationFull, fmtMonth, jobText, jobsFromColumns } from '../core/history.js';
import { plainKey } from '../core/names.js';
import { WA, followNumber, waStatus } from '../core/whatsapp.js';
import { analyse } from '../backend/importer.js';
import { AppError, removeFiles, removeListed, rpc, signedLinks, stopOn, table, withPhotos } from './client.js';
import { me, may } from './members.js';
import { LIST_LABEL, checkLists, checkName, cleanPatch, formOptions, linkNames, mainName, names, similarGroups } from './shared.js';

const used = (filters) => Object.fromEntries(Object.entries(filters || {}).filter(([, v]) => isFilled(v)).map(([k, v]) => [k, String(v)]));

/* ---------- overview ---------- */

export async function stats() {
  const [answer, all] = await Promise.all([rpc('admin_stats'), may('lists').then((yes) => (yes ? rpc('admin_names') : null))]);
  const { byAge, ...s } = answer;
  const month = (ym) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  return {
    ...s, similarNames: all ? Object.entries(all).reduce((n, [kind, list]) => n + similarGroups(kind, list).length, 0) : 0,
    ...(byAge ? { byAge: AGE_GROUPS.map(([key, label]) => ({ key, label, value: byAge[key] || 0 })) } : {}),
    byBatch: s.byBatch.map((x) => ({ ...x, label: batchLabel({ batchNumber: x.key, program: x.program }) })), growth: s.growth.map((x) => ({ ...x, label: month(x.month) })),
  };
}

/* ---------- members ---------- */

/** The filters of the member list, with the names used in an export. */
export const FILTER_LABEL = { q: 'Search', status: 'Status', program: 'Program', batch: 'Batch', company: 'Company', designation: 'Designation', department: 'Department', industry: 'Industry', location: 'City or country', completion: 'Profile', whatsapp: 'WhatsApp', age: 'Age' };

export async function listMembers(filters, page = 1, size = 25) {
  const r = await rpc('admin_list_members', { p_filters: used(filters), p_page: page, p_size: size });
  await withPhotos(r.items, { small: true });
  return r;
}

export async function getMember(id) {
  const m = await rpc('admin_member', { p_member: id });
  await withPhotos([m]);
  return { ownProgram: '', ...m };
}

/** The database sends only what a CV may show, so hidden details never reach the browser. */
export async function memberCv(id) {
  const { member, keys, claimed } = await rpc('admin_member_cv', { p_member: id });
  await withPhotos([member]);
  return { claimed, cv: cvModel(member, cvKeys(keys, claimed)) };
}
/** A CV leaves the app, so each one is recorded. */
export const recordCv = (id, kind) => rpc('admin_cv_made', { p_member: id, p_kind: kind });

const ADMIN_EDITABLE = FIELDS.filter((f) => !f.fromBatch && !f.derived && f.name !== 'photo').map((f) => f.name);

/** Adds (id = null) or edits a member. New records start as unclaimed profiles. */
export async function saveMember(id, patch) {
  const values = cleanPatch(patch, ADMIN_EDITABLE);
  if (!id && !values.fullName) stopOn({ fullName: 'Full name is required' });
  const [options, old] = await Promise.all([formOptions(), id ? rpc('admin_member', { p_member: id }) : {}]);
  if (values.batchNumber && !options.batches.includes(values.batchNumber)) stopOn({ batchNumber: 'This batch does not exist' });
  checkLists(options, values);
  linkNames(options, values);
  followNumber(old, values);
  if (patch.statedYears === 0) values.statedYears = 0;
  return rpc('admin_save_member', { p_member: id || null, p: values });
}

/** Someone looked at the number in WhatsApp and records the answer. */
export async function setWhatsApp(id, status) {
  if (!['', WA.YES, WA.NO].includes(status)) throw new AppError('Choose one of the answers.');
  await rpc('admin_save_member', { p_member: id, p: { whatsappStatus: status } });
}

/** Photos of ID cards that are not needed any more. */
const clearCards = async () => { try { await removeListed(await rpc('admin_old_cards')); } catch { /* the next decision clears them */ } };

export async function setStatus(id, status) {
  const now = await rpc('admin_set_status', { p_member: id, p_status: status });
  await clearCards();
  return now;
}

export async function deleteMember(id) { await removeListed(await rpc('admin_delete_member', { p_member: id })); }

/** Values that need more than the field itself in an export. Everything else is written as it is stored. */
const EXPORT_VALUE = {
  jobs: (m) => m.jobs.map(jobText).join(' | '), education: (m) => m.education.map(educationFull).join(' | '),
  joiningDate: (m) => fmtMonth(m.joiningDate), whatsappStatus: (m) => (m.whatsapp ? waStatus(m) : ''), skills: (m) => (m.skills || []).join(', '),
  ...Object.fromEntries(EXTRA_KINDS.map((k) => [k, (m) => displayValue(k, m[k])])),
};

export async function exportMembers(filters = {}, sections = SECTIONS) {
  const [members, { member }] = await Promise.all([rpc('admin_export', { p_filters: used(filters), p_columns: sections.length < SECTIONS.length ? `Columns: ${sections.join(', ') || 'names only'}` : '' }), me()]);
  const fields = FIELDS.filter((f) => f.name !== 'fullName' && sections.includes(f.section) && !['photo', 'moreJobs', 'institution', 'birthday'].includes(f.name));
  return {
    count: members.length, by: member.fullName, at: new Date().toISOString(),
    columns: [{ label: 'Member ID' }, { label: 'Full name' }, { label: 'Status' }, ...fields.map((f) => ({ label: f.label, type: f.type === 'date' ? 'date' : 'text' })), { label: 'Member since', type: 'date' }],
    rows: members.map((m) => [m.memberNo, m.fullName, STATUS_LABEL[m.status], ...fields.map((f) => EXPORT_VALUE[f.name]?.(m) ?? m[f.name] ?? ''), m.verifiedAt || '']),
  };
}

/* ---------- requests ---------- */

export const listRequests = () => rpc('admin_requests');

const card = (id) => rpc('admin_review_registration', { p_request: id });
/** Which file belongs to a request that is open on this page. */
const seen = new Map();

/** The link to the photo works for one minute. Opening it is recorded. */
export async function reviewRegistration(id) {
  const { path, ...rest } = await card(id), image = (await signedLinks('id-cards', [path], { seconds: 60 })).get(path);
  if (!image) throw new AppError('The ID card photo could not be opened. Please try again.');
  seen.set(id, path);
  return { image, ...rest }; // at, member, batches, matches, canJoin
}

export async function askNewCard(id, reason) {
  const note = clean(reason).slice(0, 300);
  if (!note) stopOn({ note: 'Say what the person should change' });
  const r = (await listRequests()).open.find((x) => x.id === id && x.type === 'registration');
  if (!r) throw new AppError('This request has already been handled.', 'not_found');
  const path = seen.get(id) || (r.hasCard ? (await card(id)).path : '');
  await rpc('admin_ask_new_card', { p_member: r.memberId, p_note: note });
  if (path) await removeFiles('id-cards', [path]);
}

/**
 * `batchNumber`: the batch the administrator confirmed. Without it the database takes the one the person typed.
 * `joinId`: the existing record of this person. Its details and member ID go to the new login, together with the approval or not at all.
 */
export async function resolveRequest(id, approve, { memberId, cardChecked, batchNumber, joinId } = {}) {
  await removeListed(await rpc('admin_resolve_request', { p_request: id, p_approve: approve, p_member: memberId || null, p_card_checked: cardChecked === true, p_batch: batchNumber ? String(batchNumber) : null, p_join: joinId || null }));
}

/**
 * Requests that were not accepted, 25 on a page: { total, page, pages, photosLate, items }. The photo of a cancelled registration is kept
 * until `photoUntil`, and a timer in the database deletes it then. Opening this list deletes the old ones too, in case the timer stopped.
 */
export const listCancelled = async (page = 1) => { clearCards(); return rpc('admin_cancelled', { p_page: page }); };
/** Takes a cancel back: the same request is open again. Without the photo the person is asked for a new one. */
export const reopenRequest = (id) => rpc('admin_reopen_request', { p_request: id });
/** Takes a cancel back and approves, in one step or not at all. The same choices as resolveRequest(). */
export async function reconfirmRequest(id, { memberId, cardChecked, batchNumber, joinId } = {}) {
  await removeListed(await rpc('admin_reconfirm_request', { p_request: id, p_member: memberId || null, p_card_checked: cardChecked === true, p_batch: batchNumber ? String(batchNumber) : null, p_join: joinId || null }));
}
/** Removes one entry of that list for good. For a registration that was never approved, the record, the login and the photo go too. Never a member. */
export async function removeCancelled(id) { await removeListed(await rpc('admin_remove_cancelled', { p_request: id })); }
/** Are the emails to administrators on, and did the last ones leave? { on, today, daily, failed, lastAt } */
export const noticeState = () => rpc('admin_notice_state');

/* ---------- import ---------- */

const toRecords = (rows, mapping) => rows.map((cells) => Object.fromEntries(mapping.map((name, i) => [name, cells[i] ?? '']).filter(([name]) => name)));

async function check(rows, mapping) {
  const fields = mapping.filter(Boolean);
  if (!fields.includes('fullName')) throw new AppError('Match one column to Full name before continuing.');
  if (new Set(fields).size !== fields.length) throw new AppError('Two columns are matched to the same field. Change one of them.');
  const [data, options] = await Promise.all([rpc('admin_import_context'), formOptions()]);
  return { options, results: analyse(toRecords(rows, mapping), { ...options, members: data.members, batches: data.batches, settings: { industries: data.industries, programs: PROGRAMS } }) };
}
export const previewImport = async (rows, mapping) => (await check(rows, mapping)).results;

/** Checks everything again before saving, so a stale preview cannot create duplicates. */
export async function commitImport(rows, mapping, includeReview) {
  const { options, results } = await check(rows, mapping);
  const take = results.filter((r) => r.status === 'ready' || (r.status === 'review' && includeReview.includes(r.row))), saved = new Map();
  for (let i = 0; i < take.length; i += 100) {
    const part = take.slice(i, i + 100);
    const answer = await rpc('admin_add_members', { p_rows: part.map((r) => { const m = { ...r.values, jobs: jobsFromColumns(r.values) }; linkNames(options, m); return m; }) })
      .catch((e) => part.map(() => ({ reason: e.message }))); // the parts before this one are saved, so the list still says what happened
    part.forEach((r, n) => saved.set(r.row, answer[n]));
  }
  return results.map((r) => {
    const s = saved.get(r.row);
    if (s?.memberNo) return { ...r, imported: true, memberNo: s.memberNo };
    return { ...r, imported: false, reason: s?.reason || Object.values(r.errors).join('; ') || `Possible duplicate: same ${r.duplicate.kind} as ${r.duplicate.with}` };
  });
}

/* ---------- duplicates ---------- */

export const duplicates = () => rpc('admin_duplicates');
export const mergeMembers = (keep, drop) => rpc('admin_merge_members', { p_keep: keep, p_drop: drop });
export const dismissDuplicate = (pair) => { const [a, b] = pair.split('|'); return rpc('admin_dismiss_duplicate', { p_a: a, p_b: b }); };

/* ---------- batches and companies ---------- */

export const listBatches = async () => ({ programs: PROGRAMS, batches: await rpc('admin_batches') });

export async function saveBatch(id, form) {
  const errors = {}, dates = {}, number = id ? '' : batchKey(form.number);
  if (!id && !number) errors.number = 'Enter a batch such as 11 or B1S3';
  if (form.program && !PROGRAMS.includes(form.program)) errors.program = 'Choose a program';
  for (const f of ['startDate', 'completionDate', 'closingDate']) {
    dates[f] = form[f] ? parseDate(form[f]) : '';
    if (dates[f] === null) errors[f] = 'Enter a valid date';
  }
  if (dates.startDate && dates.completionDate && dates.completionDate < dates.startDate) errors.completionDate = 'This is before the starting date';
  stopOn(errors);
  return { members: await rpc('admin_save_batch', { p_batch: id || null, p: { number: String(number), program: form.program || '', session: clean(form.session), ...dates } }) };
}
export const deleteBatch = (id) => rpc('admin_delete_batch', { p_batch: id });

export async function listCompanies() {
  const [companies, options] = await Promise.all([rpc('admin_companies'), formOptions()]);
  return { industries: options.shared.industry, companies };
}

/** Renaming to a name that already exists merges the two companies. */
export async function saveCompany(id, form) {
  const name = clean(form.name).slice(0, 100);
  if (!name) stopOn({ name: 'Enter the company name' });
  if (!id) {
    const twin = mainName(await formOptions(), 'company', name);
    if (twin) throw new AppError('This company already exists.', 'duplicate', { name: `Already in the list as ${twin}` });
  }
  return rpc('admin_save_company', { p_company: id || null, p_name: name, p_industry: form.industry || '' });
}
export const deleteCompany = (id) => rpc('admin_delete_company', { p_company: id });

/* ---------- lists and similar names ---------- */

export const listEntries = (kind) => rpc('admin_entries', { p_kind: kind });

/** Renaming to a name that exists merges the two entries. */
export async function renameEntry(kind, from, input) {
  const to = checkName(input, 'name'), merged = names(await formOptions(), kind).some((n) => n !== from && plainKey(n) === plainKey(to));
  return { name: await rpc('admin_rename_entry', { p_kind: kind, p_from: from, p_to: to }), merged };
}
export const deleteEntry = (kind, name) => rpc('admin_delete_entry', { p_kind: kind, p_name: name });

export async function nameGroups(kind) {
  const all = await rpc('admin_names');
  if (!all[kind]) throw new AppError('Unknown list.');
  const found = Object.fromEntries(Object.entries(all).map(([k, list]) => [k, similarGroups(k, list)]));
  const order = ['company', 'designation', 'department', 'office', 'city', 'country', 'degree', 'subject', 'institute', 'skill'];
  return { groups: found[kind], kinds: order.map((k) => ({ kind: k, label: LIST_LABEL[k], open: found[k].length })), aliases: all[kind].aliases };
}
export const combineNames = (kind, list, main) => rpc('admin_combine_names', { p_kind: kind, p_names: list, p_main: main });
export const keepApart = (kind, list) => rpc('admin_keep_apart', { p_kind: kind, p_names: list });
export const undoAlias = async (kind, other) => ({ restored: await rpc('admin_undo_alias', { p_kind: kind, p_other: other }) });

/* ---------- roles, settings, audit ---------- */

export const listUsers = () => rpc('admin_users');

export async function setRole(memberId, role) {
  if (!Object.values(ROLE).includes(role)) throw new AppError('Unknown role.');
  const u = (await listUsers()).find((x) => x.memberId === memberId);
  if (!u) throw new AppError('This person has not registered yet.');
  if (u.role !== role) await rpc('admin_set_role', { p_user: u.userId, p_role: role });
}

/** For "Add administrator": everyone in the records, also without a login. Nothing is sent for a text that is too short. */
export async function findPeople(q) {
  const text = clean(q);
  return text ? rpc('admin_find_people', { p_q: text }) : { total: 0, items: [] };
}
export const listPlanned = () => rpc('admin_planned');
/** Notes a role for someone without an approved login. After the claim a Main Admin confirms it with setRole(). An empty role takes the note back. */
export const planRole = (memberId, role) => rpc('admin_plan_role', { p_member: memberId, p_role: role || '' });

export async function getSettings() {
  const [s] = await table('platform_settings?select=*');
  return { programs: PROGRAMS, memberExport: s.member_export, career: { entryFrom: s.career_entry_from, midFrom: s.career_mid_from, seniorFrom: s.career_senior_from } };
}

export async function saveSettings(form) {
  const [a, b, c] = [form.entryFrom, form.midFrom, form.seniorFrom].map(Number);
  if (!(a > 0 && a < b && b < c)) stopOn({ seniorFrom: 'The three values must increase from left to right' });
  const saved = await table('platform_settings?id=is.true', { method: 'PATCH', body: { career_entry_from: a, career_mid_from: b, career_senior_from: c, member_export: !!form.memberExport } });
  if (!saved.length) throw new AppError('Your admin level does not allow this. Ask a Main Admin.', 'forbidden');
}

export const auditLog = (q = '') => rpc('admin_audit', { p_q: q });
