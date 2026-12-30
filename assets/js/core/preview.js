/**
 * What other members see of the own profile. Pure functions.
 * It must give the same as project() in backend/visibility.js for a member who shares every detail too. tests.js compares the two.
 */
import { CATEGORIES, isFilled } from './fields.js';
import { withoutResults } from './history.js';

/** `view` is the own profile, `sharing` comes from api.members.me(). */
export function previewOf(view, sharing) {
  const visible = CATEGORIES.filter((c) => sharing[c.key]?.on), out = { id: view.id, fullName: view.fullName, isSelf: false, visible: visible.map((c) => c.key) };
  for (const f of visible.flatMap((c) => c.fields)) if (isFilled(view[f])) out[f] = view[f];
  if (out.education && !out.visible.includes('educationResult')) out.education = withoutResults(out.education);
  if (view.role) out.role = view.role;
  if (out.whatsapp && view.whatsappStatus) out.whatsappStatus = view.whatsappStatus;
  return out;
}

/** The stage comes from the kind of employment or the experience, so it shows only when that detail is shared. */
export const previewStage = (stage, view, seen) => (['Business Owner', 'Entrepreneur'].includes(view.employmentType) ? seen.employmentType : isFilled(seen.experienceYears)) ? stage : null;

/** Only details that are filled in: { shared: [category], hidden: [category] }. */
export function sharingLists(sharing) {
  const filled = CATEGORIES.filter((c) => sharing[c.key]?.completed);
  return { shared: filled.filter((c) => sharing[c.key].on), hidden: filled.filter((c) => !sharing[c.key].on) };
}
