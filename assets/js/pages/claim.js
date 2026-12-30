import { api } from '../api.js';
import { $, html, render } from '../core/html.js';
import { batchLabel, maskEmail } from '../core/format.js';
import { onSubmit, options } from '../ui/components.js';
import { codeStep, mountAuth, passwordFields, verifyEmailStep } from '../ui/auth-layout.js';

const box = mountAuth('Claim your profile');
const steps = (n) => html`<ol class="steps" aria-label="Step ${n} of 3">${['Find', 'Verify', 'Password'].map((s, i) => html`<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'now' : ''}">${s}</li>`)}</ol>`;
const helpLink = html`<p class="small">Lost access to that email? <button class="link" data-help>Ask an administrator for help</button></p>`;
const wireHelp = () => $('[data-help]', box).addEventListener('click', helpStep);

if (new URLSearchParams(location.search).get('by') === 'id') idStep(); else findStep();

function findStep() {
  render(box, html`${steps(1)}<h1>Claim your profile</h1>
    <p class="muted">Many graduates are already listed. Enter the email you gave when you studied PGD-GB.</p>
    <form novalidate><div class="field"><label for="identifier">Email</label><input id="identifier" name="identifier" autocomplete="email" required></div>
    <button class="btn btn-primary btn-block">Send code</button></form>
    <p class="small"><button class="link" data-id>Forgot your email or mobile number?</button></p>${helpLink}<p class="small"><a href="login.html">Back to login</a></p>`);
  wireHelp();
  $('[data-id]', box).addEventListener('click', () => idStep());
  onSubmit($('form', box), (v) => sendCode(v.identifier));
}

async function sendCode(identifier) {
  const { ticket, to } = await api.auth.startClaim(identifier);
  codeStep(box, {
    ticket, to, title: 'Check your messages', extra: helpLink,
    text: `If an unclaimed profile uses ${to}, we have sent a code to it.`,
    onVerify: async (t, code) => passwordStep(t, await api.auth.verifyClaim(t, code)),
  });
  wireHelp();
}

/* ---------- with the Student ID ---------- */

const registerInstead = html`<p>Register for a new account. Your request goes to an administrator, together with any record that may already be yours. The administrator compares them, joins them if they belong to you, and approves your request.</p><a class="btn btn-block" href="register.html">Register</a>`;

function idStep() {
  render(box, html`${steps(1)}<h1>Find your profile with your Student ID</h1>
    <p class="muted">Use this if you have forgotten which email address or mobile number is in your record. We show you part of the email address, so you can recognise it.</p>
    <form novalidate><div class="field"><label for="studentId">Student ID (roll number)</label><input id="studentId" name="studentId" autocomplete="off" maxlength="30" required></div>
    <button class="btn btn-primary btn-block">Find my profile</button></form>
    <p class="small"><button class="link" data-back>Back</button></p>`);
  $('[data-back]', box).addEventListener('click', findStep);
  onSubmit($('form', box), async (v) => {
    const { emails } = await api.auth.findByStudentId(v.studentId);
    sessionStorage.setItem('pgdgb.studentId', v.studentId.trim()); // for the Register page, in this tab only
    if (emails.length) emailStep(emails); else nothingStep();
  });
}

function emailStep(emails) {
  render(box, html`${steps(1)}<h1>Do you know this email address?</h1>
    ${emails.map((e) => html`<p class="masked">${e}</p>`)}${emails.length > 1 ? html`<p class="muted small">More than one record has this Student ID.</p>` : ''}
    <p class="muted">If you can open this mailbox, enter the full address. We send a one-time code to it, and then you claim your profile.</p>
    <form novalidate><div class="field"><label for="email">Full email address</label><input id="email" name="email" type="email" autocomplete="email" required></div>
    <button class="btn btn-primary btn-block">Send code</button></form>
    <h2>You cannot open this mailbox?</h2>${registerInstead}
    <p class="small"><button class="link" data-back>Try another Student ID</button></p>`);
  $('[data-back]', box).addEventListener('click', idStep);
  onSubmit($('form', box), async (v) => {
    // Compared with what is on the page only, so this says nothing new.
    if (!emails.includes(maskEmail(v.email))) throw Object.assign(new Error('Please check the highlighted fields.'), { code: 'invalid', details: { email: `This does not fit ${emails.join(' or ')}` } });
    await sendCode(v.email);
  });
}

/** One text for an unknown number, a record without an email and a profile with a login. So nobody can test which numbers exist. */
function nothingStep() {
  render(box, html`<h1>No email address to show</h1>
    <p>We cannot show an email address for this Student ID. There can be three reasons:</p>
    <ul><li>The number is different in our records, or you are not listed yet.</li><li>Your record has no email address.</li><li>Your profile already has a login. Then <a href="login.html">log in</a>, or choose “Forgot your password?” there.</li></ul>
    <h2>None of this helps?</h2>${registerInstead}
    <p class="small"><button class="link" data-back>Try another Student ID</button></p>`);
  $('[data-back]', box).addEventListener('click', idStep);
}

function passwordStep(ticket, found) {
  render(box, html`${steps(3)}<h1>Welcome, ${found.fullName}</h1>
    <p class="muted">${found.batchNumber ? `${batchLabel(found)}. ` : ''}Create a password to finish. Your contact details stay hidden until you choose to share them.</p>
    <form novalidate><div class="field"><label for="email">Email for logging in</label><input id="email" name="email" type="email" autocomplete="username" value="${found.email}" required><p class="hint">If you change it, we send a code to the new address.</p></div>
    ${passwordFields()}<button class="btn btn-primary btn-block">Claim profile</button></form>`);
  onSubmit($('form', box), async (v) => {
    const r = await api.auth.completeClaim(ticket, v);
    if (r.next === 'verify_email') verifyEmailStep(box, r);
    else location.href = 'profile.html?edit=1';
  });
}

async function helpStep() {
  const { batches } = await api.auth.publicOptions();
  render(box, html`<h1>Ask for help with your claim</h1>
    <p class="muted">An administrator checks who you are, for example against your certificate, and then connects your profile to a new email.</p>
    <form novalidate>
      <div class="field"><label for="name">Full name</label><input id="name" name="name" autocomplete="name" maxlength="100"></div>
      <div class="field"><label for="batchNumber">Batch number</label><select id="batchNumber" name="batchNumber">${options(batches.map((b) => [b.number, batchLabel({ batchNumber: b.number, program: b.program })]), '', 'I am not sure')}</select></div>
      <div class="field"><label for="contact">Email we can reach you at</label><input id="contact" name="contact" type="email" autocomplete="email"></div>
      <div class="field"><label for="message">How can we confirm it is you?</label><textarea id="message" name="message" rows="3" maxlength="500"></textarea></div>
      <button class="btn btn-primary btn-block">Send request</button></form>
    <p class="small"><button class="link" data-back>Back</button></p>`);
  $('[data-back]', box).addEventListener('click', findStep);
  onSubmit($('form', box), async (v) => {
    await api.auth.requestClaimHelp(v);
    render(box, html`<h1>Request sent</h1><p>An administrator will contact you at ${v.contact}.</p><a class="btn btn-primary btn-block" href="login.html">Back to login</a>`);
  });
}
