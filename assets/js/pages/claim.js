import { api } from '../api.js';
import { $, html, render } from '../core/html.js';
import { batchName } from '../core/format.js';
import { onSubmit, options } from '../ui/components.js';
import { codeStep, mountAuth, passwordFields, verifyEmailStep } from '../ui/auth-layout.js';

const box = mountAuth('Claim your profile');
const steps = (n) => html`<ol class="steps" aria-label="Step ${n} of 3">${['Find', 'Verify', 'Password'].map((s, i) => html`<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'now' : ''}">${s}</li>`)}</ol>`;
const helpLink = html`<p class="small">Lost access to that email? <button class="link" data-help>Ask an administrator for help</button></p>`;
const wireHelp = () => $('[data-help]', box).addEventListener('click', helpStep);

findStep();

function findStep() {
  render(box, html`${steps(1)}<h1>Claim your profile</h1>
    <p class="muted">Many graduates are already listed. Enter the email you gave when you studied PGD-GB.</p>
    <form novalidate><div class="field"><label for="identifier">Email</label><input id="identifier" name="identifier" autocomplete="email" required></div>
    <button class="btn btn-primary btn-block">Send code</button></form>
    ${helpLink}<p class="small"><a href="login.html">Back to login</a></p>`);
  wireHelp();
  onSubmit($('form', box), async (v) => {
    const { ticket, to } = await api.auth.startClaim(v.identifier);
    codeStep(box, {
      ticket, to, title: 'Check your messages', extra: helpLink,
      text: `If an unclaimed profile uses ${to}, we have sent a code to it.`,
      onVerify: async (t, code) => passwordStep(t, await api.auth.verifyClaim(t, code)),
    });
    wireHelp();
  });
}

function passwordStep(ticket, found) {
  render(box, html`${steps(3)}<h1>Welcome, ${found.fullName}</h1>
    <p class="muted">${found.batchNumber ? `${batchName(found.batchNumber)}. ` : ''}Create a password to finish. Your contact details stay hidden until you choose to share them.</p>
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
      <div class="field"><label for="batchNumber">Batch number</label><select id="batchNumber" name="batchNumber">${options(batches.map((b) => [b.number, batchName(b.number)]), '', 'I am not sure')}</select></div>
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
