/** Requests that need a decision, and possible duplicate records. */
import { api } from '../../api.js';
import { LIMITS } from '../../config.js';
import { FIELD } from '../../core/fields.js';
import { BATCH_HELP, batchName, displayValue, fmtDate, inBatch } from '../../core/format.js';
import { $, html, on, render } from '../../core/html.js';
import { batchInput, sectionNote, watchBatch } from '../../ui/batch.js';
import { confirmBox, dialog, empty, onSubmit, options, pager, run, statusBadge, toast } from '../../ui/components.js';

const TYPE = { registration: 'New registration', claim_help: 'Help with a claim', deletion: 'Account deletion' };
const APPROVE = { registration: 'Check ID card', claim_help: 'Connect profile', deletion: 'Delete account' };

/** delete-account.html promises this, and only a person can do it. */
const EXCEL = 'Also remove the person from the original lists and from Excel files that were exported earlier, within 30 days of the request. If the administrators got an email about a request of this person, each of them must delete it from the mailbox too.';

/** Asks for a clearer photo instead of declining. Resolves to true when it was sent. `first` runs once before it, for a request that has to be opened again. */
const askAgain = (r, first) => dialog({
  title: `Ask ${r.name} for a new photo`,
  body: html`<form novalidate><p>The registration stays open. The person sees your message after logging in, and the current photo is deleted. No email is sent, so please tell the person.</p>
    <div class="field"><label for="note">What should they change?</label><textarea id="note" name="note" rows="3" maxlength="300">The name on the card is not readable. Please take the photo in good light, with the whole card in the picture.</textarea></div>
    <div class="actions"><button type="button" class="btn" data-close>Back</button><button class="btn btn-primary">Ask for a new photo</button></div></form>`,
  setup: (d, close) => onSubmit($('form', d), async (v) => { if (first) { await first(); first = null; } await api.admin.askNewCard(r.id, v.note); close(true); toast('The person was asked for a new photo.'); }),
});

/** Records that may already belong to the person who registers. An administrator decides, the app never joins anything by itself. */
function matchList(matches, canJoin) {
  if (!matches.length) return '';
  const free = matches.some((x) => x.free);
  const facts = (x) => html`<dl class="mini">${[['Member ID', x.memberNo], ['Student ID', x.rollNumber], ['Batch', x.batchNumber], ['Mobile', x.mobile], ['Email', x.email], ['Company', x.company]].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v || 'None'}</dd></div>`)}</dl>`;
  return html`<fieldset class="matches"><legend>Is this person already in the records?</legend>
    <p class="muted small">Compare the details with the ID card. ${free && canJoin ? 'If you choose a record, its details and member ID go to the new login, and the double record is removed. This cannot be undone.' : ''}${free && !canJoin ? 'Only a Moderator or Main Admin can join records. If one of these is the same person, leave the request to them.' : ''}</p>
    ${matches.map((x) => { const head = html`<strong>${x.fullName}</strong> ${statusBadge(x.status)} ${x.reasons.map((t) => html`<span class="tag tag-blue">${t}</span> `)}`; return html`<div class="match">${x.free && canJoin ? html`<label class="check"><input type="radio" name="same" value="${x.id}"><span>${head}</span></label>` : html`<p>${head}</p>`}${facts(x)}${x.free ? '' : html`<p class="small">This one cannot be joined, because it has a login or waits for approval itself. If it is the same person, cancel this request. The person can use “Forgot your password?”.</p>`}</div>`; })}
    ${free && canJoin ? html`<label class="check"><input type="radio" name="same" value="new"><span>None of these. This is a new member.</span></label>` : ''}</fieldset>`;
}

/** Shows the ID card next to what the person entered. Resolves to { batchNumber, joinId } for an approval, 'ask' or null. */
async function checkCard(r) {
  const { image, at, member, batches, matches = [], canJoin } = await api.admin.reviewRegistration(r.id);
  const rows = ['fullName', 'rollNumber', 'session', 'program', 'personalEmail', 'mobile'].filter((f) => member[f]);
  return dialog({
    title: `Check the ID card of ${member.fullName}`, wide: true,
    body: html`<form novalidate><div class="card-check"><img src="${image}" alt="ID card photo sent by ${member.fullName}"><div><h3>Entered at registration</h3><dl class="facts">${rows.map((f) => html`<div><dt>${f === 'rollNumber' ? 'Student ID' : FIELD[f].label}</dt><dd>${displayValue(f, member[f])}</dd></div>`)}</dl>${batchInput(batches, member.batchNumber)}<div class="hint batch-note" data-batch-note aria-live="polite"></div><p class="muted small">Photo sent on ${fmtDate(at)}</p></div></div>
      ${matchList(matches, canJoin)}
      <p>Approve only if the card shows this person, the name and details match, and it is a PGD-GB card.</p>
      <p class="muted small">The photo is deleted when you approve. After a cancel it is kept for up to ${LIMITS.idCardKeepDays} days.</p>
      <div class="actions"><button type="button" class="btn" data-close>Back</button><button type="button" class="btn" data-ask>Ask for a new photo</button><button class="btn btn-primary">I checked the photo, approve</button></div></form>`,
    setup: (d, close) => {
      $('[data-ask]', d).addEventListener('click', () => close('ask'));
      let batch = null;
      watchBatch($('#batchNumber', d), batches, (found, typed, done) => {
        batch = found;
        render($('[data-batch-note]', d), !found ? (done ? html`<p>${BATCH_HELP}.</p>` : '') : found.known ? html`<p>This batch is in the list. Correct it here if the card shows another one.</p>`
          : html`<p><span class="tag tag-blue">New batch</span> ${batchName(found.number)} is not in the list. It is added when you approve. Compare it with the card first, and correct it here if it is wrong.</p>${sectionNote(found)}`);
      });
      onSubmit($('form', d), (v) => {
        if (!batch) toast(`${BATCH_HELP}.`, 'error');
        else if (canJoin && matches.some((x) => x.free) && !v.same) toast('Choose the record of this person, or “None of these”.', 'error');
        else close({ batchNumber: batch.number, joinId: v.same === 'new' ? '' : v.same || '' });
      });
    },
  });
}

/** Welcome emails to approved people, only when one waits or failed. */
function welcomeLine(s) {
  const waits = s?.welcomeWaiting || 0, failed = s?.welcomeFailed || [];
  return html`${failed.length ? html`<p class="notice"><strong>The welcome email did not reach: ${failed.join(', ')}.</strong> Please tell them, for example by phone or WhatsApp, that they can log in now.</p>` : ''}${waits ? html`<p class="muted small">${waits === 1 ? '1 welcome email is' : `${waits} welcome emails are`} still waiting and will be sent automatically.</p>` : ''}`;
}

/** One line about the emails for new requests. */
function noticeLine(s) {
  if (!s) return '';
  const failed = s.failed ? html` <strong>${s.failed === 1 ? '1 email' : `${s.failed} emails`} could not be sent in the last 7 days.</strong>` : '';
  return html`<p class="muted small">${s.on ? 'Emails to administrators are on. Each new registration and claim request is also sent by email.' : 'Emails to administrators are off. New requests appear only here.'}${failed}</p>`;
}

/** `params` comes from the buttons in the email to administrators: request=<id>&do=confirm or do=cancel. They only open the request. The decision is always a press on this page. */
export async function requestsTab(el, params) {
  let data, page = 1, emailsOn = false;
  const facts = (x) => [['Batch', x.batchNumber && batchName(x.batchNumber)], ['Student ID', x.studentId], ['Email', x.contact], ['Mobile', x.mobile], ['Message', x.message], ['ID card', x.type === 'registration' && x.canReopen && (x.photoUntil ? `Photo is kept until ${fmtDate(x.photoUntil)}` : 'No photo any more')], ['Asked on', fmtDate(x.createdAt)], ['Cancelled on', x.closedAt && `${fmtDate(x.closedAt)}${x.closedBy ? ` by ${x.closedBy}` : ''}`]].filter(([, v]) => v);
  const past = (x) => html`<li><strong>${x.name}</strong> <span class="tag tag-blue">${TYPE[x.type]}</span>${x.type === 'registration' && x.memberStatus === 'verified' ? html` <span class="tag">Is a member now</span>` : ''}<dl class="mini">${facts(x).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    <div class="actions past-actions">${x.canReopen ? html`<button class="btn btn-primary" data-reopen="${x.id}">Reconfirm</button>` : ''}${x.canRemove ? html`<button class="btn" data-forget="${x.id}">Remove from this list</button>` : ''}</div></li>`;
  let cancelled = [];
  const drawCancelled = async () => {
    const r = await api.admin.listCancelled(page);
    page = r.page;
    cancelled = r.items;
    render($('#cancelled', el), html`<h2>Cancelled requests <span class="tag">${r.total}</span></h2>${r.total ? html`<div class="card"><ul class="list">${r.items.map(past)}</ul></div>${pager(r, 'request')}` : html`<p class="muted">Nobody. When you cancel a request, it stays here, so you can see who asked.</p>`}`);
    if (r.total) $('#cancelled h2', el).insertAdjacentHTML('afterend', '<p class="muted small">A request stays here until you press a button. Reconfirm takes the cancellation back.</p>');
    if (r.photosLate > 0) $('#cancelled h2', el).insertAdjacentHTML('afterend', `<p class="notice" role="alert"><strong>The automatic deletion of ID card photos does not work.</strong> ${Number(r.photosLate) === 1 ? '1 photo is' : `${Number(r.photosLate)} photos are`} kept longer than ${LIMITS.idCardKeepDays} days. Please tell the person who looks after the website.</p>`);
  };
  const draw = async () => {
    const [requests, notice] = await Promise.all([api.admin.listRequests(), api.admin.noticeState().catch(() => null)]); // the page works without that line
    data = requests;
    emailsOn = notice?.on === true;
    const handled = data.closed.filter((r) => r.status === 'approved');
    const card = (r) => html`<li class="card request"><div class="grow"><span class="tag tag-blue">${TYPE[r.type]}</span><h2>${r.name}</h2>
      <p class="muted small">${r.newBatch ? html`<span class="tag tag-blue">New batch</span> ` : ''}${r.matches ? html`<span class="tag tag-blue">Possible existing record</span> ` : ''}${r.batchNumber ? `${batchName(r.batchNumber)}, ` : ''}${r.contact}, ${fmtDate(r.createdAt)}</p>${r.message ? html`<p>${r.message}</p>` : ''}${r.type === 'deletion' && !r.memberId ? html`<p class="small">Sent without a login. Confirm the identity first, then choose the record.</p>` : ''}${r.photos ? html`<p class="small">Also delete the photos this member sent (${r.photoCount} in the gallery).</p>` : ''}${r.type === 'registration' && !r.hasCard ? html`<p class="small">${r.note ? `Asked for a new photo on ${fmtDate(r.askedAt)}: ${r.note}` : 'Waiting for the ID card photo. The person can add it after logging in.'}</p>` : ''}</div>
      <div class="actions"><button class="btn" data-decline="${r.id}">Cancel request</button><button class="btn ${r.type === 'deletion' ? 'btn-danger' : 'btn-primary'}" data-approve="${r.id}" ${r.type === 'registration' && !r.hasCard ? html`disabled` : ''}>${APPROVE[r.type]}</button></div></li>`;
    render(el, html`<div id="from-email" role="status"></div>${noticeLine(notice)}${welcomeLine(notice)}${data.open.length ? html`<ul class="plain">${data.open.map(card)}</ul>` : empty('No open requests', 'New registrations, claim requests and deletion requests appear here.')}
      <section id="cancelled"></section>
      ${handled.length ? html`<h2>Handled</h2><div class="card"><ul class="list">${handled.map((r) => html`<li class="split"><span>${r.name}<span class="muted small block">${TYPE[r.type]}</span></span><span class="muted small">approved, ${fmtDate(r.closedAt)}</span></li>`)}</ul></div>` : ''}`);
    await drawCancelled();
  };
  const say = (text) => { render($('#from-email', el), html`<p class="notice">${text}</p>`); $('#from-email', el).scrollIntoView({ block: 'center' }); };
  /** `again`: the request is cancelled now, so it is opened and approved in one step. */
  const act = (b, id, yes, extra, again) => run(b, async () => {
    const welcome = emailsOn && [...data.open, ...cancelled].some((x) => x.id === id && x.type !== 'deletion');
    await (again ? api.admin.reconfirmRequest(id, extra) : api.admin.resolveRequest(id, yes, extra));
    toast(!yes ? 'Request cancelled.' : welcome ? 'Done. The person gets a welcome email.' : 'Done.');
    await draw();
  });
  const cancel = async (b, r) => {
    const who = [r.batchNumber && batchName(r.batchNumber), r.contact].filter(Boolean).join(', ');
    if (await confirmBox({ title: `Cancel the request of ${r.name}?`, text: `${TYPE[r.type]}, ${who}. ${r.type !== 'registration' ? 'Nothing changes in the records. Tell the person why, if you can reach them.' : `The person cannot log in. The ID card photo is kept for ${LIMITS.idCardKeepDays} days, and you can reconfirm with it in that time.`} The request moves to Cancelled requests.`, action: 'Cancel request', back: 'Keep it open', danger: true })) await act(b, r.id, false);
  };
  const approve = async (b, r, again = false) => {
    if (r.type === 'registration') {
      const answer = await run(b, () => checkCard(r));
      if (answer?.batchNumber) await act(b, r.id, true, { cardChecked: true, ...answer }, again);
      if (answer === 'ask' && await askAgain(r, again && (() => api.admin.reopenRequest(r.id)))) await run(b, draw);
      return undefined;
    }
    if (r.type === 'deletion' && !r.memberId) {
      const record = await dialog({
        title: 'Delete a record',
        body: html`<form novalidate><p>${r.name} asked for this without a login. Confirm the identity outside this app first, for example with a call to the number in the record.</p>
          <div class="field"><label for="memberId">Record</label><select id="memberId" name="memberId">${options(data.everyone.map((m) => [m.id, `${m.fullName}, ${m.batchNumber ? `${inBatch(m.batchNumber)}, ` : ''}${m.memberNo}`]), '', 'Choose a record')}</select></div>
          <label class="check"><input type="checkbox" name="checked" value="1"><span>I have confirmed this person's identity.</span></label>
          <p class="small muted">The profile and login are removed permanently. ${EXCEL}</p>
          <div class="actions"><button type="button" class="btn" data-close>Back</button><button class="btn btn-danger">Delete permanently</button></div></form>`,
        setup: (d, close) => onSubmit($('form', d), async (v) => {
          if (!v.memberId || !v.checked) toast(v.memberId ? 'Confirm that you checked the identity.' : 'Choose a record first.', 'error');
          else close(v.memberId);
        }),
      });
      return record ? act(b, r.id, true, { memberId: record }) : undefined;
    }
    if (r.type === 'deletion') {
      if (await confirmBox({ title: `Delete the account of ${r.name}?`, text: `The profile and login are removed permanently. ${EXCEL}`, action: 'Delete permanently', danger: true, back: 'Back' })) await act(b, r.id, true);
      return undefined;
    }
    const memberId = await dialog({
      title: 'Connect a profile',
      body: html`<form novalidate><p>Confirm the identity of ${r.name} outside this app first, for example against the certificate and the batch list.</p>
        <div class="field"><label for="memberId">Unclaimed profile</label><select id="memberId" name="memberId">${options(data.unclaimed.map((m) => [m.id, `${m.fullName}, ${m.batchNumber ? `${inBatch(m.batchNumber)}, ` : ''}${m.memberNo}`]), data.unclaimed.find((m) => m.fullName === r.name)?.id, 'Choose a profile')}</select></div>
        <label class="check"><input type="checkbox" name="checked" value="1"><span>I have confirmed this person's identity.</span></label>
        <p class="small muted">The profile's email becomes ${r.contact}. The member then claims it with a code sent to that address.</p>
        <div class="actions"><button type="button" class="btn" data-close>Back</button><button class="btn btn-primary">Connect profile</button></div></form>`,
      setup: (d, close) => onSubmit($('form', d), async (v) => {
        if (!v.memberId || !v.checked) { toast(v.memberId ? 'Confirm that you checked the identity.' : 'Choose a profile first.', 'error'); return; }
        close(v.memberId);
      }),
    });
    return memberId ? act(b, r.id, true, { memberId }, again) : undefined;
  };
  /** The same check as for an open request, and the last press approves. Without a photo a registration is only opened again. */
  const reconfirm = async (b, x) => {
    if (x.type === 'claim_help' || x.photoUntil) return approve(b, x, true);
    const text = x.type === 'registration' ? 'There is no ID card photo any more. So the request opens again, and the person logs in and sends a new photo. Then you check it and approve. The person gets no email about this, so please tell them, for example by phone or WhatsApp.' : 'The request opens again. You decide about the deletion in the next step.';
    if (!(await confirmBox({ title: `Reconfirm ${x.name}?`, text, action: 'Reconfirm', back: 'Back' }))) return undefined;
    if (!(await run(b, async () => { await api.admin.reopenRequest(x.id); await draw(); return true; }))) return undefined;
    const r = data.open.find((o) => o.id === x.id);
    if (r && (r.type === 'deletion' || r.hasCard)) return approve(null, r);
    return say(`The request of ${x.name} is open again. It can be approved when the new ID card photo has arrived. Please tell the person to log in and send it, because no email is sent.`);
  };
  on(el, 'click', '[data-decline]', (e, b) => cancel(b, data.open.find((x) => x.id === b.dataset.decline)));
  on(el, 'click', '[data-approve]', (e, b) => approve(b, data.open.find((x) => x.id === b.dataset.approve)));
  on(el, 'click', '[data-page]', (e, b) => { page = Number(b.dataset.page); run(b, drawCancelled); });
  on(el, 'click', '[data-reopen]', (e, b) => reconfirm(b, cancelled.find((x) => x.id === b.dataset.reopen)));
  on(el, 'click', '[data-forget]', async (e, b) => {
    const x = cancelled.find((i) => i.id === b.dataset.forget), record = x.type === 'registration' && x.memberStatus === 'rejected';
    if (await confirmBox({ title: `Remove ${x.name} from this list?`, text: `${record ? 'The record and the login of this person are deleted with it, for good, and the ID card photo too. Reconfirm is then impossible. The person would have to register again.' : 'The entry is deleted for good.'} If the administrators got an email about it, each of them must delete that email from the mailbox too.`, action: 'Remove', danger: true, back: 'Back' })) run(b, async () => { await api.admin.removeCancelled(x.id); toast('Removed.'); await drawCancelled(); });
  });
  await draw();

  const wanted = params.get('request');
  if (!wanted) return;
  history.replaceState(null, '', '#requests'); // so a reload does not open it again
  const r = data.open.find((x) => x.id === wanted);
  if (!r) say('This request has already been handled. The lists below show the open, cancelled and approved ones.');
  else if (params.get('do') === 'cancel') cancel(null, r);
  else if (r.type === 'registration' && !r.hasCard) say(`The ID card photo of ${r.name} has not arrived yet, so the registration cannot be approved now. The person can send it after logging in.`);
  else if (params.get('do') === 'confirm') approve(null, r);
}

export async function duplicatesTab(el) {
  const side = (m, other) => html`<div class="dup-side"><strong>${m.fullName}</strong> ${statusBadge(m.status)}<dl class="mini"><div><dt>ID</dt><dd>${m.memberNo}</dd></div><div><dt>Batch</dt><dd>${m.batchNumber || 'None'}</dd></div><div><dt>Company</dt><dd>${m.company || 'None'}</dd></div><div><dt>Email</dt><dd>${m.email || 'None'}</dd></div><div><dt>Mobile</dt><dd>${m.mobile || 'None'}</dd></div><div><dt>Completion</dt><dd>${m.percent}%</dd></div></dl>
    <button class="btn btn-sm btn-primary" data-keep="${m.id}" data-drop="${other.id}" data-no="${m.memberNo}" data-other="${other.memberNo}">Keep this one</button></div>`;
  const draw = async () => {
    const pairs = await api.admin.duplicates();
    render(el, pairs.length ? html`<p class="muted">Keeping one record fills its empty fields from the other, then removes the other.</p><ul class="plain">${pairs.map((p) => html`<li class="card"><div class="split"><span class="tag tag-blue">${p.reason}</span><button class="btn btn-sm" data-dismiss="${p.id}">Different people</button></div><div class="dup">${side(p.a, p.b)}${side(p.b, p.a)}</div></li>`)}</ul>`
      : empty('No possible duplicates', 'Records that share an email, a mobile number, or a similar name in the same batch appear here.'));
  };
  on(el, 'click', '[data-keep]', async (e, b) => {
    if (await confirmBox({ title: 'Merge these records?', text: `${b.dataset.no} is kept and ${b.dataset.other} is removed. This cannot be undone.`, action: 'Merge', danger: true })) {
      run(b, async () => { await api.admin.mergeMembers(b.dataset.keep, b.dataset.drop); toast('Records merged.'); await draw(); });
    }
  });
  on(el, 'click', '[data-dismiss]', (e, b) => run(b, async () => { await api.admin.dismissDuplicate(b.dataset.dismiss); toast('Marked as different people.'); await draw(); }));
  await draw();
}
