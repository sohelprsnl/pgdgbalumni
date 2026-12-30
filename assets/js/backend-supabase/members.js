/** Functions for members. The database has already left out everything the person may not see. */
import { LIMITS, PERMISSIONS, ROLE, STATUS } from '../config.js';
import { toCsv } from '../core/csv.js';
import { CATEGORIES, CATEGORY, FIELD, SELF_EDITABLE, completion, isFilled } from '../core/fields.js';
import { batchGroup, compareBatch, displayValue } from '../core/format.js';
import { nearNames } from '../core/names.js';
import { followNumber } from '../core/whatsapp.js';
import { CAREER_STAGES } from '../backend/search.js';
import { hasCompleted, shares } from '../backend/visibility.js';
import { AppError, removeFiles, rpc, session, shrink, smallPath, toBlob, upload, withPhotos } from './client.js';
import { checkLists, checkName, cleanPatch, formOptions, linkNames, mainName, names, needId } from './shared.js';

/* ---------- own profile ---------- */

/** The small copy of a profile picture: 168 x 216, sharp enough for the largest picture in a list on a phone. */
const SMALL_WIDTH = 168;

let last = null;

export async function me() {
  const r = await rpc('my_profile');
  if (!r.member) { // no profile, or one that was declined or deactivated
    session.clear();
    throw new AppError('Your session has ended. Please log in again.', 'unauthenticated');
  }
  const member = { ownProgram: '', ...r.member, visibility: r.visibility, consents: r.consents }, verified = r.status === STATUS.VERIFIED;
  const sharing = Object.fromEntries(CATEGORIES.map((c) => [c.key, { on: shares(member, c.key), wanted: r.visibility[c.key] === true, completed: hasCompleted(member, c.key), consentAt: r.consents[c.key] || null }]));
  const done = completion(member);
  await withPhotos([member]);
  last = {
    member, email: r.email, role: r.role, isOwner: r.isOwner === true, isProtected: r.isProtected === true, verified, sharing, completion: done,
    isAdmin: verified && r.role !== ROLE.MEMBER, can: verified ? PERMISSIONS[r.role] || [] : [],
    idCardSent: r.idCardSent, idCardNote: r.idCardNote, deletionRequested: r.deletionRequested, termsDue: r.termsDue,
  };
  return last;
}
/** What this person may do, for a menu or a button. The database checks each action itself. */
export const may = async (permission) => (last || await me()).can.includes(permission);

/** Before saving a profile, sending photos and posting. The database checks it too, but this comes before a file is sent. */
export async function needTerms() {
  if (last?.termsDue === false || !(await me()).termsDue) return;
  throw new AppError('Please accept the Terms of use first. Reload the page to see them.', 'terms');
}

export async function updateMe(patch) {
  const [now, options] = await Promise.all([me(), formOptions()]), { member } = now, { photo, ...rest } = patch;
  await needTerms();
  const values = cleanPatch(rest, SELF_EDITABLE);
  checkLists(options, values);
  linkNames(options, values);
  followNumber(member, values);
  if (patch.statedYears === 0) values.statedYears = 0;
  const path = `${member.id}/avatar.jpg`;
  if (photo?.startsWith('data:')) {
    const picture = toBlob(photo), small = await shrink(picture, SMALL_WIDTH);
    await Promise.all([upload('avatars', path, picture, { replace: true }), upload('avatars', smallPath(path), small, { replace: true })]);
    values.photo = path;
  }
  if (photo === '') values.photo = '';
  await rpc('update_my_profile', { p: values });
  if (photo === '' && member.photo) await removeFiles('avatars', [path, smallPath(path)]);
  return me();
}

export async function updateVisibility(wanted) {
  await rpc('set_my_visibility', { p: Object.fromEntries(Object.entries(wanted).filter(([k]) => CATEGORY[k]).map(([k, v]) => [k, v === true])) });
  return me();
}

export const requestDeletion = (reason, photos = false) => rpc('request_deletion', { p_reason: String(reason || '').trim().slice(0, 500), p_photos: photos === true });
export const cancelDeletion = () => rpc('cancel_deletion');
export async function deactivateMe() {
  await rpc('deactivate_me');
  session.clear();
}

/* ---------- directories ---------- */

const used = (filters) => Object.fromEntries(Object.entries(filters || {}).filter(([, v]) => isFilled(v)).map(([k, v]) => [k, String(v)]));

export async function directory({ filters = {}, page = 1 } = {}) {
  const r = await rpc('directory_search', { p_filters: used(filters), p_sort: filters.sort || 'name', p_page: page, p_size: LIMITS.pageSize });
  await withPhotos(r.items, { small: true });
  return r;
}

export const filterOptions = async () => ({ ...(await rpc('filter_options')), careers: CAREER_STAGES });

export async function profile(id) {
  const r = await rpc('view_profile', { p_member: needId(id, 'This profile is not available.') });
  await withPhotos([r.view]);
  return { ...r, locked: r.locked.filter((key) => CATEGORY[key]).map((key) => ({ key, label: CATEGORY[key].label })) };
}

export async function groups(kind) {
  const r = await rpc('directory_groups', { p_kind: kind });
  await withPhotos(r.groups.flatMap((g) => g.members), { small: true });
  // The first 50 members of a group arrive. The length says how many there are, and the directory shows the rest.
  for (const g of r.groups) g.members.length = g.count;
  if (kind === 'batch') r.groups.sort((a, b) => (batchGroup(a.name) === batchGroup(b.name) ? compareBatch(a.name, b.name) : compareBatch(b.name, a.name)));
  return r;
}

export async function home() {
  const r = await rpc('member_home');
  await withPhotos([...r.joined, ...r.updated].map((x) => x.view), { small: true });
  return r;
}

/** Contact details and other sensitive values never arrive here. */
export async function exportDirectory(filters) {
  const rows = await rpc('directory_export', { p_filters: used(filters) });
  const columns = CATEGORIES.filter((c) => !c.sensitive && c.key !== 'photo').flatMap((c) => c.fields).filter((f) => rows.some((v) => isFilled(v[f])));
  return { count: rows.length, csv: toCsv(['Full name', ...columns.map((n) => FIELD[n].label)], rows.map((v) => [v.fullName, ...columns.map((n) => displayValue(n, v[n]))])) };
}

/* ---------- shared lists ---------- */

export { formOptions };

/** Returns { value, added } or, when something close exists and `anyway` is not set, { similar }. */
export async function addOption(kind, input, anyway = false) {
  const value = checkName(input, 'value'), options = await formOptions(), hit = mainName(options, kind, value);
  if (hit) return { value: hit, added: false };
  const similar = nearNames(kind, names(options, kind), value);
  if (similar.length && !anyway) return { similar };
  return rpc('add_list_entry', { p_kind: kind, p_name: value, p_anyway: true });
}
