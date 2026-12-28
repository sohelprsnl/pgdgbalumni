/** Requests that need a decision, and possible duplicate records. */
import { api } from '../../api.js';
import { FIELD } from '../../core/fields.js';
import { BATCH_HELP, batchName, displayValue, fmtDate, inBatch } from '../../core/format.js';
import { $, html, on, render } from '../../core/html.js';
import { batchInput, sectionNote, watchBatch } from '../../ui/batch.js';
import { confirmBox, dialog, empty, onSubmit, options, run, statusBadge, toast } from '../../ui/components.js';

const TYPE = { registration: 'New registration', claim_help: 'Help with a claim', deletion: 'Account deletion' };
const APPROVE = { registration: 'Check ID card', claim_help: 'Connect profile', deletion: 'Delete account' };

/** delete-account.html promises this, and only a person can do it. */
const EXCEL = 'Also remove the person from the original lists and from Excel files that were exported earlier, within 30 days of the request.';

/** Asks for a clearer photo instead of declining. Resolves to true when it was sent. */
const askAgain = (r) => dialog({
  title: `Ask ${r.name} for a new photo`,
  body: html`<form novalidate><p>The registration stays open. The person sees your message after logging in, and the current photo is deleted.</p>
    <div class="field"><label for="note">What should they change?</label><textarea id="note" name="note" rows="3" maxlength="300">The name on the card is not readable. Please take the photo in good light, with the whole card in the picture.</textarea></div>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Ask for a new photo</button></div></form>`,
  setup: (d, close) => onSubmit($('form', d), async (v) => { await api.admin.askNewCard(r.id, v.note); close(true); toast('The person was asked for a new photo.'); }),
});

/** Records that may already belong to the person who registers. An administrator decides, the app never joins anything by itself. */
function matchList(matches, canJoin) {
  if (!matches.length) return '';
  const free = matches.some((x) => x.free);
  const facts = (x) => html`<dl class="mini">${[['Member ID', x.memberNo], ['Student ID', x.rollNumber], ['Batch', x.batchNumber], ['Mobile', x.mobile], ['Email', x.email], ['Company', x.company]].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v || 'None'}</dd></div>`)}</dl>`;
  return html`<fieldset class="matches"><legend>Is this person already in the records?</legend>
    <p class="muted small">Compare the details with the ID card. ${free && canJoin ? 'If you choose a record, its details and member ID go to the new login, and the double record is removed. This cannot be undone.' : ''}${free && !canJoin ? 'Only a Moderator or Main Admin can join records. If one of these is the same person, leave the request to them.' : ''}</p>
    ${matches.map((x) => { const head = html`<strong>${x.fullName}</strong> ${statusBadge(x.status)} ${x.reasons.map((t) => html`<span class="tag tag-blue">${t}</span> `)}`; return html`<div class="match">${x.free && canJoin ? html`<label class="check"><input type="radio" name="same" value="${x.id}"><span>${head}</span></label>` : html`<p>${head}</p>`}${facts(x)}${x.free ? '' : html`<p class="small">This one cannot be joined, because it has a login or waits for approval itself. If it is the same person, decline this request. The person can use “Forgot your password?”.</p>`}</div>`; })}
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
      <label class="check"><input type="checkbox" name="checked" value="1"><span>I checked the photo. The name and details match, and this person studied PGD-GB.</span></label>
      <p class="muted small">The photo is deleted when you approve or decline.</p>
      <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn" data-ask>Ask for a new photo</button><button class="btn btn-primary">Approve member</button></div></form>`,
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
        else if (!v.checked) toast('Confirm that you checked the photo.', 'error');
        else close({ batchNumber: batch.number, joinId: v.same === 'new' ? '' : v.same || '' });
      });
    },
  });
}

export async function requestsTab(el) {
  let data;
  const draw = async () => {
    data = await api.admin.listRequests();
    const card = (r) => html`<li class="card request"><div class="grow"><span class="tag tag-blue">${TYPE[r.type]}</span><h2>${r.name}</h2>
      <p class="muted small">${r.newBatch ? html`<span class="tag tag-blue">New batch</span> ` : ''}${r.matches ? html`<span class="tag tag-blue">Possible existing record</span> ` : ''}${r.batchNumber ? `${batchName(r.batchNumber)}, ` : ''}${r.contact}, ${fmtDate(r.createdAt)}</p>${r.message ? html`<p>${r.message}</p>` : ''}${r.type === 'deletion' && !r.memberId ? html`<p class="small">Sent without a login. Confirm the identity first, then choose the record.</p>` : ''}${r.photos ? html`<p class="small">Also delete the photos this member sent (${r.photoCount} in the gallery).</p>` : ''}${r.type === 'registration' && !r.hasCard ? html`<p class="small">${r.note ? `Asked for a new photo on ${fmtDate(r.askedAt)}: ${r.note}` : 'Waiting for the ID card photo. The person can add it after logging in.'}</p>` : ''}</div>
      <div class="actions"><button class="btn" data-decline="${r.id}">Decline</button><button class="btn ${r.type === 'deletion' ? 'btn-danger' : 'btn-primary'}" data-approve="${r.id}" ${r.type === 'registration' && !r.hasCard ? html`disabled` : ''}>${APPROVE[r.type]}</button></div></li>`;
    render(el, html`${data.open.length ? html`<ul class="plain">${data.open.map(card)}</ul>` : empty('No open requests', 'New registrations, claim requests and deletion requests appear here.')}
      ${data.closed.length ? html`<h2>Handled</h2><div class="card"><ul class="list">${data.closed.map((r) => html`<li class="split"><span>${r.name}<span class="muted small block">${TYPE[r.type]}</span></span><span class="muted small">${r.status}, ${fmtDate(r.closedAt)}</span></li>`)}</ul></div>` : ''}`);
  };
  const act = (b, id, yes, extra) => run(b, async () => { await api.admin.resolveRequest(id, yes, extra); toast(yes ? 'Done.' : 'Request declined.'); await draw(); });
  on(el, 'click', '[data-decline]', async (e, b) => {
    if (await confirmBox({ title: 'Decline this request?', text: data.open.find((x) => x.id === b.dataset.decline).type !== 'registration' ? 'Nothing changes in the records. Tell the person why, if you can reach them.' : 'A declined registration cannot log in, and its ID card photo is deleted. If you reactivate it later under Members, the person sends a new photo.', action: 'Decline' })) act(b, b.dataset.decline, false);
  });
  on(el, 'click', '[data-approve]', async (e, b) => {
    const r = data.open.find((x) => x.id === b.dataset.approve);
    if (r.type === 'registration') {
      const answer = await run(b, () => checkCard(r));
      if (answer?.batchNumber) await act(b, r.id, true, { cardChecked: true, ...answer });
      if (answer === 'ask' && await askAgain(r)) await run(b, draw);
      return undefined;
    }
    if (r.type === 'deletion' && !r.memberId) {
      const record = await dialog({
        title: 'Delete a record',
        body: html`<form novalidate><p>${r.name} asked for this without a login. Confirm the identity outside this app first, for example with a call to the number in the record.</p>
          <div class="field"><label for="memberId">Record</label><select id="memberId" name="memberId">${options(data.everyone.map((m) => [m.id, `${m.fullName}, ${m.batchNumber ? `${inBatch(m.batchNumber)}, ` : ''}${m.memberNo}`]), '', 'Choose a record')}</select></div>
          <label class="check"><input type="checkbox" name="checked" value="1"><span>I have confirmed this person's identity.</span></label>
          <p class="small muted">The profile and login are removed permanently. ${EXCEL}</p>
          <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-danger">Delete permanently</button></div></form>`,
        setup: (d, close) => onSubmit($('form', d), async (v) => {
          if (!v.memberId || !v.checked) toast(v.memberId ? 'Confirm that you checked the identity.' : 'Choose a record first.', 'error');
          else close(v.memberId);
        }),
      });
      return record ? act(b, r.id, true, { memberId: record }) : undefined;
    }
    if (r.type === 'deletion') {
      if (await confirmBox({ title: `Delete the account of ${r.name}?`, text: `The profile and login are removed permanently. ${EXCEL}`, action: 'Delete permanently', danger: true })) act(b, r.id, true);
      return undefined;
    }
    const memberId = await dialog({
      title: 'Connect a profile',
      body: html`<form novalidate><p>Confirm the identity of ${r.name} outside this app first, for example against the certificate and the batch list.</p>
        <div class="field"><label for="memberId">Unclaimed profile</label><select id="memberId" name="memberId">${options(data.unclaimed.map((m) => [m.id, `${m.fullName}, ${m.batchNumber ? `${inBatch(m.batchNumber)}, ` : ''}${m.memberNo}`]), data.unclaimed.find((m) => m.fullName === r.name)?.id, 'Choose a profile')}</select></div>
        <label class="check"><input type="checkbox" name="checked" value="1"><span>I have confirmed this person's identity.</span></label>
        <p class="small muted">The profile's email becomes ${r.contact}. The member then claims it with a code sent to that address.</p>
        <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Connect profile</button></div></form>`,
      setup: (d, close) => onSubmit($('form', d), async (v) => {
        if (!v.memberId || !v.checked) { toast(v.memberId ? 'Confirm that you checked the identity.' : 'Choose a profile first.', 'error'); return; }
        close(v.memberId);
      }),
    });
    return memberId ? act(b, r.id, true, { memberId }) : undefined;
  });
  await draw();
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
