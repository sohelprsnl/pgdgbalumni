/** Reporting and blocking, and the page where a member accepts the terms. */
import { api } from '../api.js';
import { REPORT_REASONS } from '../config.js';
import { $, html, render } from '../core/html.js';
import { confirmBox, dialog, onSubmit, options, toast } from './components.js';

const WHAT = { member: 'this member', photo: 'this photo', post: 'this entry' };

/** Opens the form for a report. A member can be blocked in the same step. Resolves to 'blocked' then. */
export const reportDialog = ({ kind, id, name = '' }) => dialog({
  title: `Report ${WHAT[kind]}`,
  body: html`<form novalidate><p>An administrator looks at every report. ${kind === 'member' ? `${name} is not told who sent it.` : 'Nobody else sees that you sent it.'}</p>
    <div class="field"><label for="s-reason">What is wrong?</label><select id="s-reason" name="reason">${options(Object.entries(REPORT_REASONS), '', 'Choose a reason')}</select></div>
    <div class="field"><label for="s-note">Details <span class="muted">(optional)</span></label><textarea id="s-note" name="note" rows="3" maxlength="500"></textarea></div>
    ${kind === 'member' ? html`<label class="check"><input type="checkbox" name="block" value="1"><span>Also block ${name}. You no longer see each other here.</span></label>` : ''}
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Send report</button></div></form>`,
  setup: (d, close) => onSubmit($('form', d), async (v) => {
    await api.safety.report({ kind, id, reason: v.reason, note: v.note });
    if (v.block) await api.safety.block(id);
    toast('Thank you. An administrator will look at it.');
    close(v.block ? 'blocked' : 'sent');
  }),
});

export const askBlock = (name) => confirmBox({
  title: `Block ${name}?`,
  text: `You no longer see each other's profile and photos here. ${name} is not told. Administrators still see both of you. You can undo this in Settings.`,
  action: 'Block', danger: true,
});

/** Shown once after login, and again when the terms change. Until then the backend takes no profile text, photo or post from this member. */
export function termsStep(main) {
  render(main, html`<form class="card terms-step" novalidate><h1>Before you continue</h1>
    <p>Please read our rules once. In short:</p>
    <ul class="bullets"><li>Write only what is true about you, and send only photos that you may share.</li><li>No insults, threats, hate, sexual or illegal content, and no advertising.</li><li>Use the contact details of members for alumni matters only, and do not pass them on.</li><li>You can report a member, a photo or an entry, and block a member. Administrators remove what breaks the rules and can close an account.</li></ul>
    <p>The full text is in the <a href="terms.html">Terms of use</a>. The <a href="privacy.html">Privacy policy</a> says what we store and who sees it.</p>
    <label class="check"><input type="checkbox" name="agreed" value="1"><span>I have read the Terms of use and the Privacy policy, and I accept the terms.</span></label>
    <div class="actions"><button class="btn btn-primary">Continue</button></div>
    <p class="small muted">You do not agree? You can <a href="settings.html#leave">close your account</a> in Settings.</p></form>`);
  onSubmit($('form', main), async (v) => {
    if (!v.agreed) { toast('Tick the box to accept the terms.', 'error'); return; }
    await api.safety.acceptTerms();
    location.reload();
  });
}
