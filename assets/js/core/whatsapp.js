/**
 * WhatsApp numbers. The app sends nothing by itself and asks no outside service about a number.
 * It only makes a link that opens WhatsApp when someone clicks it.
 *
 * A number is "not confirmed" until the member or an administrator says whether it is on WhatsApp.
 */
import { isPhone } from './format.js';

export const WA = Object.freeze({ YES: 'On WhatsApp', NO: 'Not on WhatsApp' });
export const waStatus = (m) => (m.whatsapp ? m.whatsappStatus || 'Not confirmed' : 'No number');

/** Empty when there is no usable number, or when it is marked as not on WhatsApp. */
export const waLink = (m) => (isPhone(m.whatsapp || '') && m.whatsappStatus !== WA.NO ? `https://wa.me/${m.whatsapp.slice(1)}` : '');

/** Copies the mobile number into an empty WhatsApp field, not confirmed. Copying never switches on sharing. */
export function fillWhatsApp(member) {
  if (member.whatsapp || !isPhone(member.mobile || '')) return;
  member.whatsapp = member.mobile;
  member.whatsappStatus = '';
  if (member.visibility) member.visibility.whatsapp = false;
  if (member.consents) delete member.consents.whatsapp;
}

/** Keeps number and status consistent. Call it before the new values are written to the member. */
export function followNumber(member, values) {
  const sent = 'whatsapp' in values && values.whatsapp !== (member.whatsapp || '');
  // A copy that nobody has confirmed or changed follows a corrected mobile number.
  if (!sent && 'mobile' in values && member.whatsapp && member.whatsapp === member.mobile && !member.whatsappStatus && !values.whatsappStatus) values.whatsapp = values.mobile;
  const number = 'whatsapp' in values ? values.whatsapp : member.whatsapp;
  if (!number || (number !== member.whatsapp && !('whatsappStatus' in values))) values.whatsappStatus = '';
}
