import { api } from '../api.js';
import { $, html, render } from '../core/html.js';

import { load, onSubmit, options } from '../ui/components.js';
import { mountAuth, passwordFields, verifyEmailStep } from '../ui/auth-layout.js';
import { batchInput, batchPanel, linkBatch } from '../ui/batch.js';
import { idCardField, mountIdCard } from '../ui/id-card.js';

const box = mountAuth('Register');
const { batches, programs } = await load(box, api.auth.publicOptions);

render(box, html`<h1>Register</h1>
  <p class="muted">For PGD-GB graduates who are not listed yet. Not sure? <a href="claim.html">Check with your email</a> first.</p>
  <form novalidate>
    <div class="field"><label for="fullName">Full name</label><input id="fullName" name="fullName" autocomplete="name" maxlength="100" required></div>
    <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required></div>
    <div class="field"><label for="studentId">Student ID (optional)</label><input id="studentId" name="studentId" autocomplete="off" maxlength="30" value="${sessionStorage.getItem('pgdgb.studentId') || ''}"><p class="hint">Your roll number. It helps an administrator to find a record that may already be yours.</p></div>
    <div class="field"><label for="mobile">Mobile number</label><input id="mobile" name="mobile" type="tel" autocomplete="tel" placeholder="+8801…" required></div>
    <div class="grid-2">
      ${batchInput(batches.map((b) => b.number))}
      <div class="field"><label for="program">Program</label><select id="program" name="program">${options(programs, '', '')}</select></div>
    </div>
    ${batchPanel()}
    ${idCardField()}
    ${passwordFields()}
    <div class="field"><label class="check"><input type="checkbox" name="consent" value="1"><span>I completed PGD-GB and agree that my profile is stored on this site. I choose in Settings what other members can see. I accept the <a href="terms.html" target="_blank">Terms of use</a> and have read the <a href="privacy.html" target="_blank">Privacy policy</a>.</span></label></div>
    <button class="btn btn-primary btn-block">Create account</button>
  </form>
  <p class="small">Already have an account? <a href="login.html">Log in</a></p>`);

const form = $('form', box);
linkBatch(form, batches, 'Choose');
const idCard = mountIdCard(form);
onSubmit(form, async (v) => {
  const r = await api.auth.register({ ...v, idCard: idCard() });
  sessionStorage.removeItem('pgdgb.studentId');
  verifyEmailStep(box, r);
});
