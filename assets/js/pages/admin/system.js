/** Roles, platform settings and the audit log. */
import { api } from '../../api.js';
import { ADMIN_LEVELS, LOCAL_CHECK, ROLE, ROLE_GUIDE, ROLE_LABEL } from '../../config.js';
import { fileDate, saveFile } from '../../core/download.js';
import { batchName, fmtDate, fmtDateTime, plural } from '../../core/format.js';
import { $, debounce, html, on, render } from '../../core/html.js';
import { confirmBox, dialog, empty, onSubmit, options, run, statusBadge, toast } from '../../ui/components.js';
import { icon } from '../../ui/icons.js';
import { batchForm, isIncomplete } from './lists.js';

const levelInfo = (level) => `${ROLE_GUIDE[level].does.join('. ')}.`;

/** Step 1: find the person. Resolves to one item of findPeople(), or null. `fixed` holds the Main Admins that this person cannot change. */
const findPerson = (fixed) => dialog({
  title: 'Add administrator',
  body: html`<div class="field"><label for="r-q">Find the person</label><input id="r-q" type="search" autocomplete="off" aria-describedby="r-hint"><p class="hint" id="r-hint">Name, batch or PGD-GB ID, for example “rahman 11” or “00047”.</p></div><div id="r-found" aria-live="polite"></div>`,
  setup: (d, close) => {
    let items = [], last = '';
    $('#r-q', d).addEventListener('input', debounce((e) => run(null, async () => {
      const q = last = e.target.value, r = q.trim() ? await api.admin.findPeople(q) : null;
      if (q !== last) return; // a newer search is on its way
      items = r?.items || [];
      render($('#r-found', d), !r ? '' : items.length ? html`<ul class="list">${items.map((u) => html`<li class="split"><span><strong>${u.fullName}</strong>${u.isMe ? html` <span class="tag">You</span>` : ''}<span class="muted small block">${[u.memberNo, u.batchNumber && batchName(u.batchNumber), u.company].filter(Boolean).join(', ')}</span><span class="small block">${u.role !== ROLE.MEMBER ? `Is ${ROLE_LABEL[u.role]} now` : u.planned ? `Chosen as ${ROLE_LABEL[u.planned]}, waiting` : u.approved ? 'Has a login' : 'No approved login yet'}</span></span>${u.isOwner ? html`<span class="tag tag-blue">Owner</span>` : fixed.has(u.memberId) ? '' : html`<button class="btn btn-sm btn-primary" data-person="${u.memberId}" aria-label="Choose ${u.fullName}">Choose</button>`}</li>`)}</ul>${r.total > items.length ? html`<p class="muted small">${r.total - items.length} more. Type more of the name, or add the batch.</p>` : ''}`
        : html`<p class="muted">Nobody found. Check the spelling, or add the person under <a href="#members" data-close>Members</a> first.</p>`);
    }), 200));
    on(d, 'click', '[data-person]', (e, b) => close(items.find((x) => x.memberId === b.dataset.person)));
    $('#r-q', d).focus();
  },
});

/** Step 2: choose the role. Resolves to the role, or null. `waits` is true for someone without an approved login. */
const chooseRole = (name, current, waits) => dialog({
  title: `Admin role for ${name}`,
  body: html`<form novalidate>${waits ? html`<p class="notice">This person has no approved login yet. The role waits and gives no rights. After they claim their profile, you confirm it here once.</p>` : ''}<fieldset class="levels"><legend class="sr">Role</legend>${ADMIN_LEVELS.map((level) => html`<label class="check"><input type="radio" name="role" value="${level}" ${current === level ? html`checked` : ''}><span><strong>${ROLE_LABEL[level]}</strong><span class="muted small block">${levelInfo(level)}</span></span></label>`)}</fieldset>
    <p class="small">Give the lowest role that is enough for the work. Every role sees email addresses and phone numbers. An Admin Member does not see date of birth, birth year, age, gender, address, CGPA, education results and personal social media.</p>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">${waits ? 'Save as waiting' : 'Give this role'}</button></div></form>`,
  setup: (d, close) => onSubmit($('form', d), async ({ role }) => { if (role) close(role); else toast('Choose a role first.', 'error'); }),
});

const sureMain = (name) => confirmBox({ title: `Make ${name} a Main Admin?`, text: 'A Main Admin can add administrators, delete records and export all members. Only the owner and a protected Main Admin can take the role back.', action: 'Make Main Admin' });

export async function rolesTab(el, params, me) {
  let users, planned;
  render(el, html`<section class="card"><h2>Administrators</h2><p class="muted">Every Main Admin can add administrators, and change or remove Moderators and Admin Members. Only the owner and a protected Main Admin can remove another Main Admin. Every change is in the audit log.</p><p><button class="btn btn-primary" data-add>${icon('plus')} Add administrator</button></p></section>
    <div id="r-list"></div>`);
  const about = (u) => html`<span><strong>${u.fullName}</strong>${u.isOwner ? html` <span class="tag tag-blue">Owner</span>` : u.isProtected ? html` <span class="tag tag-blue">Protected</span>` : ''}${u.isMe ? html` <span class="tag">You</span>` : ''}<span class="muted small block">${u.memberNo}, ${u.email}</span></span>`;
  /** Another Main Admin: only a protected account. Everybody can give up the own role. */
  const mayChange = (u) => !u.isProtected && (u.role !== ROLE.MAIN || me.isProtected || u.isMe);
  const buttons = (u) => (mayChange(u) ? html`<span class="actions"><button class="btn btn-sm" data-choose="${u.memberId}">Change role</button><button class="btn btn-sm btn-danger-text" data-remove="${u.memberId}">Remove role</button></span>`
    : html`<span class="muted small">${u.isOwner ? 'Nobody can change or remove the owner' : u.isProtected ? 'Nobody can change or remove this account' : 'Only the owner and a protected Main Admin can change this'}</span>`);
  const waiting = () => html`<section class="card"><h2>Waiting <span class="tag">${planned.length}</span></h2><p class="muted small">These people have no admin rights yet. When someone has claimed the profile, make sure it really is that person, for example with a phone call, and then confirm.</p>
    <ul class="list">${planned.map((p) => html`<li class="split"><span><strong>${p.fullName}</strong> <span class="tag tag-blue">${ROLE_LABEL[p.role]}</span><span class="muted small block">${[p.memberNo, p.batchNumber && batchName(p.batchNumber), `chosen by ${p.by} on ${fmtDate(p.at)}`].filter(Boolean).join(', ')}</span><span class="small block">${p.ready ? `Has a login now: ${p.email}` : p.status === 'unclaimed' ? 'Has not claimed the profile yet' : 'Registration is not approved yet'}</span></span>
      <span class="actions">${p.ready ? html`<button class="btn btn-sm btn-primary" data-confirm="${p.memberId}">Confirm</button>` : html`<button class="btn btn-sm" data-plan="${p.memberId}">Change role</button>`}<button class="btn btn-sm btn-danger-text" data-unplan="${p.memberId}">Remove</button></span></li>`)}</ul></section>`;
  const draw = () => {
    render($('#r-list', el), html`${planned.length ? waiting() : ''}${users.filter((u) => u.role === ROLE.MAIN).length < 2 ? html`<p class="notice"><strong>There is only one Main Admin.</strong> Add a second one, so that the network does not depend on one person.</p>` : ''}${ADMIN_LEVELS.map((level) => {
      const list = users.filter((u) => u.role === level);
      return html`<section class="card"><h2>${ROLE_LABEL[level]} <span class="tag">${list.length}</span></h2><p class="muted small">${levelInfo(level)}</p>
        ${list.length ? html`<ul class="list">${list.map((u) => html`<li class="split">${about(u)}${buttons(u)}</li>`)}</ul>` : html`<p>Nobody yet.</p>`}</section>`;
    })}`);
  };
  const reload = async () => {
    if (!(await api.members.me()).can.includes('roles')) { location.reload(); return; } // someone who changed their own level
    [users, planned] = await Promise.all([api.admin.listUsers(), api.admin.listPlanned()]);
    draw();
  };
  const give = async ({ memberId, fullName }, current, waits) => {
    const role = await chooseRole(fullName, current, waits);
    if (!role || role === current || (role === ROLE.MAIN && !(await sureMain(fullName)))) return;
    await run(null, async () => {
      await (waits ? api.admin.planRole : api.admin.setRole)(memberId, role);
      toast(waits ? `Saved. ${fullName} waits as ${ROLE_LABEL[role]}.` : `${fullName} is now ${ROLE_LABEL[role]}.`);
      await reload();
    });
  };
  $('[data-add]', el).addEventListener('click', async () => {
    const u = await findPerson(new Set(users.filter((x) => !mayChange(x)).map((x) => x.memberId)));
    if (u) await give(u, u.role === ROLE.MEMBER ? u.planned : u.role, !u.approved);
  });
  on(el, 'click', '[data-choose]', (e, b) => { const u = users.find((x) => x.memberId === b.dataset.choose); give(u, u.role, false); });
  on(el, 'click', '[data-plan]', (e, b) => { const p = planned.find((x) => x.memberId === b.dataset.plan); give(p, p.role, true); });
  on(el, 'click', '[data-confirm]', async (e, b) => {
    const p = planned.find((x) => x.memberId === b.dataset.confirm);
    if (!(await confirmBox({ title: `Confirm ${p.fullName} as ${ROLE_LABEL[p.role]}?`, text: `The login uses ${p.email}. Confirm only if you are sure that this login belongs to ${p.fullName}. ${levelInfo(p.role)}`, action: 'Confirm role' }))) return;
    await run(b, async () => { await api.admin.setRole(p.memberId, p.role); toast(`${p.fullName} is now ${ROLE_LABEL[p.role]}.`); await reload(); });
  });
  on(el, 'click', '[data-unplan]', async (e, b) => {
    const p = planned.find((x) => x.memberId === b.dataset.unplan);
    if (!(await confirmBox({ title: `Remove the waiting role of ${p.fullName}?`, text: 'The profile stays as it is.', action: 'Remove', danger: true }))) return;
    await run(b, async () => { await api.admin.planRole(p.memberId, ''); toast('Waiting role removed.'); await reload(); });
  });
  on(el, 'click', '[data-remove]', async (e, b) => {
    const u = users.find((x) => x.memberId === b.dataset.remove);
    if (!(await confirmBox({ title: `Remove the admin role from ${u.fullName}?`, text: 'They keep their normal member account and profile.', action: 'Remove role', danger: true }))) return;
    await run(b, async () => { await api.admin.setRole(u.memberId, ROLE.MEMBER); toast('Admin role removed.'); await reload(); });
  });
  await reload();
}

export async function settingsTab(el) {
  const s = await api.admin.getSettings();
  const num = (name, label, value) => html`<div class="field"><label for="s-${name}">${label}</label><input id="s-${name}" name="${name}" type="number" min="0.5" step="0.5" value="${value}"></div>`;
  const local = api.local.status();
  render(el, html`<form class="card" novalidate><h2>Platform settings</h2>
    <p class="muted">Every new registration waits until an administrator has checked the ID card under <a href="#requests">Requests</a>.</p>
    <label class="check"><input type="checkbox" name="memberExport" value="1" ${s.memberExport ? html`checked` : ''}><span>Members may export directory results (never contact details)</span></label>
    <p class="muted">Industries, designations and the other choices are under <a href="#lists">Lists</a>. The programs SEIP and SICIP are fixed.</p>
    <h3>Career stages, by years of experience</h3><p class="muted small">Below the first value a member counts as a fresh graduate.</p>
    <div class="form-grid thirds">${num('entryFrom', 'Entry level from', s.career.entryFrom)}${num('midFrom', 'Mid level from', s.career.midFrom)}${num('seniorFrom', 'Senior from', s.career.seniorFrom)}</div>
    <button class="btn btn-primary">Save settings</button></form>
    <section class="card" data-batches></section>
    ${LOCAL_CHECK ? html`<section class="card"><h2>Take the data to the website</h2><p>Saves every member, job, batch, company and list in one file. When the website has its database, a Main Admin loads this file there once, and nothing has to be typed again. From then on the website and the apps read the same database.</p>
      <p class="muted small">Logins, passwords, roles and consents are not in the file. On the website, each person claims their own profile. The file holds private contact details, so keep it on your own computer.</p>
      <div class="actions"><button class="btn" data-transfer>${icon('download')} Save the transfer file</button></div></section>` : ''}
    ${LOCAL_CHECK ? html`<section class="card"><h2>Real records, for your own check</h2>
      ${local.open ? html`<p>The records from the workbooks are open. They stay in this browser on this computer, with every change you make, also after you close it. The sample data is kept and does not change.</p>
        <p class="muted">Clearing the browser data removes them. The transfer file above is also your safety copy: open it here to bring everything back.</p>
        <div class="actions"><button class="btn btn-primary" data-open="sample">Switch to sample data</button><button class="btn" data-load>Load the workbooks again</button><button class="btn" data-restore>Open a saved copy</button><button class="btn btn-danger" data-remove>Delete the real records</button></div>
        <p class="hint">Deleting removes them from this browser. To remove the copy on the disk too, delete the folder “local-data”. The workbooks stay.</p>`
      : html`<p>Compare the app with the workbooks in the DATABASE folder. The records open as a separate data set on this computer. This prototype has no real security, so use it only on your own computer and do not share it.</p>
        <div class="actions">${local.loaded ? html`<button class="btn btn-primary" data-open="local">Open the real records</button>` : ''}<button class="btn ${local.loaded ? '' : 'btn-primary'}" data-load>Load the real records</button><button class="btn" data-restore>Open a saved copy</button></div>`}<input type="file" accept=".json,application/json" data-copy hidden></section>` : ''}
    `);
  const batches = async (chosen = '') => {
    const data = await api.admin.listBatches(), open = data.batches.filter(isIncomplete);
    render($('[data-batches]', el), html`<h2>Batch information</h2><p>Fill in the program, session and dates of a batch once. They then apply to everyone in it, and appear by themselves when someone chooses that batch.</p>
      <div class="form-grid"><div class="field"><label for="s-batch">Batch</label><select id="s-batch">${options(data.batches.map((b) => [b.id, `${batchName(b.number)}${isIncomplete(b) ? ' (not complete)' : ''}`]), chosen, 'Choose a batch')}</select></div></div>
      <p class="muted small">${open.length ? `${open.length} of ${data.batches.length} batches are not complete yet.` : 'Every batch is complete.'} See them all under <a href="#batches">Batches</a>.</p>`);
    $('#s-batch', el).addEventListener('change', async (e) => {
      const b = data.batches.find((x) => x.id === e.target.value);
      if (b) { await batchForm(data.programs, b); await batches(); $('#s-batch', el)?.focus(); }
    });
  };
  await batches();
  const leave = (fn) => async (e) => { await run(e.target, async () => { await fn(); location.href = 'login.html'; }); };
  $('[data-open]', el)?.addEventListener('click', (e) => leave(() => api.local.open(e.target.dataset.open))(e));
  $('[data-transfer]', el)?.addEventListener('click', async (e) => {
    if (!(await confirmBox({ title: 'Save the transfer file?', text: 'It holds the private contact details of every member. Keep it on your own computer, and do not send it to anyone. This is recorded.', action: 'Save the file' }))) return;
    run(e.target, async () => { const data = await api.admin.exportTransfer(); saveFile(`pgd-gb-transfer-${fileDate()}.json`, new Blob([JSON.stringify(data)], { type: 'application/json' })); toast(`Saved ${plural(data.records, 'record')}.`); });
  });
  const copy = $('[data-copy]', el);
  $('[data-restore]', el)?.addEventListener('click', async () => {
    if (local.loaded && !(await confirmBox({ title: 'Open a saved copy?', text: 'It replaces the real records that are in this browser now, with all their changes.', action: 'Choose the file', danger: true }))) return;
    copy.click();
  });
  copy?.addEventListener('change', (e) => { const [file] = e.target.files; if (file) leave(async () => { try { await api.local.restore(await file.text()); } finally { copy.value = ''; } })(e); });
  $('[data-load]', el)?.addEventListener('click', async (e) => {
    if (local.loaded && !(await confirmBox({ title: 'Load the workbooks again?', text: 'Changes you made to members in this browser are lost. The batch information you filled in is kept.', action: 'Load again', danger: true }))) return;
    leave(() => api.local.load())(e);
  });
  $('[data-remove]', el)?.addEventListener('click', async (e) => {
    if (await confirmBox({ title: 'Delete the real records from this browser?', text: 'The workbooks are not touched, so you can load them again.', action: 'Delete', danger: true })) leave(() => api.local.remove())(e);
  });
  onSubmit($('form', el), async (v) => { await api.admin.saveSettings(v); toast('Settings saved.'); });
}

export async function auditTab(el) {
  render(el, html`<div class="field finder"><label class="sr" for="a-q">Search the log</label><input id="a-q" type="search" placeholder="Search the log"></div><div id="a-list"></div>`);
  const draw = async (q) => {
    const list = await api.admin.auditLog(q);
    render($('#a-list', el), list.length ? html`<div class="card table-scroll"><table class="stack"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Details</th></tr></thead><tbody>${list.map((a) => html`<tr><td data-label="When" class="nowrap">${fmtDateTime(a.at)}</td><td data-label="Who">${a.actor}</td><td data-label="Action"><strong>${a.action}</strong></td><td data-label="Record">${a.target || 'None'}</td><td data-label="Details">${a.detail || 'None'}</td></tr>`)}</tbody></table></div>` : empty('Nothing found', 'Try a different search.'));
  };
  $('#a-q', el).addEventListener('input', debounce((e) => run(null, () => draw(e.target.value)), 150));
  await draw('');
}
