import { api } from '../api.js';
import { $, html, on, render } from '../core/html.js';
import { onSubmit, run, toast } from '../ui/components.js';
import { codeStep, mountAuth, nextPage, passwordFields, verifyEmailStep } from '../ui/auth-layout.js';


const box = mountAuth('Log in');
const signedIn = await api.members.me().catch(() => null);
if (signedIn) location.replace(nextPage());
else loginStep();

async function doLogin(email, password) {
  const r = await api.auth.login(email, password);
  if (r.next === 'verify_email') verifyEmailStep(box, r);
  else location.href = nextPage();
}

function loginStep(email = '') {
  render(box, html`<h1>Log in</h1><p class="muted">Use the email you registered with.</p>
    <form novalidate>
      <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" value="${email}" required></div>
      <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
      <button class="btn btn-primary btn-block">Log in</button>
    </form>
    <p class="small"><button class="link" data-forgot>Forgot your password?</button></p>
    <p class="small"><a href="claim.html?by=id">Forgot your email or mobile number?</a></p>
    <div class="auth-choices">
      <div><a class="btn btn-block" href="claim.html" aria-describedby="for-claim">Claim your profile</a><p class="hint" id="for-claim">You studied PGD-GB and have no login yet. Start here.</p></div>
      <div><a class="btn btn-block" href="register.html" aria-describedby="for-register">Register</a><p class="hint" id="for-register">Only if Claim does not find you.</p></div>
    </div>`);
  onSubmit($('form', box), (v) => doLogin(v.email, v.password));
  $('[data-forgot]', box).addEventListener('click', () => forgotStep($('#email', box).value));
}

/** Someone without a login never gets a code, and the page must not say who has one. So the way out is always shown. */
const noCode = html`No code? You may not have a login yet. <a href="claim.html">Claim your profile first.</a>`;

function forgotStep(email) {
  render(box, html`<h1>Reset your password</h1><p class="muted">If an account uses this email, we send it a code.</p>
    <form novalidate><div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" value="${email}"></div>
    <button class="btn btn-primary btn-block">Send code</button></form><p class="small muted">${noCode}</p><p class="small"><button class="link" data-back>Back to login</button></p>`);
  $('[data-back]', box).addEventListener('click', () => loginStep(email));
  onSubmit($('form', box), async (v) => {
    const { ticket, to } = await api.auth.startReset(v.email);
    codeStep(box, {
      ticket, to, title: 'Enter your code', text: html`If an account uses ${to}, a code is on its way. ${noCode}`,
      onVerify: async (t, code) => { await api.auth.verifyReset(t, code); newPasswordStep(t, to); },
    });
  });
}

/** Opens only after the code was right. */
function newPasswordStep(ticket, email) {
  render(box, html`<h1>Choose a new password</h1><form novalidate>${passwordFields('New password')}<button class="btn btn-primary btn-block">Save password</button></form>`);
  onSubmit($('form', box), async (v) => {
    try {
      await api.auth.completeReset(ticket, v);
    } catch (e) {
      if (e.code === 'expired') forgotStep(email);
      throw e;
    }
    loginStep(email);
    toast('Password saved. You can log in now.');
  });
}
