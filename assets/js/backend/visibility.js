/**
 * Reciprocal, field-level visibility.
 *
 * A viewer sees a category of another member's profile only when ALL hold:
 *   1. the viewer is a verified, active member
 *   2. the other member is verified and active (listed)
 *   3. the other member has completed the category and shares it
 *   4. the viewer has completed the same category and shares it too
 *   5. for sensitive categories, "shares" also needs a recorded consent, on both sides
 *   6. a category that needs another one (age needs the birth year) shows only while both are shared
 *   7. for the lists that few people have (`switchOnly`, such as publications), the viewer needs the switch on but no entry
 * The name is always visible between verified members. Members always see their own data.
 *
 * A Main Admin (`main`) keeps the overview: the categories that are on at first and not sensitive need not be shared
 * by the Main Admin (4), and profiles that nobody has claimed are listed with exactly these categories. Contact
 * details and other sensitive ones follow the rule above, and stay in the Admin panel for unclaimed profiles.
 *
 * Everything members see passes through project(). Hidden values are left out of
 * the result entirely: they are not blanked in the UI after the fact.
 * supabase/migrations implements the same rule in SQL for production.
 */
import { STATUS } from '../config.js';
import { CATEGORIES, CATEGORY, isFilled, completion } from '../core/fields.js';
import { withoutResults } from '../core/history.js';

export const isListed = (m) => m?.status === STATUS.VERIFIED;

export const hasCompleted = (member, key) => (key === 'educationResult' ? (member.education || []).some((e) => isFilled(e.result)) : CATEGORY[key].fields.some((f) => isFilled(member[f])));

export function shares(member, key) {
  const cat = CATEGORY[key];
  if (member.visibility?.[key] !== true) return false;
  if (cat.sensitive && !member.consents?.[key]) return false;
  if (cat.needs && !shares(member, cat.needs)) return false;
  return hasCompleted(member, key);
}

const isOrdinary = (key) => CATEGORY[key].on && !CATEGORY[key].sensitive;
const opens = (viewer, key, main) => shares(viewer, key) || (CATEGORY[key].switchOnly && viewer.visibility?.[key] === true) || (main && isOrdinary(key));

export function canView(viewer, target, key, main = false) {
  if (viewer.id === target.id) return true;
  if (!isListed(viewer)) return false;
  if (main && target.status === STATUS.UNCLAIMED) return isOrdinary(key) && hasCompleted(target, key);
  return isListed(target) && shares(target, key) && opens(viewer, key, main);
}

/** The only shape in which one member's data reaches another member. */
export function project(viewer, target, main = false) {
  const view = {
    id: target.id,
    fullName: target.fullName,
    isSelf: viewer.id === target.id,
    visible: [],
    /** Coarse band only. The exact figure would hint at which hidden fields exist. */
    completionBand: completion(target).percent >= 80 ? 'complete' : 'partial',
    ...(target.status === STATUS.UNCLAIMED ? { unclaimed: true } : {}),
  };
  for (const cat of CATEGORIES) {
    if (!canView(viewer, target, cat.key, main)) continue;
    view.visible.push(cat.key);
    for (const f of cat.fields) if (isFilled(target[f])) view[f] = target[f];
  }
  if (view.education && !view.visible.includes('educationResult')) view.education = withoutResults(view.education);
  if (view.whatsapp && target.whatsappStatus) view.whatsappStatus = target.whatsappStatus; // only together with the number
  return view;
}

/**
 * LOCAL CHECK ONLY. Every value of a record, for the administrator who compares the
 * app with the original workbooks. Used only when the state is a local data set.
 */
export function openView(viewer, target) {
  const all = { ...target, visible: CATEGORIES.map((c) => c.key) };
  const view = { ...project(viewer, target), visible: all.visible };
  for (const f of CATEGORIES.flatMap((c) => c.fields)) if (isFilled(target[f])) view[f] = target[f];
  if (target.whatsappStatus) view.whatsappStatus = target.whatsappStatus;
  return view;
}

/** Categories the viewer could unlock by completing and sharing their own. */
export function lockedFor(viewer, main = false) {
  return CATEGORIES.filter((c) => !opens(viewer, c.key, main)).map((c) => ({
    key: c.key,
    label: c.label,
    reason: c.switchOnly || hasCompleted(viewer, c.key) ? 'not_shared' : 'not_completed',
  }));
}

export const defaultVisibility = () => Object.fromEntries(CATEGORIES.map((c) => [c.key, c.on]));
