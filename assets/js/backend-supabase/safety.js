/**
 * Safety: accepting the terms, blocking a member, and reports about members, photos and posts.
 * The database keeps the rules. A reported or blocked person never learns who it was.
 */
import { REPORT_KINDS, REPORT_OUTCOMES, REPORT_REASONS, TERMS } from '../config.js';
import { clean } from '../core/format.js';
import { AppError, removeListed, rpc, signedLinks, stopOn } from './client.js';
import { me } from './members.js';
import { needId } from './shared.js';

const GONE = 'This is no longer available.';

export async function acceptTerms() {
  await rpc('accept_terms', { p_version: TERMS.version });
  await me(); // the next save asks this page first
}

export const block = (id) => rpc('block_member', { p_member: needId(id, 'This profile is not available.') });
export const unblock = (id) => rpc('unblock_member', { p_member: id });
/** Only the own list. Nobody can see who has blocked them. */
export const blocked = () => rpc('my_blocks');

export async function report({ kind, id, reason, note }) {
  if (!Object.hasOwn(REPORT_KINDS, kind)) throw new AppError(GONE, 'not_found');
  const errors = {}, text = clean(note).slice(0, 500);
  if (!Object.hasOwn(REPORT_REASONS, reason || '')) errors.reason = 'Choose a reason';
  if (reason === 'other' && text.length < 5) errors.note = 'Tell the administrator what is wrong';
  stopOn(errors);
  await rpc('send_report', { p_kind: kind, p_target: needId(id, GONE), p_reason: reason, p_note: text });
}

/** Only the reports this administrator may decide. */
export async function reports() {
  const r = await rpc('admin_reports'), map = await signedLinks('gallery', r.open.flatMap((x) => [x.small, x.path]));
  return { ...r, open: r.open.map(({ path, small, ...x }) => ({ ...x, thumb: map.get(small) || map.get(path) || '' })) };
}

/** Closes every open report about the same thing. Removing and deactivating happen in the same step, or not at all. */
export async function decide(id, outcome, answer = '') {
  if (!Object.hasOwn(REPORT_OUTCOMES, outcome || '')) throw new AppError('Choose what you did.');
  await removeListed(await rpc('admin_decide_report', { p_report: id, p_outcome: outcome, p_answer: clean(answer).slice(0, 300) }));
}
