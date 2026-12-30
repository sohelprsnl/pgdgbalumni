/**
 * Login, registration, claiming and passwords with Supabase Auth.
 * Codes go to the email address. A mobile number works for claiming only after an SMS service is connected.
 *
 * A "ticket" is a step that waits for a code. It lives in this page only, together with a session
 * that is not saved until the step is finished.
 */
import { STATUS, TERMS } from '../config.js';
import { BATCH_HELP, checkField, clean, findBatch, isEmail, normEmail, passwordProblem, studentKey, tidySection } from '../core/format.js';
import { AppError, auth, rpc, session, stopOn, toBlob, toSession, upload } from './client.js';

const tickets = new Map();
const open = (step) => { const id = crypto.randomUUID(); tickets.set(id, step); return id; };
function step(ticket, ...purposes) {
  const t = tickets.get(ticket);
  if (!t || !purposes.includes(t.purpose)) throw new AppError('This step has expired. Start again.', 'expired');
  return t;
}
const verify = async (type, email, code) => {
  if (!/^\d{6}$/.test(clean(code))) throw new AppError('Enter the 6 digits from the email.', 'wrong_code', { code: 'Enter the 6 digits' });
  return auth('verify', { type, email, token: clean(code) });
};
const updateUser = (token, change) => auth('user', change, { token, method: 'PUT' });
/** Choosing the password that is already set is fine when a step is repeated. */
const setPassword = async (token, change) => { try { await updateUser(token, change); } catch (e) { if (e.code !== 'same_password') throw e; } };
const signOut = (token) => auth('logout?scope=local', undefined, { token }).catch(() => {});

function assertPassword(password, confirm) {
  const problem = passwordProblem(password) || (password !== confirm ? 'The two passwords do not match' : '');
  if (problem) throw new AppError(problem, 'invalid', { password: problem });
}

/* ---------- login ---------- */

/** Saves the session when the account can be used. Finishes a registration that stopped after the email was verified. */
async function enter(answer, form) {
  const token = answer.access_token, s = toSession(answer);
  let profile = await rpc('my_profile', {}, { token });
  if (profile.status === 'none') {
    const waiting = form || answer.user.user_metadata?.registration;
    if (!waiting) {
      await signOut(token);
      throw new AppError('This login has no profile yet. Claim your profile, or register.', 'inactive');
    }
    await finishRegistration(s, waiting);
    profile = await rpc('my_profile', {}, { token });
  }
  if ([STATUS.DEACTIVATED, STATUS.REJECTED].includes(profile.status)) {
    await signOut(token);
    throw new AppError('This account is not active. Contact the administrator.', 'inactive');
  }
  session.set(s);
  return profile;
}

export async function login(input, password) {
  const email = normEmail(input);
  if (!isEmail(email) || !password) throw new AppError('The email or password is not correct.', 'bad_credentials');
  let answer;
  try {
    answer = await auth('token?grant_type=password', { email, password });
  } catch (e) {
    if (e.code !== 'email_not_confirmed') throw e;
    await auth('resend', { type: 'signup', email });
    return { next: 'verify_email', ticket: open({ purpose: 'signup', email }), email };
  }
  await enter(answer);
  return { next: 'home' };
}

export async function logout() {
  const s = session.get();
  session.clear();
  if (s) await signOut(s.access_token);
}

/** For a new account, and for a new address that was chosen while claiming. */
export async function verifyEmail(ticket, code) {
  const t = step(ticket, 'signup', 'known', 'email_change');
  t.answer ||= await verify(t.purpose === 'known' ? 'email' : t.purpose, t.email, code); // a repeated try does not need a second code
  const { status } = await enter(t.answer, t.form);
  tickets.delete(ticket);
  return { status };
}

export async function resendCode(ticket) {
  const t = step(ticket, 'signup', 'known', 'email_change', 'claim', 'deletion', 'reset');
  if (['claim', 'known', 'deletion'].includes(t.purpose)) await auth('otp', { email: t.email, create_user: true });
  else if (t.purpose === 'reset') await auth('recover', { email: t.email });
  else await auth('resend', { type: t.purpose, email: t.email });
  return { ticket };
}

/* ---------- registration ---------- */

const isCardPhoto = (v) => typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 1.5e6;
const NO_CARD = 'Add a photo of your ID card';
const sendCard = (s, image, token) => upload('id-cards', `${s.user.id}/card.jpg`, toBlob(image), { token, replace: true });

export async function register(form) {
  const errors = {}, values = {};
  for (const [key, field] of [['fullName', 'fullName'], ['email', 'personalEmail'], ['mobile', 'mobile']]) {
    const { value, error } = checkField(field, form[key]);
    values[key] = value;
    if (error || !value) errors[key] = error || 'This is required';
  }
  // A batch that is not in the list is accepted. It waits with the request until an administrator approves the person.
  const batch = findBatch((await publicOptions()).batches.map((b) => b.number), form.batchNumber);
  if (!batch) errors.batchNumber = clean(form.batchNumber) ? BATCH_HELP : 'This is required';
  // The database uses the batch code that already holds it, such as B3S2.
  const section = form.program === 'SEIP' ? tidySection(form.section) : '';
  if (!form.program) errors.program = 'This is required';
  if (form.program === 'SEIP' && !section) errors.section = 'This is required';
  const student = checkField('rollNumber', form.studentId);
  if (student.error) errors.studentId = student.error;
  const pw = passwordProblem(form.password);
  if (pw) errors.password = pw;
  if (form.password !== form.confirm) errors.confirm = 'The two passwords do not match';
  if (!isCardPhoto(form.idCard)) errors.idCard = NO_CARD;
  if (!form.consent) errors.consent = 'Please agree before creating an account';
  stopOn(errors);

  // Kept with the login until the email is verified, so the person can also finish on another day or device.
  const registration = { fullName: values.fullName, mobile: values.mobile, batchNumber: batch.number, program: form.program, section, studentId: student.value || '', terms: TERMS.version };
  const user = await auth('signup', { email: values.email, password: form.password, data: { registration } });
  // The email has a login already, for example from a claim that found no profile. A code shows that it is the same person.
  // Then a login without a profile goes on with this registration, and someone with a profile is simply logged in.
  const known = user.identities?.length === 0;
  if (known) await auth('otp', { email: values.email, create_user: false });
  return { ticket: open({ purpose: known ? 'known' : 'signup', email: values.email, form: { ...registration, idCard: form.idCard, password: form.password } }), email: values.email };
}

async function finishRegistration(s, form) {
  const token = s.access_token;
  // Someone who registered twice before verifying gets what they typed last.
  if (form.password) await setPassword(token, { password: form.password });
  if (form.idCard) await sendCard(s, form.idCard, token);
  try {
    // No section at all: a registration that began before version 1.14.0. The database lets it finish.
    await rpc('register_profile', { p_name: form.fullName, p_mobile: form.mobile, p_batch: String(form.batchNumber), p_program: form.program || null, p_student_id: form.studentId || null, p_section: form.section ?? null }, { token });
  } catch (e) {
    if (e.code !== 'duplicate') throw e;
    await rpc('claim_profile', {}, { token }); // the verified email belongs to a record that is waiting: it is the same person
  }
  // The tick in the form counts for the terms of that day. When they have changed since, the next page asks again.
  if (form.terms) await rpc('accept_terms', { p_version: form.terms }, { token }).catch(() => {});
  await updateUser(token, { data: { registration: null } }).catch(() => {});
}

/** For someone who waits for approval: sends the photo, or replaces it with a clearer one. */
export async function submitIdCard(image) {
  if (!isCardPhoto(image)) stopOn({ idCard: NO_CARD });
  const s = session.get();
  if (!s) throw new AppError('Your session has ended. Please log in again.', 'unauthenticated');
  await sendCard(s, image);
  await rpc('id_card_sent').catch(() => {}); // tells the administrators. The photo has arrived in any case
}

/* ---------- claiming an existing profile ---------- */

/**
 * For someone who forgot which email is in the record. Returns the masked addresses of unclaimed profiles with this Student ID, at most three.
 * The database makes them and limits the tries, so the full address never comes here.
 */
export async function findByStudentId(input) {
  const id = studentKey(input);
  if (id.length < 3 || id.length > 30) stopOn({ studentId: 'Enter your complete Student ID' });
  return rpc('find_by_student_id', { p_student_id: id }, { token: null });
}

export async function startClaim(identifier) {
  const email = normEmail(identifier);
  if (!String(identifier).includes('@')) throw new AppError('Codes by SMS are not available yet. Enter your email address, or ask an administrator for help below.');
  if (!isEmail(email)) throw new AppError('Enter a complete email address.');
  await auth('otp', { email, create_user: true });
  return { ticket: open({ purpose: 'claim', email }), to: email };
}

export async function verifyClaim(ticket, code) {
  const t = step(ticket, 'claim');
  t.answer ||= await verify('email', t.email, code);
  let found;
  try { found = await rpc('claim_preview', {}, { token: t.answer.access_token }); } catch (e) {
    if (e.code !== 'not_found') throw e;
    await signOut(t.answer.access_token);
    throw new AppError('Your code is correct, but no waiting profile uses this email. Go back to login and choose Register, or ask an administrator for help.', 'not_found');
  }
  return { ...found, email: t.email };
}

export async function completeClaim(ticket, { email, password, confirm }) {
  const t = step(ticket, 'claim'), token = t.answer?.access_token, wanted = normEmail(email);
  if (!token) throw new AppError('This step has expired. Start the claim again.', 'expired');
  if (!isEmail(wanted)) stopOn({ email: 'Enter a valid email address' });
  assertPassword(password, confirm);
  await setPassword(token, { password });
  if (wanted !== t.email) await updateUser(token, { email: wanted }); // sends a code to the new address
  await rpc('claim_profile', {}, { token });
  session.set(toSession(t.answer));
  tickets.delete(ticket);
  return wanted === t.email ? { next: 'home' } : { next: 'verify_email', email: wanted, ticket: open({ purpose: 'email_change', email: wanted }) };
}

async function askHelp(call, { name, batchNumber, contact, message }) {
  const errors = {}, email = normEmail(contact);
  if (clean(name).length < 2) errors.name = 'Enter your full name';
  if (!isEmail(email)) errors.contact = 'Enter an email address where we can reach you';
  stopOn(errors);
  await rpc(call, { p_name: clean(name), p_batch: String(batchNumber || ''), p_contact: email, p_message: clean(message) }, { token: null });
}

export const requestClaimHelp = (form) => askHelp('ask_claim_help', form);

/* ---------- deletion without a login ---------- */

/** The answer is the same for every address, so nobody can find out who is in the records. */
export async function startDeletion(input) {
  const email = normEmail(input);
  if (!isEmail(email)) stopOn({ email: 'Enter a valid email address' });
  await auth('otp', { email, create_user: true });
  return { ticket: open({ purpose: 'deletion', email }), to: email };
}

/** Sends the request for the login of this address, or for the one unclaimed record with it. Nobody is logged in afterwards. */
export async function finishDeletion(ticket, code, { reason = '', photos = false } = {}) {
  const t = step(ticket, 'deletion');
  t.answer ||= await verify('email', t.email, code);
  const token = t.answer.access_token;
  let found;
  try {
    ({ found } = await rpc('finish_deletion', { p_reason: clean(reason).slice(0, 500), p_photos: photos === true }, { token }));
  } catch (e) {
    if (['offline', 'server', 'rate_limited'].includes(e.code)) throw e; // the same code can be sent again
    await signOut(token);
    tickets.delete(ticket);
    throw e;
  }
  await signOut(token);
  tickets.delete(ticket);
  if (!found) throw new AppError('Your code is correct, but no single record uses this email. Choose "Ask without one" below, and an administrator will help.', 'not_found');
}

/** For someone who cannot open the mailbox. An administrator finds out who it is. */
export const requestDeletionHelp = (form) => askHelp('ask_deletion_help', form);

/* ---------- passwords ---------- */

export async function startReset(input) {
  const email = normEmail(input);
  if (!isEmail(email)) throw new AppError('Enter a valid email address.');
  await auth('recover', { email });
  return { ticket: open({ purpose: 'reset', email }), to: email };
}

/** Checks the code before the person chooses a new password. */
export async function verifyReset(ticket, code) {
  const t = step(ticket, 'reset');
  t.answer ||= await verify('recovery', t.email, code);
}

export async function completeReset(ticket, { password, confirm }) {
  assertPassword(password, confirm);
  const t = step(ticket, 'reset');
  if (!t.answer) throw new AppError('This step has expired. Request a new code.', 'expired');
  await setPassword(t.answer.access_token, { password });
  await auth('logout?scope=global', undefined, { token: t.answer.access_token }).catch(() => {}); // whoever knew the old password is out
  tickets.delete(ticket);
}

export async function changePassword({ current, password, confirm }) {
  const s = session.get();
  if (!s) throw new AppError('Your session has ended. Please log in again.', 'unauthenticated');
  let answer;
  try {
    answer = await auth('token?grant_type=password', { email: s.user.email, password: current });
  } catch (e) {
    if (e.code === 'bad_credentials') throw new AppError('Your current password is not correct.', 'invalid', { current: 'Not correct' });
    throw e;
  }
  assertPassword(password, confirm);
  await updateUser(answer.access_token, { password });
  session.set(toSession(answer));
  await auth('logout?scope=others', undefined, { token: answer.access_token }).catch(() => {});
}

/** Lists needed by the public registration form. Holds no member data. */
export const publicOptions = () => rpc('public_options', {}, { token: null });
