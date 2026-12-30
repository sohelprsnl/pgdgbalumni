/** The form on delete-account.html. It works without a login. The text around it is plain HTML. */
import { api } from '../api.js';
import { batchLabel } from '../core/format.js';
import { $, html, render } from '../core/html.js';
import { onSubmit, options } from '../ui/components.js';
import { codeStep } from '../ui/auth-layout.js';
import { registerPwa } from '../ui/pwa.js';

registerPwa();
const box = $('#deletion');
const photosTick = html`<label class="check"><input type="checkbox" name="photos" value="1"><span>Also delete the photos I sent to the gallery.</span></label>`;

function emailStep(email = '') {
  render(box, html`<h2>Ask for deletion</h2>
    <p>Enter the email address of your login, or the one in your alumni record. We send it a code, so that nobody else can delete your account.</p>
    <form novalidate>
      <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" value="${email}"></div>
      <div class="field"><label for="reason">Message <span class="muted">(optional)</span></label><textarea id="reason" name="reason" rows="2" maxlength="500"></textarea></div>
      ${photosTick}
      <div class="actions"><button class="btn btn-primary">Send code</button></div></form>
    <p class="small"><button class="link" data-help>I cannot open that mailbox</button></p>`);
  $('[data-help]', box).addEventListener('click', helpStep);
  onSubmit($('form', box), async (v) => {
    const { ticket, to } = await api.auth.startDeletion(v.email);
    codeStep(box, {
      ticket, to, heading: 'h2', title: 'Enter your code', text: `If ${to} is in our records, a code is on its way. When the code is right, your request is sent.`,
      extra: html`<p class="small"><button class="link" data-other>No code? Ask without one</button></p>`,
      onVerify: async (t, code) => { await api.auth.finishDeletion(t, code, { reason: v.reason, photos: v.photos === '1' }); done(to); },
    });
    $('[data-other]', box).addEventListener('click', helpStep);
  });
}

async function helpStep() {
  const { batches } = await api.auth.publicOptions();
  render(box, html`<h2>Ask without a code</h2><p>An administrator first makes sure that it is you, and may contact you for that.</p>
    <form novalidate>
      <div class="field"><label for="name">Full name</label><input id="name" name="name" autocomplete="name" maxlength="100"></div>
      <div class="field"><label for="batchNumber">Batch</label><select id="batchNumber" name="batchNumber">${options(batches.map((b) => [b.number, batchLabel({ batchNumber: b.number, program: b.program })]), '', 'I am not sure')}</select></div>
      <div class="field"><label for="contact">Email we can reach you at</label><input id="contact" name="contact" type="email" autocomplete="email"></div>
      <div class="field"><label for="message">How can we confirm it is you?</label><textarea id="message" name="message" rows="3" maxlength="500"></textarea></div>
      <div class="actions"><button class="btn btn-primary">Send request</button></div></form>
    <p class="small"><button class="link" data-back>Back</button></p>`);
  $('[data-back]', box).addEventListener('click', () => emailStep());
  onSubmit($('form', box), async (v) => { await api.auth.requestDeletionHelp(v); done(v.contact); });
}

function done(contact) {
  render(box, html`<h2 tabindex="-1">Your request is sent</h2><p>An administrator will handle it and can contact you at ${contact}. Until then your account stays as it is.</p>`);
  $('h2', box).focus();
}

emailStep();
