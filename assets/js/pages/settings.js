import { api } from '../api.js';
import { $, html, on, render } from '../core/html.js';
import { CATEGORIES } from '../core/fields.js';
import { fmtDate, inline } from '../core/format.js';
import { confirmBox, dialog, load, onSubmit, run, toast } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { install, onInstallChange } from '../ui/pwa.js';
import { legalLinks, mountShell, pageHead } from '../ui/shell.js';

const shell = await mountShell({ active: 'settings', title: 'Settings', allowPending: true });
if (shell) {
  const { main } = shell;
  let { me } = shell;

  const row = (c) => {
    const s = me.sharing[c.key];
    const needs = s.wanted && s.completed && !s.on && c.needs && CATEGORIES.find((x) => x.key === c.needs);
    const note = c.switchOnly && !s.completed ? (s.wanted ? 'You have not added any yet. While this is on, you see them on other profiles' : 'Hidden. You do not see them on other profiles either')
      : needs ? `Hidden, because it only shows together with your ${inline(needs.label)}` : !s.completed ? html`Not filled in yet, so this has no effect. <a href="profile.html?edit=1">Add it</a>`
      : s.on ? (s.consentAt ? `Shared since ${fmtDate(s.consentAt)}` : 'Shared')
        : 'Hidden';
    return html`<li class="toggle-row"><span class="grow"><label for="v-${c.key}"><strong>${c.label}</strong></label><span class="small muted block">${note}</span></span>
      <input type="checkbox" role="switch" class="switch" id="v-${c.key}" data-cat="${c.key}" ${s.wanted ? html`checked` : ''}></li>`;
  };
  const visibility = () => {
    const normal = CATEGORIES.filter((c) => !c.sensitive), sensitive = CATEGORIES.filter((c) => c.sensitive);
    render($('#visibility-body'), html`<div class="grid-2 top"><div><h3>Profile details</h3><ul class="list">
        <li class="toggle-row"><span class="grow"><strong>Full name</strong><span class="small muted block">Always visible to verified members</span></span>${icon('check')}</li>${normal.map(row)}</ul></div>
      <div><h3>Private details</h3><p class="small muted">These are off until you agree to each one. You can switch them off again at any time.</p><ul class="list">${sensitive.map(row)}</ul></div></div>`);
  };

  render(main, html`${pageHead('Settings', `Signed in as ${me.email}`)}
    <section class="card" id="visibility"><div class="split"><h2>Who can see what</h2></div>
      <p>Sharing works both ways. When you share a detail, verified members who share theirs can see it. When you hide it, you cannot see it on other profiles either.</p><div id="visibility-body"></div></section>
    <div class="grid-2 top">
      <section class="card"><h2>Install the app</h2><div id="install"></div></section>
      <section class="card"><h2>Change password</h2><form id="password-form" novalidate>
        <div class="field"><label for="current">Current password</label><input id="current" name="current" type="password" autocomplete="current-password"></div>
        <div class="field"><label for="password">New password</label><input id="password" name="password" type="password" autocomplete="new-password"><p class="hint">At least 10 characters, with letters and numbers.</p></div>
        <div class="field"><label for="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" autocomplete="new-password"></div>
        <button class="btn btn-primary">Change password</button></form></section>
      <section class="card" id="blocked"></section>
      <section class="card"><h2>Close your account</h2><div id="leave"></div></section>
      <section class="card"><h2>Rules and privacy</h2><p>What is allowed here, what we store and who sees it. To report a member, a photo or an entry, use Report on the page where you see it.</p><p class="legal-links">${legalLinks()}</p></section>
    </div>`);
  visibility();

  const drawBlocked = async () => {
    const list = await api.safety.blocked();
    render($('#blocked'), html`<h2>Blocked members</h2>${list.length ? html`<p class="small muted">You and these members do not see each other here.</p><ul class="list">${list.map((b) => html`<li class="split"><span>${b.name}<span class="small muted block">Since ${fmtDate(b.at)}</span></span><button class="btn btn-sm" data-unblock="${b.id}" aria-label="Unblock ${b.name}">Unblock</button></li>`)}</ul>`
      : html`<p>You have not blocked anyone. To block a member, open the profile and choose Block at the bottom.</p>`}`);
  };
  load($('#blocked'), drawBlocked); // not awaited, so the rest of the page works without it
  on(main, 'click', '[data-unblock]', (e, b) => run(b, async () => { await api.safety.unblock(b.dataset.unblock); toast('Unblocked. You can see each other again.'); await drawBlocked(); }));

  on(main, 'change', '[data-cat]', async (e, box) => {
    const cat = CATEGORIES.find((c) => c.key === box.dataset.cat);
    if (box.checked && cat.sensitive) {
      const ok = await confirmBox({
        title: `Share your ${inline(cat.label)}?`,
        text: `Every verified member who also shares their ${inline(cat.label)} will be able to see yours. ${{ age: 'It only shows while your birth year is shared too, because the age gives the year away. ', educationResult: 'It only shows while your educational information is shared too. ' }[cat.key] || ''}You can switch this off at any time, but members may already have noted it.`,
        action: 'I agree, share it',
      });
      if (!ok) { box.checked = false; return; }
    }
    await run(box, async () => { me = await api.members.updateVisibility({ [cat.key]: box.checked }); toast(`${cat.label} is now ${box.checked ? 'shared' : 'hidden'}.`); });
    visibility();
    $(`#v-${cat.key}`).focus();
  });


  onInstallChange((state) => render($('#install'), {
    installed: html`<p>${icon('check')} The app is installed on this device.</p>`,
    ready: html`<p>Put the app on your home screen or desktop.</p><button class="btn btn-primary" data-install>${icon('download')} Install app</button>`,
    ios: html`<p>In Safari, tap the Share button, then choose <strong>Add to Home Screen</strong>.</p>`,
    manual: html`<p>Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>. Chrome and Edge also show an install icon in the address bar.</p>`,
  }[state]));
  on(main, 'click', '[data-install]', () => install());

  onSubmit($('#password-form'), async (v, form) => { await api.auth.changePassword(v); form.reset(); toast('Password changed.'); });

  const leave = () => render($('#leave'), html`${me.isOwner ? html`<p>You are the owner of this network. Your account always stays a Main Admin, so it cannot be deactivated or deleted.</p>` : me.isProtected ? html`<p>Your account is protected. It always stays a Main Admin, so it cannot be deactivated or deleted.</p>` : me.deletionRequested
    ? html`<p>Your deletion request is waiting for an administrator.</p><button class="btn" data-leave="cancel">Withdraw request</button>`
    : html`<p>Deactivate to hide your profile and stop logging in. An administrator can bring it back. Deletion removes your record for good. <a href="delete-account.html">What is deleted?</a></p>
      <div class="actions"><button class="btn" data-leave="deactivate">Deactivate account</button><button class="btn btn-danger" data-leave="delete">Request deletion</button></div>`}`);
  leave();
  if (['#visibility', '#leave', '#blocked'].includes(location.hash)) $(location.hash).scrollIntoView();
  on(main, 'click', '[data-leave]', async (e, b) => {
    const what = b.dataset.leave;
    if (what === 'cancel') {
      await run(b, async () => { await api.members.cancelDeletion(); me = await api.members.me(); toast('Request withdrawn.'); });
    } else if (what === 'deactivate') {
      if (await confirmBox({ title: 'Deactivate your account?', text: 'You are logged out at once, and members can no longer see you.', action: 'Deactivate', danger: true })) {
        await run(b, async () => { await api.members.deactivateMe(); location.href = 'login.html'; });
      }
      return;
    } else {
      await dialog({
        title: 'Request account deletion',
        body: html`<form novalidate><p>An administrator reviews the request, then removes your profile and login permanently.</p><label class="check"><input type="checkbox" name="photos" value="1"><span>Also delete the photos I sent to the gallery. Otherwise they stay, without my name.</span></label><div class="field"><label for="reason">Reason (optional)</label><textarea id="reason" name="reason" rows="3" maxlength="500"></textarea></div>
          <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-danger">Send request</button></div></form>`,
        setup: (d, close) => onSubmit($('form', d), async (v) => { await api.members.requestDeletion(v.reason, v.photos === '1'); close(true); toast('Request sent.'); }),
      });
      me = await api.members.me();
    }
    leave();
  });
}
