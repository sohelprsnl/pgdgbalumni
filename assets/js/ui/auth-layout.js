/** Frame and shared steps for the signed-out pages: login, register and claim. */
import { APP } from '../config.js';
import { api } from '../api.js';
import { $, html, render } from '../core/html.js';
import { fmtDateTime } from '../core/format.js';
import { onSubmit, run, toast } from './components.js';
import { icon } from './icons.js';
import { registerPwa } from './pwa.js';
import { brand, legalLinks } from './shell.js';

export function mountAuth(title) {
  registerPwa();
  document.title = `${title} | ${APP.name}`;
  render($('#app'), html`<div class="auth">
    <section class="auth-side">
      <a class="brand" href="index.html">${brand()}</a>
      <div><p class="auth-tagline">${APP.name}</p><p>${APP.tagline}</p><p>For graduates of the ${APP.program} at the ${APP.institution}.</p></div>
    </section>
    <main class="auth-main" id="main"><div class="auth-box" id="auth-box"></div><p class="legal-links small">${legalLinks()}</p><p class="muted small">${APP.independent}</p></main>
  </div>`);
  return $('#auth-box');
}

/** Only pages of this app can be the destination after login. */
export function nextPage() {
  const next = new URLSearchParams(location.search).get('next') || '';
  return /^[a-z]+\.html([?#].*)?$/.test(next) && !/^(login|register|claim|index|home)\./.test(next) ? next : 'dashboard.html';
}


/** The "enter your code" step. onVerify(ticket, code) does the check and moves on. */
export function codeStep(box, { ticket, to, title, text, onVerify, extra = '', heading = 'h1' }) {
  render(box, html`${heading === 'h1' ? html`<h1>${title}</h1>` : html`<h2>${title}</h2>`}<p class="muted">${text}</p>
    <form novalidate><div class="field"><label for="code">6-digit code</label>
      <input id="code" name="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
      <button class="btn btn-primary btn-block">Verify code</button></form>
    <p class="small"><button class="link" data-resend>Send a new code</button></p>${extra}`);
  $('#code', box).focus();
  onSubmit($('form', box), ({ code }) => onVerify(ticket, code));
  const resend = $('[data-resend]', box);
  resend.addEventListener('click', () => run(resend, async () => {
    ({ ticket } = await api.auth.resendCode(ticket));
    toast('A new code is on its way.');
  }));
}

export const verifyEmailStep = (box, { ticket, email }) => codeStep(box, {
  ticket, to: email, title: 'Verify your email', text: `Enter the code we sent to ${email}.`,
  onVerify: async (t, code) => { await api.auth.verifyEmail(t, code); location.href = nextPage(); },
});

export const passwordFields = (label = 'Password') => html`
  <div class="field"><label for="password">${label}</label><input id="password" name="password" type="password" autocomplete="new-password" required><p class="hint">At least 10 characters, with letters and numbers.</p></div>
  <div class="field"><label for="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" autocomplete="new-password" required></div>`;
